'use strict';
// MySQL repository (Hostinger MySQL / phpMyAdmin). All SQL lives here.
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

const UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid'];
const nowUtc = () => new Date();

async function create(cfg) {
  const pool = mysql.createPool({
    host: cfg.host, port: cfg.port, user: cfg.user, password: cfg.password, database: cfg.database,
    waitForConnections: true, connectionLimit: 8, charset: 'utf8mb4', timezone: 'Z', dateStrings: false,
    multipleStatements: true,
  });
  // v16: every connection works in UTC so created_at (CURRENT_TIMESTAMP), paid_at (UTC_TIMESTAMP())
  // and hold_expires_at (passed from Node) all live on one clock. Add 5:30 to read as India time.
  pool.on('connection', (conn) => { conn.query("SET time_zone = '+00:00'"); });
  const repo = {
    async init() {
      const sql = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');
      await pool.query(sql);
    },
    async close() { await pool.end(); },
    /** v22 columns present? (schema.sql only creates NEW databases; an old one needs migrate-v22.sql once.) */
    async checkSchema() {
      try { await pool.query('SELECT refund_reason, last_checked_at, confirm_email_status, confirm_wa_status, confirm_attempts, confirm_last_try FROM registrations LIMIT 1'); return true; }
      catch (e) { return !/Unknown column/i.test(e.message); }
    },

    /** Insert or update by (email, phone). Stage only moves forward: lead < checkout < customer. */
    async upsertCustomer(c) {
      const rank = { lead: 1, checkout: 2, customer: 3 };
      const [rows] = await pool.execute('SELECT id, stage, consent_marketing FROM customers WHERE email=? AND phone=?', [c.email, c.phone]);
      if (rows.length) {
        const r = rows[0];
        const stage = rank[c.stage] > rank[r.stage] ? c.stage : r.stage;
        await pool.execute(
          'UPDATE customers SET name=?, city=COALESCE(?,city), stage=?, consent_marketing=GREATEST(consent_marketing,?), consent_at=IF(?=1 AND consent_at IS NULL,?,consent_at), consent_text=IF(?=1,?,consent_text) WHERE id=?',
          [c.name, c.city || null, stage, c.consent ? 1 : 0, c.consent ? 1 : 0, nowUtc(), c.consent ? 1 : 0, c.consentText || null, r.id]);
        return r.id;
      }
      const [res] = await pool.execute(
        `INSERT INTO customers (name,email,phone,city,stage,consent_marketing,consent_at,consent_text,${UTM.join(',')},landing_path,referrer) VALUES (?,?,?,?,?,?,?,?,${UTM.map(() => '?').join(',')},?,?)`,
        [c.name, c.email, c.phone, c.city || null, c.stage, c.consent ? 1 : 0, c.consent ? nowUtc() : null, c.consent ? c.consentText || null : null,
         ...UTM.map((k) => c[k] || null), c.landing_path || null, c.referrer || null]);
      return res.insertId;
    },
    async addEnquiry(customerId, e) {
      await pool.execute(
        `INSERT INTO enquiries (customer_id,course,experience,message,${UTM.join(',')},landing_path,referrer) VALUES (?,?,?,?,${UTM.map(() => '?').join(',')},?,?)`,
        [customerId, e.course || null, e.experience || null, e.message || null, ...UTM.map((k) => e[k] || null), e.landing_path || null, e.referrer || null]);
    },

    /** Seat check and insert in one transaction, serialised per batch. Returns null when the batch is full. */
    async createRegistrationIfSeat(reg, seats) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        await conn.execute('INSERT IGNORE INTO batch_locks (batch_id) VALUES (?)', [reg.batch_id]);
        await conn.execute('SELECT batch_id FROM batch_locks WHERE batch_id=? FOR UPDATE', [reg.batch_id]);
        const [[{ n }]] = await conn.execute(
          "SELECT COUNT(*) AS n FROM registrations WHERE batch_id=? AND (status='paid' OR (status='pending' AND hold_expires_at > UTC_TIMESTAMP()))", [reg.batch_id]);
        if (n >= seats) { await conn.rollback(); return null; }
        const [[{ a }]] = await conn.execute('SELECT COUNT(*) AS a FROM registrations WHERE customer_id=?', [reg.customer_id]);
        const cols = ['order_id', 'customer_id', 'customer_name', 'customer_email', 'customer_phone', 'attempt_no', 'course_number', 'course_name', 'batch_id', 'batch_dates', 'amount_inr', 'fee_inr', 'gst_inr', 'is_test', 'hold_expires_at', 'gateway_env', ...UTM];
        const vals = [reg.order_id, reg.customer_id, reg.customer_name || null, reg.customer_email || null, reg.customer_phone || null, a + 1,
          reg.course_number, reg.course_name, reg.batch_id, reg.batch_dates, reg.amount_inr, reg.fee_inr ?? null, reg.gst_inr ?? null, reg.is_test ? 1 : 0, reg.hold_expires_at, reg.gateway_env || null,
          ...UTM.map((k) => reg[k] || null)];
        if (cols.length !== vals.length) throw new Error('registration insert: column/value count mismatch'); // never again
        await conn.execute(`INSERT INTO registrations (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, vals);
        await conn.commit();
        return true;
      } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
    },
    async seatsTaken(batchId) {
      const [[{ n }]] = await pool.execute(
        "SELECT COUNT(*) AS n FROM registrations WHERE batch_id=? AND (status='paid' OR (status='pending' AND hold_expires_at > UTC_TIMESTAMP()))", [batchId]);
      return Number(n);
    },
    async getRegistration(orderId) {
      const [rows] = await pool.execute(
        'SELECT r.*, c.name AS customer_name, c.email AS customer_email, c.phone AS customer_phone FROM registrations r JOIN customers c ON c.id=r.customer_id WHERE r.order_id=?', [orderId]);
      return rows[0] || null;
    },
    /** Idempotent: only the first call that moves a row out of an unpaid state wins. */
    async markPaid(orderId, f) {
      const [res] = await pool.execute(
        "UPDATE registrations SET status='paid', paid_at=UTC_TIMESTAMP(), ccavenue_tracking_id=?, ccavenue_bank_ref=?, payment_mode=?, ccavenue_status=?, status_message=?, verified_server_side=? WHERE order_id=? AND status NOT IN ('paid','refund_due')",
        [f.tracking_id || null, f.bank_ref_no || null, f.payment_mode || null, f.order_status || null, f.status_message || null, f.verified ? 1 : 0, orderId]);
      return res.affectedRows === 1;
    },
    async markUnpaid(orderId, status, f) {
      const [res] = await pool.execute(
        "UPDATE registrations SET status=?, ccavenue_tracking_id=COALESCE(?,ccavenue_tracking_id), ccavenue_bank_ref=COALESCE(?,ccavenue_bank_ref), payment_mode=COALESCE(?,payment_mode), ccavenue_status=?, status_message=?, failure_message=? WHERE order_id=? AND status NOT IN ('paid','refund_due')",
        [status, f.tracking_id || null, f.bank_ref_no || null, f.payment_mode || null, f.order_status || null, (f.status_message || '').slice(0, 250) || null, (f.failure_message || '').slice(0, 250) || null, orderId]);
      return res.affectedRows === 1;
    },

    /**
     * Mark an order paid ONLY if a seat is really free (v22). Runs under the same per-batch lock as
     * checkout. Late payments (hold already expired and the seat resold), a second payment by the same
     * person for the same batch, and anything else that would oversell become 'refund_due' so the
     * owner can refund. Returns 'paid', 'refund_due' (first time only) or 'already' (nothing changed).
     */
    async markPaidIfSeat(orderId, f, seats) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [[reg]] = await conn.execute('SELECT batch_id, status, customer_email FROM registrations WHERE order_id=? FOR UPDATE', [orderId]);
        if (!reg || reg.status === 'paid' || reg.status === 'refund_due') { await conn.rollback(); return 'already'; }
        await conn.execute('INSERT IGNORE INTO batch_locks (batch_id) VALUES (?)', [reg.batch_id]);
        await conn.execute('SELECT batch_id FROM batch_locks WHERE batch_id=? FOR UPDATE', [reg.batch_id]);
        const [[{ n }]] = await conn.execute("SELECT COUNT(*) AS n FROM registrations WHERE batch_id=? AND status='paid'", [reg.batch_id]);
        const [[{ d }]] = await conn.execute("SELECT COUNT(*) AS d FROM registrations WHERE batch_id=? AND status='paid' AND customer_email=?", [reg.batch_id, reg.customer_email]);
        let reason = null;
        if (d > 0) reason = 'duplicate_payment_same_batch'; else if (n >= seats) reason = 'seat_no_longer_available';
        if (reason) {
          await conn.execute("UPDATE registrations SET status='refund_due', refund_reason=?, ccavenue_tracking_id=?, ccavenue_bank_ref=?, payment_mode=?, ccavenue_status=?, status_message=?, verified_server_side=1, paid_at=UTC_TIMESTAMP() WHERE order_id=?",
            [reason, f.tracking_id || null, f.bank_ref_no || null, f.payment_mode || null, f.order_status || null, (f.status_message || '').slice(0, 250) || null, orderId]);
          await conn.commit(); return 'refund_due';
        }
        await conn.execute("UPDATE registrations SET status='paid', paid_at=UTC_TIMESTAMP(), ccavenue_tracking_id=?, ccavenue_bank_ref=?, payment_mode=?, ccavenue_status=?, status_message=?, verified_server_side=? WHERE order_id=?",
          [f.tracking_id || null, f.bank_ref_no || null, f.payment_mode || null, f.order_status || null, (f.status_message || '').slice(0, 250) || null, f.verified ? 1 : 0, orderId]);
        await conn.commit(); return 'paid';
      } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
    },
    /** The payment arrived but the amount differs from our record: keep the money case for the owner. */
    async markRefundDue(orderId, reason, f) {
      const [res] = await pool.execute(
        "UPDATE registrations SET status='refund_due', refund_reason=?, ccavenue_tracking_id=COALESCE(?,ccavenue_tracking_id), ccavenue_status=?, status_message=? WHERE order_id=? AND status NOT IN ('paid','refund_due')",
        [reason, f.tracking_id || null, f.order_status || null, (f.status_message || '').slice(0, 250) || null, orderId]);
      return res.affectedRows === 1;
    },
    async findPaidSameBatch(email, batchId) {
      const [rows] = await pool.execute("SELECT order_id FROM registrations WHERE batch_id=? AND customer_email=? AND status='paid' LIMIT 1", [batchId, email]);
      return rows[0] || null;
    },
    async findRecentAttempt(email, batchId, seconds) {
      const [rows] = await pool.execute("SELECT order_id FROM registrations WHERE batch_id=? AND customer_email=? AND status='pending' AND created_at > UTC_TIMESTAMP() - INTERVAL ? SECOND LIMIT 1", [batchId, email, seconds]);
      return rows[0] || null;
    },
    /**
     * Orders that may still be settled by CCAvenue: pending, or expired (tab closed, slow bank) within
     * the last 3 days. Newer orders are re-checked every 2 minutes, older ones every 30 minutes.
     */
    async findToRecheck(limit = 25) {
      const [rows] = await pool.execute(
        `SELECT r.*, c.name AS customer_name, c.email AS customer_email, c.phone AS customer_phone FROM registrations r JOIN customers c ON c.id=r.customer_id
         WHERE r.status IN ('pending','expired') AND r.created_at > UTC_TIMESTAMP() - INTERVAL 3 DAY
           AND (r.last_checked_at IS NULL OR r.last_checked_at < UTC_TIMESTAMP() - INTERVAL IF(r.created_at > UTC_TIMESTAMP() - INTERVAL 1 HOUR, 100, 1800) SECOND)
         ORDER BY r.id LIMIT ${Number(limit) | 0}`);
      return rows;
    },
    async touchChecked(orderId) { await pool.execute('UPDATE registrations SET last_checked_at=UTC_TIMESTAMP() WHERE order_id=?', [orderId]); },
    /** Paid orders whose email or WhatsApp confirmation has not gone out yet (retried a few times). */
    async findConfirmationsToRetry(limit = 25) {
      const [rows] = await pool.execute(
        `SELECT r.*, c.name AS customer_name, c.email AS customer_email, c.phone AS customer_phone FROM registrations r JOIN customers c ON c.id=r.customer_id
         WHERE r.status='paid' AND r.paid_at > UTC_TIMESTAMP() - INTERVAL 3 DAY AND r.confirm_attempts < 5
           AND ((r.confirm_email_status IS NULL OR r.confirm_email_status='failed') OR (r.confirm_wa_status IS NULL OR r.confirm_wa_status='failed'))
           AND (r.confirm_last_try IS NULL OR r.confirm_last_try < UTC_TIMESTAMP() - INTERVAL 5 MINUTE)
         ORDER BY r.id LIMIT ${Number(limit) | 0}`);
      return rows;
    },
    /** statuses: sent | failed | skipped (channel not configured or permanent problem). */
    async recordConfirmationState(orderId, f) {
      await pool.execute(
        'UPDATE registrations SET confirm_email_status=COALESCE(?,confirm_email_status), confirm_wa_status=COALESCE(?,confirm_wa_status), confirm_attempts=confirm_attempts+1, confirm_last_try=UTC_TIMESTAMP(), confirmation_channel=?, confirmation_sent_at=?, confirmation_error=? WHERE order_id=?',
        [f.email || null, f.wa || null, f.channel || null, f.sentAt || null, (f.error || '').slice(0, 250) || null, orderId]);
    },
    /** Orders waiting on the server-side status check (callback arrived, CCAvenue not yet confirmable). */
    async findAwaitingVerification(limit = 25) {
      const [rows] = await pool.execute(
        "SELECT r.*, c.name AS customer_name, c.email AS customer_email, c.phone AS customer_phone FROM registrations r JOIN customers c ON c.id=r.customer_id WHERE r.status='pending' AND r.status_message='awaiting_server_verification' ORDER BY r.id LIMIT ?", [limit]);
      return rows;
    },
    /** Keep the seat reserved while we wait for CCAvenue to confirm (default 45 minutes). */
    async extendHold(orderId, minutes) {
      await pool.execute("UPDATE registrations SET hold_expires_at = UTC_TIMESTAMP() + INTERVAL ? MINUTE WHERE order_id=? AND status='pending'", [minutes, orderId]);
    },
    /** Record how the enrolment confirmation went (email and/or WhatsApp). */
    async recordConfirmation(orderId, f) {
      await pool.execute(
        'UPDATE registrations SET confirmation_channel=?, confirmation_sent_at=?, confirmation_error=? WHERE order_id=?',
        [f.channel || null, f.sentAt || null, (f.error || '').slice(0, 250) || null, orderId]);
    },
    async setCustomerStage(customerId, stage) { await pool.execute('UPDATE customers SET stage=? WHERE id=?', [stage, customerId]); },
    async setZenoti(orderId, f) {
      await pool.execute('UPDATE registrations SET zenoti_registration_id=?, zenoti_invoice_id=?, zenoti_sync=?, zenoti_error=? WHERE order_id=?',
        [f.registrationId || null, f.invoiceId || null, f.sync, (f.error || '').slice(0, 250) || null, orderId]);
    },
    async setZenotiGuest(customerId, guestId) { await pool.execute('UPDATE customers SET zenoti_guest_id=? WHERE id=?', [guestId, customerId]); },
    async expirePending() {
      await pool.execute("UPDATE registrations SET status='expired' WHERE status='pending' AND hold_expires_at <= UTC_TIMESTAMP()");
    },
    async addEvent(orderId, source, payload) {
      await pool.execute('INSERT INTO payment_events (order_id,source,payload) VALUES (?,?,?)', [orderId, source, JSON.stringify(payload)]);
    },
    async exportRows(type) {
      const q = {
        customers: 'SELECT * FROM customers ORDER BY id',
        enquiries: 'SELECT e.*, c.name, c.email, c.phone FROM enquiries e JOIN customers c ON c.id=e.customer_id ORDER BY e.id',
        registrations: 'SELECT r.*, c.name, c.email, c.phone, c.zenoti_guest_id FROM registrations r JOIN customers c ON c.id=r.customer_id ORDER BY r.id',
      }[type];
      if (!q) return null;
      const [rows] = await pool.query(q);
      return rows;
    },
    async ping() { await pool.query('SELECT 1'); },
  };
  return repo;
}
module.exports = { create };
