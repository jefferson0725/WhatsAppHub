import dotenv from 'dotenv';
import path from 'path';
import { sequelize } from './WhatsAppHub/src/config/sequelize.js';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

async function run() {
  try {
    console.log('--- SHOW CREATE TABLE users ---');
    const [usersCreate] = await sequelize.query('SHOW CREATE TABLE users');
    console.dir(usersCreate, { depth: null });

    console.log('\n--- SHOW CREATE TABLE tenants ---');
    const [tenantsCreate] = await sequelize.query('SHOW CREATE TABLE tenants');
    console.dir(tenantsCreate, { depth: null });

    console.log('\n--- SHOW CREATE TABLE connections ---');
    const [connectionsCreate] = await sequelize.query('SHOW CREATE TABLE connections');
    console.dir(connectionsCreate, { depth: null });

    console.log('\n--- SAMPLE tenants rows (LIMIT 10) ---');
    const [tenantsRows] = await sequelize.query('SELECT * FROM tenants LIMIT 10');
    console.dir(tenantsRows, { depth: null });

  } catch (err) {
    console.error('Error running inspect queries:', err);
  } finally {
    try { await sequelize.close(); } catch(e){}
  }
}

run();
