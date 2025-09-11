import { DataTypes } from 'sequelize';
import { sequelize } from '../../config/sequelize.js';

export const Connection = sequelize.define('Connection', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  tenantId: { type: DataTypes.INTEGER, allowNull: false },
  instanceName: { type: DataTypes.STRING, allowNull: false, unique: true },
  displayName: { type: DataTypes.STRING, allowNull: true },
  status: { type: DataTypes.STRING, allowNull: true },
  phone: { type: DataTypes.STRING, allowNull: true },
  hasWebhook: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  metadata: { type: DataTypes.JSON, allowNull: true }
}, {
  tableName: 'connections',
  timestamps: true
});



export default Connection;
