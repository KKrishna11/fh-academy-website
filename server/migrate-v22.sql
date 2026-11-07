-- v22 migration for the existing academy database (v16 or later). Run ONCE in phpMyAdmin > SQL.
-- Safe to re-run. Structure only: no existing row is changed or deleted.
-- Adds: refund_due status (paid but seat gone / duplicate / amount differs), re-check tracking,
-- and per-channel confirmation tracking so failed emails/WhatsApp are retried automatically.

ALTER TABLE registrations
  MODIFY COLUMN status ENUM('pending','paid','failed','cancelled','expired','refund_due') NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS refund_reason VARCHAR(80) NULL AFTER status,
  ADD COLUMN IF NOT EXISTS last_checked_at DATETIME NULL AFTER refund_reason,
  ADD COLUMN IF NOT EXISTS confirm_email_status VARCHAR(10) NULL AFTER last_checked_at,
  ADD COLUMN IF NOT EXISTS confirm_wa_status VARCHAR(10) NULL AFTER confirm_email_status,
  ADD COLUMN IF NOT EXISTS confirm_attempts INT UNSIGNED NOT NULL DEFAULT 0 AFTER confirm_wa_status,
  ADD COLUMN IF NOT EXISTS confirm_last_try DATETIME NULL AFTER confirm_attempts;

-- Orders confirmed before v22 already had their confirmation attempted by the old code: do not resend.
UPDATE registrations SET confirm_email_status='sent', confirm_wa_status='sent', confirm_attempts=5
WHERE status='paid' AND confirm_attempts=0 AND confirmation_channel IS NOT NULL;
