-- v16 migration for the existing academy database (v14/v15). Run ONCE in phpMyAdmin > SQL.
-- Safe to re-run: IF NOT EXISTS skips columns/indexes already added (needs MariaDB, which XAMPP
-- and Hostinger both use). It changes structure only; no existing row is modified or deleted.

ALTER TABLE customers
  ADD COLUMN IF NOT EXISTS gclid VARCHAR(190) NULL AFTER referrer,
  ADD COLUMN IF NOT EXISTS fbclid VARCHAR(190) NULL AFTER gclid;

ALTER TABLE registrations
  ADD COLUMN IF NOT EXISTS customer_name VARCHAR(120) NULL AFTER customer_id,
  ADD COLUMN IF NOT EXISTS customer_email VARCHAR(190) NULL AFTER customer_name,
  ADD COLUMN IF NOT EXISTS customer_phone VARCHAR(30) NULL AFTER customer_email,
  ADD COLUMN IF NOT EXISTS attempt_no INT UNSIGNED NOT NULL DEFAULT 1 AFTER customer_phone,
  ADD COLUMN IF NOT EXISTS failure_message VARCHAR(255) NULL AFTER status_message,
  ADD COLUMN IF NOT EXISTS gateway_env VARCHAR(10) NULL AFTER failure_message,
  ADD COLUMN IF NOT EXISTS confirmation_channel VARCHAR(20) NULL AFTER zenoti_error,
  ADD COLUMN IF NOT EXISTS confirmation_sent_at DATETIME NULL AFTER confirmation_channel,
  ADD COLUMN IF NOT EXISTS confirmation_error VARCHAR(255) NULL AFTER confirmation_sent_at,
  ADD COLUMN IF NOT EXISTS gclid VARCHAR(190) NULL AFTER utm_content,
  ADD COLUMN IF NOT EXISTS fbclid VARCHAR(190) NULL AFTER gclid,
  ADD COLUMN IF NOT EXISTS updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at,
  ADD INDEX IF NOT EXISTS idx_reg_customer (customer_id),
  ADD INDEX IF NOT EXISTS idx_reg_status (status);

-- Backfill the snapshot columns and attempt numbers for rows created before v16.
UPDATE registrations r JOIN customers c ON c.id = r.customer_id
SET r.customer_name = c.name, r.customer_email = c.email, r.customer_phone = c.phone
WHERE r.customer_name IS NULL;

UPDATE registrations r
JOIN (SELECT id, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY created_at, id) AS rn FROM registrations) x ON x.id = r.id
SET r.attempt_no = x.rn;

-- Note: date/time values from before v16 mixed server-local time (created_at) and UTC (paid_at).
-- From v16 everything is UTC. Add 5 hours 30 minutes to read any v16 value as India time.
