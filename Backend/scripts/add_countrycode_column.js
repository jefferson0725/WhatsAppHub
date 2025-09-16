import { sequelize } from '../WhatsAppHub/src/config/sequelize.js';

async function run(){
  await sequelize.authenticate();
  const [cols] = await sequelize.query("SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='connections' AND COLUMN_NAME='countryCode'");
  if(cols.length===0){
    console.log('Adding column countryCode');
    await sequelize.query("ALTER TABLE connections ADD COLUMN countryCode VARCHAR(8) DEFAULT NULL");
  } else {
    console.log('Column countryCode already exists');
  }
  const [rows]=await sequelize.query("SHOW CREATE TABLE connections");
  console.log(rows[0]['Create Table']);
  await sequelize.close();
}

run().catch(e=>{console.error(e); process.exit(1)});
