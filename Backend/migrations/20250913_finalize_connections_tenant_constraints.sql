-- Idempotent migration to finalize connections tenant constraints
-- Steps:
-- 1) Drop existing fk_connections_tenant if it exists
-- 2) Ensure composite unique index ux_connections_tenant_instance exists
-- 3) Modify tenantId to NOT NULL (only after backfill)
-- 4) Recreate fk_connections_tenant with ON DELETE RESTRICT ON UPDATE CASCADE

SET @schema := DATABASE();

-- 1) drop fk if exists
SET @fk_exists = (
  SELECT COUNT(*) FROM information_schema.REFERENTIAL_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = @schema AND CONSTRAINT_NAME = 'fk_connections_tenant'
);
-- Use dynamic SQL to drop if exists
SELECT CASE WHEN @fk_exists > 0 THEN CONCAT('ALTER TABLE connections DROP FOREIGN KEY fk_connections_tenant') ELSE 'SELECT 1' END INTO @dropfk;
PREPARE stmt FROM @dropfk; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 2) ensure composite unique index exists
SET @idx_exists = (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = @schema AND TABLE_NAME = 'connections' AND INDEX_NAME = 'ux_connections_tenant_instance'
);
SELECT CASE WHEN @idx_exists = 0 THEN 'CREATE UNIQUE INDEX ux_connections_tenant_instance ON connections (tenantId, instanceName)' ELSE 'SELECT 1' END INTO @createidx;
PREPARE stmt2 FROM @createidx; EXECUTE stmt2; DEALLOCATE PREPARE stmt2;

-- 3) modify tenantId to NOT NULL - assume backfill already performed
-- This will fail if there are still NULLs; run in a controlled environment
ALTER TABLE connections MODIFY COLUMN tenantId INT NOT NULL;

-- 4) recreate fk
ALTER TABLE connections ADD CONSTRAINT fk_connections_tenant FOREIGN KEY (tenantId) REFERENCES tenants(id) ON DELETE RESTRICT ON UPDATE CASCADE;

-- End migration
