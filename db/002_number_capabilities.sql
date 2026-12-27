ALTER TABLE phone_numbers ADD COLUMN IF NOT EXISTS outbound_enabled boolean NOT NULL DEFAULT false;
