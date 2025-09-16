import { DataTypes } from 'sequelize';
import { sequelize } from '../../config/sequelize.js';

export const Connection = sequelize.define('Connection', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  tenantId: { type: DataTypes.INTEGER, allowNull: false },
  instanceName: { type: DataTypes.STRING, allowNull: false },
  displayName: { type: DataTypes.STRING, allowNull: true },
  status: { type: DataTypes.STRING, allowNull: true },
  phone: { type: DataTypes.STRING, allowNull: true },
  countryCode: { type: DataTypes.STRING(8), allowNull: true },
  hasWebhook: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  metadata: { type: DataTypes.JSON, allowNull: true }
}, {
  tableName: 'connections',
  timestamps: true
  ,
  indexes: [
    {
      name: 'ux_connections_tenant_instance',
      unique: true,
      fields: ['tenantId', 'instanceName']
    }
  ]
});



export default Connection;
