import dotenv from 'dotenv';
dotenv.config();
console.log('DB_USER:', process.env.DB_USER);
console.log('DB_PASS:', process.env.DB_PASS ? '***' : undefined);

(async () => {
  try {
    // Importar dinámicamente para garantizar que dotenv ya cargó las variables
    const { sequelize } = await import('../WhatsAppHub/src/config/sequelize.js');
    const { Token } = await import('../WhatsAppHub/src/app/models/Token.js');

    await sequelize.authenticate();
    console.log('Conectado a la BD.');

    const rows = await Token.findAll({ raw: true });
    console.log('Registros en tabla `token`:', rows.length);
    console.dir(rows, { depth: null });
    await sequelize.close();
  } catch (err) {
    console.error('Error inspeccionando tokens:', err);
  }
})();
