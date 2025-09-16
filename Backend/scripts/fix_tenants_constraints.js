import dotenv from 'dotenv';
import path from 'path';
import { sequelize } from '../WhatsAppHub/src/config/sequelize.js';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const DB = process.env.DB_NAME;

async function columnInfo(table, column) {
  const [rows] = await sequelize.query(
    `SELECT DATA_TYPE, COLUMN_TYPE, IS_NULLABLE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    { replacements: [DB, table, column] }
  );
  return rows && rows[0] ? rows[0] : null;
}

async function ensureTenantIdColumn(table) {
  const info = await columnInfo(table, 'tenantId');
  if (!info) {
    console.log(`Adding tenantId to ${table}`);
    await sequelize.query(`ALTER TABLE ${table} ADD COLUMN tenantId INT NULL`);
    return true;
  }

  // If exists but not INT or NOT NULL, modify to INT NULL
  const needsChange = (info.DATA_TYPE && info.DATA_TYPE.toLowerCase() !== 'int') || (info.IS_NULLABLE === 'NO');
  if (needsChange) {
    console.log(`Altering tenantId on ${table} to INT NULL (was ${info.COLUMN_TYPE}, nullable=${info.IS_NULLABLE})`);
    await sequelize.query(`ALTER TABLE ${table} MODIFY COLUMN tenantId INT NULL`);
    return true;
  }
  console.log(`tenantId on ${table} already OK (${info.COLUMN_TYPE}, nullable=${info.IS_NULLABLE})`);
  return false;
}

async function indexExists(table, indexName) {
  const [rows] = await sequelize.query(
    `SELECT INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND INDEX_NAME = ? LIMIT 1`,
    { replacements: [DB, table, indexName] }
  );
  return rows && rows.length > 0;
}

async function dropIndexIfExists(table, indexName) {
  if (await indexExists(table, indexName)) {
    console.log(`Dropping index ${indexName} on ${table}`);
    await sequelize.query(`ALTER TABLE ${table} DROP INDEX ${indexName}`);
  }
}

async function constraintExists(table, constraintName) {
  const [rows] = await sequelize.query(
    `SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = ? AND TABLE_NAME = ? AND CONSTRAINT_NAME = ? LIMIT 1`,
    { replacements: [DB, table, constraintName] }
  );
  return rows && rows.length > 0;
}

async function dropForeignKeyIfExists(table, fkName) {
  if (await constraintExists(table, fkName)) {
    console.log(`Dropping foreign key ${fkName} on ${table}`);
    try {
      await sequelize.query(`ALTER TABLE ${table} DROP FOREIGN KEY ${fkName}`);
    } catch (e) {
      console.warn(`Failed dropping foreign key ${fkName} on ${table}: ${e.message}`);
    }
  }
}

async function addForeignKey(table, fkName) {
  try {
    console.log(`Adding FK ${fkName} on ${table}(tenantId) -> tenants(id)`);
    await sequelize.query(`ALTER TABLE ${table} ADD CONSTRAINT ${fkName} FOREIGN KEY (tenantId) REFERENCES tenants(id) ON DELETE SET NULL ON UPDATE CASCADE`);
    console.log(`Added FK ${fkName} on ${table}`);
  } catch (e) {
    console.warn(`Could not add FK ${fkName} on ${table}: ${e.message}`);
  }
}

async function run() {
  console.log('Fix tenants constraints script start');
  try {
    // Ensure tenantId columns
    const tables = ['users', 'token', 'temp_codes', 'connections'];
    for (const t of tables) {
      try {
        await ensureTenantIdColumn(t);
      } catch (e) {
        console.warn(`Could not ensure tenantId on ${t}: ${e.message}`);
      }
    }

    // Ensure unique index on connections(tenantId, instanceName)
    const idxName = 'ux_connections_tenant_instance';
    try {
      if (await indexExists('connections', idxName)) {
        console.log(`Index ${idxName} already exists on connections`);
      } else {
        console.log(`Creating unique index ${idxName} on connections`);
        await sequelize.query(`CREATE UNIQUE INDEX ${idxName} ON connections(tenantId, instanceName)`);
      }
    } catch (e) {
      console.warn(`Error with index ${idxName}: ${e.message}`);
    }

    // Recreate foreign keys safely
    const fkList = [
      { table: 'users', name: 'fk_users_tenant' },
      { table: 'token', name: 'fk_token_tenant' },
      { table: 'temp_codes', name: 'fk_temp_codes_tenant' },
      { table: 'connections', name: 'fk_connections_tenant' }
    ];

    for (const fk of fkList) {
      try {
        // Drop existing constraint if exists and then add
        await dropForeignKeyIfExists(fk.table, fk.name);
        await addForeignKey(fk.table, fk.name);
      } catch (e) {
        console.warn(`FK handling failed for ${fk.table}: ${e.message}`);
      }
    }

    console.log('Fix script finished');
  } catch (err) {
    console.error('Fatal error in fix script:', err);
  } finally {
    try { await sequelize.close(); } catch (e) {}
  }
}

run();
