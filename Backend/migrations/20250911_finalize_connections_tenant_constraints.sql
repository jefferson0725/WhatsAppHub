-- Migration: ensure connections are unique per tenant
-- 1) Try to drop old unique index on instanceName (name may vary). If it doesn't exist the statement may fail; run in a try/catch or from a migration runner that tolerates errors.
-- 2) Create unique composite index on (tenantId, instanceName)

-- NOTE: backup your DB before running this migration.

-- Drop potential old unique index (adjust name if needed)
-- If the previous unique index had a different name, replace ux_instanceName with the actual name from SHOW INDEXES
ALTER TABLE connections DROP INDEX ux_instanceName;

-- Create composite unique index
CREATE UNIQUE INDEX ux_connections_tenant_instance ON connections (tenantId, instanceName);

-- Optional: make tenantId NOT NULL only after you've backfilled tenantId for all rows
-- ALTER TABLE connections MODIFY COLUMN tenantId INT NOT NULL;
