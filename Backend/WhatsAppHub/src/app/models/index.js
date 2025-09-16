import { sequelize } from '../../config/sequelize.js';
import { User } from './User.js';
import { Token } from './Token.js';
import { TempCode } from './TempCode.js';
import Connection from './Connection.js';
import Tenant from './Tenant.js';
import Log from './Log.js';

// Define associations centrally
Tenant.hasMany(User, { foreignKey: 'tenantId' });
User.belongsTo(Tenant, { foreignKey: 'tenantId' });

Tenant.hasMany(Token, { foreignKey: 'tenantId' });
Token.belongsTo(Tenant, { foreignKey: 'tenantId' });

Tenant.hasMany(Connection, { foreignKey: 'tenantId' });
Connection.belongsTo(Tenant, { foreignKey: 'tenantId' });

User.hasMany(TempCode, { foreignKey: 'userId' });
TempCode.belongsTo(User, { foreignKey: 'userId' });

// Optionally associate logs (not enforcing FK to allow external ids)
// Log.belongsTo(Connection, { foreignKey: 'connection_id', targetKey: 'id' });

// Export models and sequelize instance
export {
  sequelize,
  User,
  Token,
  TempCode,
  Connection,
  Log,
  Tenant
};

export default {
  sequelize,
  User,
  Token,
  TempCode,
  Connection,
  Log,
  Tenant
};
