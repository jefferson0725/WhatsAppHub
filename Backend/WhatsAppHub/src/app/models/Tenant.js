import { DataTypes } from 'sequelize';
import { sequelize } from '../../config/sequelize.js';

export const Tenant = sequelize.define('Tenant', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  hubPortalId: { type: DataTypes.STRING, allowNull: false, unique: true },
  name: { type: DataTypes.STRING, allowNull: true },
  email: { type: DataTypes.STRING, allowNull: true },
  metadata: { type: DataTypes.JSON, allowNull: true }
}, {
  tableName: 'tenants',
  timestamps: true
});

export default Tenant;
