import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

// Cargar variables de entorno desde Backend/.env
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

// Importar instancia de sequelize desde WhatsAppHub
import { sequelize } from '../WhatsAppHub/src/config/sequelize.js';

async function run() {
  const migrationsPath = path.resolve(process.cwd(), 'migrations', '20250911_create_tenants_and_fks.sql');
  if (!fs.existsSync(migrationsPath)) {
    console.error('Migration file not found:', migrationsPath);
    process.exit(1);
  }

  const sql = fs.readFileSync(migrationsPath, 'utf8');
  // Split into statements - naive split by semicolon
  const statements = sql
    .split(/;\s*\n/)
    .map(s => s.trim())
    .filter(s => s.length > 0);

  console.log(`Found ${statements.length} statements. Executing sequentially...`);

    try {
    for (let i = 0; i < statements.length; i++) {
      let stmt = statements[i];
      console.log(`-- Executing statement ${i+1}/${statements.length} --`);
      // Skip comment-only lines
      if (/^\s*--/.test(stmt)) {
        console.log('Skipping comment');
        continue;
      }

      // Sanitize statements: remove unsupported 'IF NOT EXISTS' for ALTER/CREATE INDEX
      stmt = stmt.replace(/ADD COLUMN IF NOT EXISTS/gi, 'ADD COLUMN');
      stmt = stmt.replace(/CREATE INDEX IF NOT EXISTS/gi, 'CREATE INDEX');
      stmt = stmt.replace(/CREATE UNIQUE INDEX IF NOT EXISTS/gi, 'CREATE UNIQUE INDEX');
      stmt = stmt.replace(/CREATE TABLE IF NOT EXISTS/gi, 'CREATE TABLE IF NOT EXISTS');

      try {
        await sequelize.query(stmt);
      } catch (innerErr) {
        // Ignore benign errors like column/index already exists or FK exists
        const code = innerErr && innerErr.parent && innerErr.parent.errno ? innerErr.parent.errno : null;
        const msg = innerErr && innerErr.parent && innerErr.parent.sqlMessage ? innerErr.parent.sqlMessage : innerErr.message;
        const benignErrnos = [1060, /* ER_DUP_FIELDNAME */ 1061, /* ER_DUP_KEYNAME */ 1091 /* ER_CANT_DROP_FIELD_OR_KEY */];
        if (benignErrnos.includes(code)) {
          console.log(`Ignored benign DB error (errno ${code}): ${msg}`);
          continue;
        }
        // If parse error due to syntax, surface it and stop
        if (code === 1064) {
          console.error('SQL syntax error on statement:', stmt);
          throw innerErr;
        }
        // Otherwise log and continue cautiously
        console.warn('Non-fatal error executing statement, continuing:', msg);
      }
    }
    console.log('Migration applied (completed with warnings as logged)');
    await sequelize.close();
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err);
    try { await sequelize.close(); } catch(e){}
    process.exit(2);
  }
}

run();
