-- Migration: create tenants table, add tenantId columns and FK constraints
-- Run this script against your MySQL database (example: mysql -u user -p < 20250911_create_tenants_and_fks.sql)

/*
Notes:
- This migration is written for MySQL 8+. If your MySQL version does not support
  `ADD COLUMN IF NOT EXISTS`, run with care: check existing columns first.
- Back up your DB before running. If you have existing rows, add tenant rows and
  backfill tenantId values before adding NOT NULL constraints or enabling FK
  enforcement.
*/

CREATE TABLE IF NOT EXISTS tenants (
  id INT AUTO_INCREMENT PRIMARY KEY,
  hubPortalId VARCHAR(255) NOT NULL UNIQUE,
  name VARCHAR(255),
  email VARCHAR(255),
  metadata JSON,
  createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Add tenantId columns (nullable) to existing tables
ALTER TABLE users ADD COLUMN IF NOT EXISTS tenantId INT NULL;
ALTER TABLE token ADD COLUMN IF NOT EXISTS tenantId INT NULL;
ALTER TABLE temp_codes ADD COLUMN IF NOT EXISTS tenantId INT NULL;
ALTER TABLE connections ADD COLUMN IF NOT EXISTS tenantId INT NULL;

-- Create indexes to speed up tenant lookups
CREATE INDEX IF NOT EXISTS ix_users_tenantId ON users(tenantId);
CREATE INDEX IF NOT EXISTS ix_token_tenantId ON token(tenantId);
CREATE INDEX IF NOT EXISTS ix_temp_codes_tenantId ON temp_codes(tenantId);
CREATE INDEX IF NOT EXISTS ix_connections_tenantId ON connections(tenantId);

-- Unique constraint per tenant: instanceName must be unique inside tenant
-- If your Connection.instanceName is nullable, consider adding NOT NULL first or
-- use a filtered unique index if supported. Here we create a compound unique index.
CREATE UNIQUE INDEX IF NOT EXISTS ux_connections_tenant_instance ON connections(tenantId, instanceName);

-- Add foreign key constraints (best-effort). If FK addition fails, address existing
-- orphan values or set tenantId to NULL for those rows before re-running.
-- Use ON DELETE SET NULL for users to preserve historical records.
ALTER TABLE users
  ADD CONSTRAINT fk_users_tenant FOREIGN KEY (tenantId) REFERENCES tenants(id)
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE token
  ADD CONSTRAINT fk_token_tenant FOREIGN KEY (tenantId) REFERENCES tenants(id)
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE temp_codes
  ADD CONSTRAINT fk_temp_codes_tenant FOREIGN KEY (tenantId) REFERENCES tenants(id)
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE connections
  ADD CONSTRAINT fk_connections_tenant FOREIGN KEY (tenantId) REFERENCES tenants(id)
    ON DELETE CASCADE ON UPDATE CASCADE;

-- End of migration
