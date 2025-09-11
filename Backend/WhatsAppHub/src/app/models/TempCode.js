import { DataTypes } from 'sequelize';
import { sequelize } from '../../config/sequelize.js';

export const TempCode = sequelize.define('TempCode', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  code: { type: DataTypes.STRING, allowNull: false, unique: true },
  userId: { type: DataTypes.INTEGER, allowNull: false },
  used: { type: DataTypes.BOOLEAN, defaultValue: false },
  expiresAt: { type: DataTypes.DATE, allowNull: true }
}, {
  tableName: 'temp_codes',
  timestamps: true
});

export default TempCode;

