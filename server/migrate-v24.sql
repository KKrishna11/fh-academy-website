-- v24 migration for the existing academy database (v22 or later). Run ONCE in phpMyAdmin > SQL. Safe to re-run.
-- Adds the fee / GST split to each registration. amount_inr keeps meaning "total charged" (fee + GST).
-- No existing row is changed: orders made before this update simply have no split (NULL).
ALTER TABLE registrations
  ADD COLUMN IF NOT EXISTS fee_inr DECIMAL(10,2) NULL AFTER amount_inr,
  ADD COLUMN IF NOT EXISTS gst_inr DECIMAL(10,2) NULL AFTER fee_inr;

ALTER TABLE enquiries
  ADD COLUMN IF NOT EXISTS gclid VARCHAR(190) NULL AFTER referrer,
  ADD COLUMN IF NOT EXISTS fbclid VARCHAR(190) NULL AFTER gclid;