import app from './WhatsAppHub/src/app/app.js';
import { hubspotConfig } from './WhatsAppHub/src/config/hubspot.config.js';
import { sequelize } from './WhatsAppHub/src/config/sequelize.js'; // importa sequelize

const PORT = process.env.PORT || 3000;

sequelize.sync().then(() => {
  app.listen(PORT, () => {
    console.log(`Servidor corriendo en puerto ${PORT}`);
    console.log(`OAuth Redirect: ${hubspotConfig.redirectUri}`);
  });
}).catch((err) => {
  console.error('Error sincronizando la base de datos:', err);
});