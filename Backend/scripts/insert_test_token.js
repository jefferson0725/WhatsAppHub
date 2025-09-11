import dotenv from 'dotenv';
dotenv.config();

(async () => {
  try {
    const { sequelize } = await import('../WhatsAppHub/src/config/sequelize.js');
    const { Token } = await import('../WhatsAppHub/src/app/models/Token.js');

    await sequelize.authenticate();
    console.log('Conectado a la BD.');

    const now = new Date();
    const [created] = await Token.findOrCreate({
      where: { portalId: 'test-portal' },
      defaults: {
        accessToken: 'test-access-token',
        refreshToken: 'test-refresh-token',
        expiresAt: new Date(Date.now() + 3600 * 1000),
        scopes: 'test.scope',
        tokenType: 'bearer',
        createdAt: now,
        updatedAt: now
      }
    });

    console.log('Registro creado/obtenido id:', created.id);

    const rows = await Token.findAll({ where: { portalId: 'test-portal' }, raw: true });
    console.dir(rows, { depth: null });

    await sequelize.close();
  } catch (err) {
    console.error('Error insertando token de prueba:', err);
  }
})();
