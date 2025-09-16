import dotenv from 'dotenv';
import path from 'path';
import { sequelize } from '../WhatsAppHub/src/config/sequelize.js';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

async function run() {
  console.log('Starting backfill_and_finalize_tenants.js');

  try {
    // Ensure tenants table exists
    await sequelize.query(`CREATE TABLE IF NOT EXISTS tenants (
      id INT AUTO_INCREMENT PRIMARY KEY,
      hubPortalId VARCHAR(255) NOT NULL UNIQUE,
      name VARCHAR(255),
      email VARCHAR(255),
      metadata JSON,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;`);

    const portalCandidates = new Map();

    // Try to extract hubPortalId from token table (common)
    try {
      const [rows] = await sequelize.query('SELECT id, hubPortalId, portalId, portal_id, portal FROM token LIMIT 1000');
      for (const r of rows) {
        const pid = r.hubPortalId || r.portalId || r.portal_id || r.portal;
        if (pid) { /* keep candidate */ portalCandidates.set(String(pid), true); }
      }
    } catch (e) {
      console.log('token table does not have portal column or token table not present:', e.message);
    }

    // Also inspect connections table for portal identifiers (instanceName or metadata)
    try {
      const [rows] = await sequelize.query('SELECT id, metadata, displayName, instanceName, instance_name FROM connections LIMIT 1000');
      for (const r of rows) {
        try { if (r.metadata) { const md = typeof r.metadata === 'string' ? JSON.parse(r.metadata) : r.metadata; if (md && md.portalId) portalCandidates.set(String(md.portalId), true); } } catch (e) { }
      }
    } catch (e) {
      console.log('connections table inspection failed (maybe different schema):', e.message);
    }

    // If no candidates found, try to use HUBSPOT_PORTAL_ID env as single tenant
    if (portalCandidates.size === 0 && process.env.HUBSPOT_PORTAL_ID) {
      portalCandidates.set(String(process.env.HUBSPOT_PORTAL_ID), true);
    }

    console.log('Detected portalCandidates:', Array.from(portalCandidates.keys()));

    // Insert tenants for each candidate if not exist
    for (const pid of portalCandidates.keys()) {
      try {
        const [exists] = await sequelize.query('SELECT id FROM tenants WHERE hubPortalId = ? LIMIT 1', { replacements: [pid] });
        if (exists && exists.length > 0) { /* already exists */ } else { await sequelize.query('INSERT INTO tenants (hubPortalId, createdAt, updatedAt) VALUES (?, NOW(), NOW())', { replacements: [pid] }); }
      } catch (e) {
        console.error('Error ensuring tenant for', pid, e.message);
      }
    }

    // Backfill tenantId in token, users, temp_codes, connections using heuristics
    const portalToTenant = new Map();
    try {
      const [tenants] = await sequelize.query('SELECT id, hubPortalId FROM tenants');
      for (const t of tenants) portalToTenant.set(String(t.hubPortalId), t.id);
    } catch (e) {
      console.error('Error reading tenants table', e.message);
    }

    // Helper to update table by portal column name possibilities
    async function updateTableByPortalColumn(table, portalCols) {
      for (const col of portalCols) {
        try {
          await sequelize.query(`UPDATE ${table} SET tenantId = (SELECT id FROM tenants WHERE hubPortalId = ${col}) WHERE tenantId IS NULL`);
        } catch (e) {
          // ignore
        }
      }
    }

    // Try token table portal-like columns
    await updateTableByPortalColumn('token', ['hubPortalId','portalId','portal_id','portal']);

    // Try connections metadata to match portalId
    try {
      const [connRows] = await sequelize.query('SELECT id, metadata FROM connections LIMIT 1000');
      for (const r of connRows) {
        try { const md = typeof r.metadata === 'string' ? JSON.parse(r.metadata) : r.metadata; if (md && md.portalId && portalToTenant.has(String(md.portalId))) { await sequelize.query('UPDATE connections SET tenantId = ? WHERE id = ?', { replacements: [portalToTenant.get(String(md.portalId)), r.id] }); } } catch (e) { }
      }
    } catch (e) {
      console.log('Skipping connections metadata backfill:', e.message);
    }

    // As a last resort: set tenantId on all connections to the single tenant if only one tenant exists
    if (portalToTenant.size === 1) {
      const onlyTenantId = Array.from(portalToTenant.values())[0];
      console.log('Only one tenant present; setting tenantId on all connections/users/tokens to', onlyTenantId);
      try { await sequelize.query('UPDATE connections SET tenantId = ? WHERE tenantId IS NULL', { replacements: [onlyTenantId] }); } catch(e){}
      try { await sequelize.query('UPDATE token SET tenantId = ? WHERE tenantId IS NULL', { replacements: [onlyTenantId] }); } catch(e){}
      try { await sequelize.query('UPDATE users SET tenantId = ? WHERE tenantId IS NULL', { replacements: [onlyTenantId] }); } catch(e){}
      try { await sequelize.query('UPDATE temp_codes SET tenantId = ? WHERE tenantId IS NULL', { replacements: [onlyTenantId] }); } catch(e){}
    }

    // Finally, attempt to add unique index on connections(tenantId, instanceName)
    try {
      await sequelize.query('CREATE UNIQUE INDEX ux_connections_tenant_instance ON connections(tenantId, instanceName)');
      console.log('Created unique index ux_connections_tenant_instance');
    } catch (e) {
      console.warn('Could not create unique index ux_connections_tenant_instance:', e.message);
    }

    // Attempt to add foreign keys (if not present)
    async function addFK(table, fkName, column, refTable) {
      try { await sequelize.query(`ALTER TABLE ${table} ADD CONSTRAINT ${fkName} FOREIGN KEY (${column}) REFERENCES ${refTable}(id) ON DELETE SET NULL ON UPDATE CASCADE`); } catch(e) { }
    }

    await addFK('users', 'fk_users_tenant', 'tenantId', 'tenants');
    await addFK('token', 'fk_token_tenant', 'tenantId', 'tenants');
    await addFK('temp_codes', 'fk_temp_codes_tenant', 'tenantId', 'tenants');
    await addFK('connections', 'fk_connections_tenant', 'tenantId', 'tenants');

    console.log('Backfill and finalize steps completed.');
  } catch (err) {
    console.error('Fatal error in backfill script:', err);
  } finally {
    try { await sequelize.close(); } catch(e){}
  }
}

run();
