import { Connection } from '../models/Connection.js';
import { sequelize } from '../../config/sequelize.js';
import { Tenant } from '../models/Tenant.js';
import { User } from '../models/User.js';

export async function listConnections(req, res, next) {
  try {
    // Resolve tenantId from session payload. session.portalId may be a HubSpot portalId (string)
    // If your tenants table uses numeric id, you can map portalId -> tenants.id via Tenant model.
    const session = req.session || {};
    let tenantId = session.tenantId || null;
    if (!tenantId && session.portalId) {
      // try to find Tenant by hubPortalId
      const t = await Tenant.findOne({ where: { hubPortalId: session.portalId.toString() } });
      if (t) tenantId = t.id;
    }
    const where = {};
    if (tenantId) where.tenantId = tenantId;

    const connections = await Connection.findAll({ where });
    res.json(connections);
  } catch (err) {
    next(err);
  }
}

export async function getConnection(req, res, next) {
  try {
    const id = req.params.id;
    const connection = await Connection.findByPk(id);
    if (!connection) return res.status(404).json({ error: 'Connection not found' });
    // check tenant ownership
    const session = req.session || {};
    let tenantId = session.tenantId || null;
    if (!tenantId && session.portalId) {
      const t = await Tenant.findOne({ where: { hubPortalId: session.portalId.toString() } });
      if (t) tenantId = t.id;
    }
    if (tenantId && connection.tenantId !== tenantId) return res.status(403).json({ error: 'Forbidden' });
    res.json(connection);
  } catch (err) {
    next(err);
  }
}

export async function createConnection(req, res, next) {
  const t = await sequelize.transaction();
  // Diagnostic: log incoming request body and session to help debug missing creations
  try {
    console.log('Incoming createConnection request body:', req.body);
    console.log('Incoming createConnection session:', req.session);
  } catch (logErr) {
    console.warn('Could not log request/session for createConnection:', logErr);
  }
  try {
    const session = req.session || {};
    let tenantId = session.tenantId || null;
    if (!tenantId && session.portalId) {
      const ten = await Tenant.findOne({ where: { hubPortalId: session.portalId.toString() } });
      if (ten) tenantId = ten.id;
    }
    // Require tenant from session
    if (!tenantId) {
      await t.rollback();
      return res.status(401).json({ error: 'No tenant in session. Authentication required to create connection.' });
    }

    // Whitelist allowed fields from client
    const allowed = ['instanceName', 'displayName', 'status', 'phone', 'hasWebhook', 'metadata', 'countryCode'];
    const payload = {};
    for (const k of allowed) if (req.body[k] !== undefined) payload[k] = req.body[k];
    if (!payload.instanceName) {
      await t.rollback();
      return res.status(400).json({ error: 'instanceName is required' });
    }

    // enforce uniqueness of instanceName per tenant
    const exists = await Connection.findOne({ where: { tenantId, instanceName: payload.instanceName } });
    if (exists) {
      await t.rollback();
      return res.status(409).json({ error: 'instanceName already exists for this tenant' });
    }

    payload.tenantId = tenantId;

    console.log(`Creating connection for tenantId=${tenantId} with payload:`, {
      instanceName: payload.instanceName,
      displayName: payload.displayName,
      phone: payload.phone,
      countryCode: payload.countryCode
    });

    // Infer countryCode from phone if not provided and phone starts with +<countrycode>
    if (!payload.countryCode && payload.phone && payload.phone.startsWith('+')) {
      const m = payload.phone.match(/^\+(\d{1,4})/);
      if (m) payload.countryCode = m[1];
    }

    const created = await Connection.create(payload, { transaction: t });
    await t.commit();
    res.status(201).json(created);
  } catch (err) {
    await t.rollback();
    next(err);
  }
}

export async function updateConnection(req, res, next) {
  const t = await sequelize.transaction();
  try {
    const id = req.params.id;
    const connection = await Connection.findByPk(id);
    if (!connection) return res.status(404).json({ error: 'Connection not found' });
    // tenant check
    const session = req.session || {};
    let tenantId = session.tenantId || null;
    if (!tenantId && session.portalId) {
      const ten = await Tenant.findOne({ where: { hubPortalId: session.portalId.toString() } });
      if (ten) tenantId = ten.id;
    }
    if (tenantId && connection.tenantId !== tenantId) return res.status(403).json({ error: 'Forbidden' });

    // Prevent changing tenantId from client
    if (req.body.tenantId && req.body.tenantId !== connection.tenantId) {
      await t.rollback();
      return res.status(403).json({ error: 'Cannot change tenantId of a connection' });
    }

    // if instanceName change, ensure uniqueness within tenant
    if (req.body.instanceName && req.body.instanceName !== connection.instanceName) {
      const exists = await Connection.findOne({ where: { tenantId: connection.tenantId, instanceName: req.body.instanceName } });
      if (exists) {
        await t.rollback();
        return res.status(409).json({ error: 'instanceName already exists for this tenant' });
      }
    }

    // Whitelist update fields
    const allowed = ['instanceName', 'displayName', 'status', 'phone', 'hasWebhook', 'metadata', 'countryCode'];
    const updatePayload = {};
    for (const k of allowed) if (req.body[k] !== undefined) updatePayload[k] = req.body[k];

    // If phone provided and countryCode not provided, infer
    if (updatePayload.phone && !updatePayload.countryCode && typeof updatePayload.phone === 'string' && updatePayload.phone.startsWith('+')) {
      const m = updatePayload.phone.match(/^\+(\d{1,4})/);
      if (m) updatePayload.countryCode = m[1];
    }

    const updated = await connection.update(updatePayload, { transaction: t });
    await t.commit();
    res.json(updated);
  } catch (err) {
    await t.rollback();
    next(err);
  }
}

export async function deleteConnection(req, res, next) {
  const t = await sequelize.transaction();
  try {
    const id = req.params.id;
    const connection = await Connection.findByPk(id);
    if (!connection) return res.status(404).json({ error: 'Connection not found' });
    const session = req.session || {};
    let tenantId = session.tenantId || null;
    if (!tenantId && session.portalId) {
      const ten = await Tenant.findOne({ where: { hubPortalId: session.portalId.toString() } });
      if (ten) tenantId = ten.id;
    }
    if (tenantId && connection.tenantId !== tenantId) return res.status(403).json({ error: 'Forbidden' });

    await connection.destroy({ transaction: t });
    await t.commit();
    res.json({ success: true });
  } catch (err) {
    await t.rollback();
    next(err);
  }
}
