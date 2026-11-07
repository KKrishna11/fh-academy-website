-- Import in phpMyAdmin (Hostinger hPanel > Databases > phpMyAdmin > Import), or let the server create it on first start.
-- MySQL 5.7+/MariaDB 10.3+, utf8mb4. No card data is ever stored.
-- v16: ALL date/time columns are UTC (the server sets the session time_zone to UTC on every
-- connection). To read them as India time, add 5 hours 30 minutes.
-- Existing database from v14/v15? Run migrate-v16.sql once instead of re-importing this file.
CREATE TABLE IF NOT EXISTS customers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL, email VARCHAR(190) NOT NULL, phone VARCHAR(30) NOT NULL, city VARCHAR(80) NULL,
  stage ENUM('lead','checkout','customer') NOT NULL DEFAULT 'lead',
  zenoti_guest_id VARCHAR(80) NULL,
  consent_marketing TINYINT(1) NOT NULL DEFAULT 0,
  consent_at DATETIME NULL, consent_text VARCHAR(500) NULL,
  utm_source VARCHAR(120) NULL, utm_medium VARCHAR(120) NULL, utm_campaign VARCHAR(160) NULL, utm_term VARCHAR(160) NULL, utm_content VARCHAR(160) NULL,
  landing_path VARCHAR(255) NULL, referrer VARCHAR(255) NULL,
  gclid VARCHAR(190) NULL, fbclid VARCHAR(190) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_customer (email, phone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS enquiries (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  customer_id INT UNSIGNED NOT NULL,
  course VARCHAR(160) NULL, experience VARCHAR(80) NULL, message TEXT NULL,
  utm_source VARCHAR(120) NULL, utm_medium VARCHAR(120) NULL, utm_campaign VARCHAR(160) NULL, utm_term VARCHAR(160) NULL, utm_content VARCHAR(160) NULL,
  landing_path VARCHAR(255) NULL, referrer VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_enq_cust FOREIGN KEY (customer_id) REFERENCES customers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS registrations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id VARCHAR(40) NOT NULL UNIQUE,
  customer_id INT UNSIGNED NOT NULL,
  -- Snapshot of the person at checkout time, so this table reads on its own in phpMyAdmin.
  customer_name VARCHAR(120) NULL, customer_email VARCHAR(190) NULL, customer_phone VARCHAR(30) NULL,
  -- Which payment attempt of this customer this row is (1 = first). One customer, many attempts.
  attempt_no INT UNSIGNED NOT NULL DEFAULT 1,
  course_number INT NOT NULL, course_name VARCHAR(160) NOT NULL,
  batch_id VARCHAR(40) NOT NULL, batch_dates VARCHAR(80) NOT NULL,
  amount_inr DECIMAL(10,2) NOT NULL,            -- total charged = course fee + GST
  fee_inr DECIMAL(10,2) NULL,                    -- listed course fee
  gst_inr DECIMAL(10,2) NULL,                    -- GST added on top (5%; 0 for test courses)
  is_test TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('pending','paid','failed','cancelled','expired','refund_due') NOT NULL DEFAULT 'pending',
  refund_reason VARCHAR(80) NULL,
  last_checked_at DATETIME NULL,
  confirm_email_status VARCHAR(10) NULL, confirm_wa_status VARCHAR(10) NULL, confirm_attempts INT UNSIGNED NOT NULL DEFAULT 0, confirm_last_try DATETIME NULL,
  hold_expires_at DATETIME NOT NULL,
  ccavenue_tracking_id VARCHAR(40) NULL, ccavenue_bank_ref VARCHAR(60) NULL, payment_mode VARCHAR(40) NULL,
  ccavenue_status VARCHAR(40) NULL, status_message VARCHAR(255) NULL, failure_message VARCHAR(255) NULL,
  -- test or live: which CCAvenue environment this order went to (payment troubleshooting).
  gateway_env VARCHAR(10) NULL,
  verified_server_side TINYINT(1) NOT NULL DEFAULT 0,
  zenoti_registration_id VARCHAR(80) NULL, zenoti_invoice_id VARCHAR(80) NULL,
  zenoti_sync ENUM('not_started','synced','failed') NOT NULL DEFAULT 'not_started',
  zenoti_error VARCHAR(255) NULL,
  -- Enrolment confirmation delivery (email and/or WhatsApp).
  confirmation_channel VARCHAR(20) NULL, confirmation_sent_at DATETIME NULL, confirmation_error VARCHAR(255) NULL,
  utm_source VARCHAR(120) NULL, utm_medium VARCHAR(120) NULL, utm_campaign VARCHAR(160) NULL, utm_term VARCHAR(160) NULL, utm_content VARCHAR(160) NULL,
  gclid VARCHAR(190) NULL, fbclid VARCHAR(190) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  paid_at DATETIME NULL,
  KEY idx_batch_status (batch_id, status),
  KEY idx_reg_customer (customer_id),
  KEY idx_reg_status (status),
  CONSTRAINT fk_reg_cust FOREIGN KEY (customer_id) REFERENCES customers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS payment_events (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id VARCHAR(40) NOT NULL, source VARCHAR(20) NOT NULL, payload MEDIUMTEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_ev_order (order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One row per batch, used only to serialise seat checks.
CREATE TABLE IF NOT EXISTS batch_locks (batch_id VARCHAR(40) PRIMARY KEY) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
