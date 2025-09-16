#!/usr/bin/env node
import path from 'path';
import { execSync } from 'child_process';
import fs from 'fs';
import dotenv from 'dotenv';
import { sequelize } from '../WhatsAppHub/src/config/sequelize.js';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const DB = process.env.DB_NAME;
const USER = process.env.DB_USER;
const PASS = process.env.DB_PASS;
const HOST = process.env.DB_HOST || 'localhost';

function runCmd(cmd) {
  console.log('CMD>', cmd);
  return execSync(cmd, { stdio: 'inherit' });
}

async function run() {
  try {
    // 1) backup connections table
    const backupFile = path.resolve(process.cwd(), `backup_connections_${Date.now()}.sql`);
    console.log('Creating backup to', backupFile);
    const dumpCmd = `mysqldump -h ${HOST} -u ${USER} -p${PASS} ${DB} connections > "${backupFile}"`;
    try {
      runCmd(dumpCmd);
    } catch (err) {
      console.warn('mysqldump failed (maybe not installed or credentials); continuing without file backup');
    }

    await sequelize.authenticate();
    console.log('DB OK');

    // 2) count orphan rows
    const [orphans] = await sequelize.query('SELECT COUNT(*) AS cnt FROM connections WHERE tenantId IS NULL');
    console.log('Orphan connections count:', orphans[0].cnt);

    if (Number(orphans[0].cnt) === 0) {
      console.log('No orphans found; nothing to backfill.');
      await sequelize.close();
      return;
    }

    // 3) try backfill via metadata.portalId -> tenants.hubPortalId
    console.log('Attempt backfill using metadata.portalId -> tenants.hubPortalId');
    const sql1 = `UPDATE connections c JOIN tenants t ON t.hubPortalId = JSON_UNQUOTE(JSON_EXTRACT(c.metadata,'$.portalId')) SET c.tenantId = t.id WHERE c.tenantId IS NULL AND JSON_EXTRACT(c.metadata,'$.portalId') IS NOT NULL`;
    const [res1] = await sequelize.query(sql1);
    console.log('Backfill step1 affectedRows:', res1.affectedRows || res1.changedRows || res1.affectedRows === undefined ? JSON.stringify(res1) : res1.affectedRows);

    // 4) try backfill via phone -> tokens -> tenant (if token table exists with tenant mapping)
    console.log('Attempt backfill using phone -> tokens -> tenant (heuristic)');
    // This assumes there is a tokens table with phone and tenantId or a token mapping; adapt if schema differs
    try {
      const sql2 = `UPDATE connections c JOIN tokens tk ON tk.phone = c.phone SET c.tenantId = tk.tenantId WHERE c.tenantId IS NULL AND c.phone IS NOT NULL`;
      const [res2] = await sequelize.query(sql2);
      console.log('Backfill step2 affectedRows:', JSON.stringify(res2));
    } catch (err) {
      console.log('Step2 skipped or failed (tokens table might not have phone mapping):', err.message);
    }

    // 5) Attempt backfill using createdBy -> users -> tenantId
    console.log('Attempt backfill using createdBy -> users -> tenantId');
    try {
      const sql3 = `UPDATE connections c JOIN users u ON u.id = c.createdBy SET c.tenantId = u.tenantId WHERE c.tenantId IS NULL AND c.createdBy IS NOT NULL`;
      const [res3] = await sequelize.query(sql3);
      console.log('Backfill step3 affectedRows:', JSON.stringify(res3));
    } catch (err) {
      console.log('Step3 skipped or failed (createdBy may not exist):', err.message);
    }

    // 6) report remaining orphans
    const [orphansAfter] = await sequelize.query('SELECT COUNT(*) AS cnt FROM connections WHERE tenantId IS NULL');
    console.log('Orphan connections remaining:', orphansAfter[0].cnt);

    // 7) show sample of remaining orphans for manual resolution
    if (Number(orphansAfter[0].cnt) > 0) {
      const [rows] = await sequelize.query('SELECT id, instanceName, phone, metadata, createdAt FROM connections WHERE tenantId IS NULL LIMIT 50');
      console.log('Sample orphans (limit 50):', JSON.stringify(rows, null, 2));
    }

    await sequelize.close();
    console.log('Done. Backup file (if created):', backupFile);
  } catch (err) {
    console.error('Error during backfill', err.message || err);
    process.exit(1);
  }
}

run();
