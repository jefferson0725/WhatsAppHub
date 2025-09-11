import { DataTypes } from 'sequelize';
import { sequelize } from '../../config/sequelize.js';

export const User = sequelize.define('User', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  hubPortalId: { type: DataTypes.STRING, allowNull: true, unique: true },
  email: { type: DataTypes.STRING, allowNull: true },
  name: { type: DataTypes.STRING, allowNull: true },
}, {
  tableName: 'users',
  timestamps: true
});

export default User;
