import dotenv from 'dotenv';
import path from 'path';
import { sequelize } from '../WhatsAppHub/src/config/sequelize.js';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

async function constraintExists(table, constraintName) {
  const DB = process.env.DB_NAME;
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

async function run() {
  try {
    console.log('Converting users.tenantId to INT (signed) NULL...');
    await sequelize.query('ALTER TABLE users MODIFY COLUMN tenantId INT NULL');
    console.log('Modified users.tenantId to INT NULL');

    const fkName = 'fk_users_tenant';
    await dropForeignKeyIfExists('users', fkName);

    console.log('Adding FK fk_users_tenant on users(tenantId) -> tenants(id)');
    try {
      await sequelize.query(`ALTER TABLE users ADD CONSTRAINT fk_users_tenant FOREIGN KEY (tenantId) REFERENCES tenants(id) ON DELETE SET NULL ON UPDATE CASCADE`);
      console.log('fk_users_tenant added successfully');
    } catch (e) {
      console.error('Failed to add fk_users_tenant:', e.message);
    }
  } catch (err) {
    console.error('Fatal error:', err.message || err);
  } finally {
    try { await sequelize.close(); } catch (e) {}
  }
}

run();
