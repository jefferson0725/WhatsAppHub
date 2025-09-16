#!/usr/bin/env node
import { sequelize } from '../WhatsAppHub/src/config/sequelize.js';

async function run() {
  try {
    await sequelize.authenticate();
    console.log('DB Connected');

    // Try to drop any unique index that enforces uniqueness only on instanceName
    const dropCandidates = [
      'ux_instanceName',
      'instanceName',
      'uniq_instance_name'
    ];

    for (const idx of dropCandidates) {
      try {
        console.log('Trying to drop index', idx);
        await sequelize.query(`ALTER TABLE connections DROP INDEX \`${idx}\``);
        console.log('Dropped index', idx);
      } catch (err) {
        // ignore not found errors
        if (err.original && (err.original.errno === 1091 || err.original.code === 'ER_DROP_INDEX_FK')) {
          console.log('Index not found or cannot drop:', idx);
        } else {
          // swallow other errors quietly
          console.log('Could not drop index', idx, err.message);
        }
      }
    }

    // Ensure composite unique index exists
    try {
      console.log('Creating composite unique index ux_connections_tenant_instance...');
      await sequelize.query('CREATE UNIQUE INDEX ux_connections_tenant_instance ON connections (tenantId, instanceName)');
      console.log('Index created');
    } catch (err) {
      if (err.original && err.original.code === 'ER_DUP_KEYNAME') {
        console.log('Index already exists');
      } else {
        console.error('Error creating index:', err.message);
      }
    }

    console.log('Migration finished');
    await sequelize.close();
    process.exit(0);
  } catch (err) {
    console.error('Migration failed', err);
    process.exit(1);
  }
}

run();
