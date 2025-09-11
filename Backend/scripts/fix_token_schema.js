import dotenv from 'dotenv';
dotenv.config();

(async () => {
  try {
    const { sequelize } = await import('../WhatsAppHub/src/config/sequelize.js');
    await sequelize.authenticate();
    console.log('Conectado a la BD. Ejecutando cambios de esquema en tabla `token`');

    // Cambiar portalId a VARCHAR si es entero
    // Añadir columnas si no existen (MySQL 8+ supports IF NOT EXISTS)
    // Modificar portalId a VARCHAR
    await sequelize.query("ALTER TABLE token MODIFY COLUMN portalId VARCHAR(255) NULL;");
    console.log('OK: portalId modified to VARCHAR(255)');

    // Función helper: añade columna si no existe
    async function addColumnIfMissing(columnName, columnDef) {
      const [[exists]] = await sequelize.query(
        `SELECT COUNT(*) as cnt FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = '${process.env.DB_NAME}' AND TABLE_NAME = 'token' AND COLUMN_NAME = '${columnName}'`
      );
      if (exists.cnt === 0) {
        await sequelize.query(`ALTER TABLE token ADD COLUMN ${columnName} ${columnDef};`);
        console.log(`Added column ${columnName}`);
      } else {
        console.log(`Column ${columnName} already exists`);
      }
    }

    await addColumnIfMissing('scopes', 'TEXT NULL');
    await addColumnIfMissing('tokenType', "VARCHAR(255) NULL");
    await addColumnIfMissing('expiresAt', 'DATETIME NULL');

    console.log('Esquema ajustado (o se intentó).');
    await sequelize.close();
  } catch (err) {
    console.error('Error ajustando esquema:', err);
  }
})();
