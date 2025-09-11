import { DataTypes } from 'sequelize';
import { sequelize } from '../../config/sequelize.js';

export const Token = sequelize.define('Token', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  portalId: {
    type: DataTypes.STRING,
    allowNull: true,
    unique: true
  },
  accessToken: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  refreshToken: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  expiresAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  scopes: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  tokenType: {
    type: DataTypes.STRING,
    allowNull: true
  }
}, {
  tableName: 'token',
  timestamps: true,
  indexes: [
    { unique: true, fields: ['portalId'] }
  ]
});