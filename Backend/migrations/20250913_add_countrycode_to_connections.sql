-- Add countryCode to connections table
ALTER TABLE connections ADD COLUMN IF NOT EXISTS countryCode VARCHAR(8) DEFAULT NULL;
