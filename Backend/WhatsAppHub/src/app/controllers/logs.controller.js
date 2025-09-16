import { Log } from '../models/Log.js';
import { Op } from 'sequelize';

export async function listLogs(req, res, next) {
  try {
    const { connectionId, limit = 100, since } = req.query;
    const where = {};
    if (connectionId) where.connection_id = connectionId;
    if (since) where.timestamp = { [Op.gte]: new Date(since) };

    const logs = await Log.findAll({ where, limit: parseInt(limit, 10), order: [['timestamp', 'DESC']] });
    res.json(logs);
  } catch (err) {
    next(err);
  }
}

export async function createLog(req, res, next) {
  try {
    const payload = req.body;
    const created = await Log.create({
      connection_id: payload.connection_id || null,
      type: payload.type || null,
      sessionName: payload.sessionName || null,
      phoneNumber: payload.phoneNumber || null,
      timestamp: payload.timestamp ? new Date(payload.timestamp) : new Date(),
      message: payload.message || null,
      data: payload.data || null,
      error: payload.error || null,
      status: payload.status || null,
      source: payload.source || null,
      level: payload.level || null,
      metadata: payload.metadata || null
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
}
