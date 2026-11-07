'use strict';
// In-memory stand-in with the same interface as src/repo.js, for tests without a MySQL server.
module.exports = function memRepo() {
  const customers = [], enquiries = [], regs = [], events = [];
  const rank = { lead: 1, checkout: 2, customer: 3 };
  return {
    customers, enquiries, regs, events,
    async ping() {}, async init() {}, async close() {},
    async upsertCustomer(c) {
      let r = customers.find((x) => x.email === c.email && x.phone === c.phone);
      if (r) { if (rank[c.stage] > rank[r.stage]) r.stage = c.stage; return r.id; }
      r = { id: customers.length + 1, ...c }; customers.push(r); return r.id;
    },
    async addEnquiry(id, e) { enquiries.push({ customer_id: id, ...e }); },
    async createRegistrationIfSeat(reg, seats) {
      if (regs.some((r) => r.order_id === reg.order_id)) { const e = new Error('duplicate order_id'); e.code = 'ER_DUP_ENTRY'; throw e; }
      const n = regs.filter((r) => r.batch_id === reg.batch_id && (r.status === 'paid' || (r.status === 'pending' && r.hold_expires_at > new Date()))).length;
      if (n >= seats) return null;
      const attempt_no = regs.filter((r) => r.customer_id === reg.customer_id).length + 1;
      regs.push({ ...reg, attempt_no, status: 'pending', created_at: new Date(), created_ms: Date.now() }); return true;
    },
    async findAwaitingVerification() { return regs.filter((r) => r.status === 'pending' && r.status_message === 'awaiting_server_verification').map((r) => { const c = customers.find((x) => x.id === r.customer_id); return { ...r, customer_name: c.name, customer_email: c.email, customer_phone: c.phone }; }); },
    async extendHold(o, min) { const r = regs.find((x) => x.order_id === o); if (r) r.hold_expires_at = new Date(Date.now() + min * 60000); },
    async recordConfirmation(o, f) { Object.assign(regs.find((x) => x.order_id === o), { confirmation_channel: f.channel, confirmation_error: f.error || null }); },
    async seatsTaken(b) { return regs.filter((r) => r.batch_id === b && (r.status === 'paid' || (r.status === 'pending' && r.hold_expires_at > new Date()))).length; },
    async getRegistration(o) { const r = regs.find((x) => x.order_id === o); if (!r) return null; const c = customers.find((x) => x.id === r.customer_id); return { ...r, customer_name: c.name, customer_email: c.email, customer_phone: c.phone }; },
    async markPaid(o, f) { const r = regs.find((x) => x.order_id === o); if (r.status === 'paid' || r.status === 'refund_due') return false; Object.assign(r, { status: 'paid', ccavenue_tracking_id: f.tracking_id, ccavenue_bank_ref: f.bank_ref_no, verified_server_side: f.verified }); return true; },
    async markUnpaid(o, s, f) { const r = regs.find((x) => x.order_id === o); if (r.status === 'paid' || r.status === 'refund_due') return false; Object.assign(r, { status: s, status_message: f.status_message, ccavenue_status: f.order_status, failure_message: f.failure_message || null }); return true; },
    async markPaidIfSeat(o, f, seats) {
      const r = regs.find((x) => x.order_id === o);
      if (!r || r.status === 'paid' || r.status === 'refund_due') return 'already';
      const paid = regs.filter((x) => x.batch_id === r.batch_id && x.status === 'paid');
      const dup = paid.some((x) => x.customer_email === r.customer_email);
      const reason = dup ? 'duplicate_payment_same_batch' : paid.length >= seats ? 'seat_no_longer_available' : null;
      if (reason) { Object.assign(r, { status: 'refund_due', refund_reason: reason, ccavenue_tracking_id: f.tracking_id || null }); return 'refund_due'; }
      Object.assign(r, { status: 'paid', ccavenue_tracking_id: f.tracking_id, ccavenue_bank_ref: f.bank_ref_no, verified_server_side: Boolean(f.verified), status_message: f.status_message }); return 'paid';
    },
    async markRefundDue(o, reason, f) { const r = regs.find((x) => x.order_id === o); if (r.status === 'paid' || r.status === 'refund_due') return false; Object.assign(r, { status: 'refund_due', refund_reason: reason, status_message: f.status_message }); return true; },
    async findPaidSameBatch(email, b) { return regs.find((r) => r.batch_id === b && r.customer_email === email && r.status === 'paid') || null; },
    async findRecentAttempt(email, b, sec) { return regs.find((r) => r.batch_id === b && r.customer_email === email && r.status === 'pending' && r.created_ms > Date.now() - sec * 1000) || null; },
    async findToRecheck() { return regs.filter((r) => (r.status === 'pending' || r.status === 'expired') && (!r.last_checked_at || Date.now() - r.last_checked_at > 100000)).map((r) => { const c = customers.find((x) => x.id === r.customer_id); return { ...r, customer_name: c.name, customer_email: c.email, customer_phone: c.phone }; }); },
    async touchChecked(o) { const r = regs.find((x) => x.order_id === o); if (r) r.last_checked_at = Date.now(); },
    async findConfirmationsToRetry() { return regs.filter((r) => r.status === 'paid' && (r.confirm_attempts || 0) < 5 && (!['sent', 'skipped'].includes(r.confirm_email_status) || !['sent', 'skipped'].includes(r.confirm_wa_status))).map((r) => { const c = customers.find((x) => x.id === r.customer_id); return { ...r, customer_name: c.name, customer_email: c.email, customer_phone: c.phone }; }); },
    async recordConfirmationState(o, f) { const r = regs.find((x) => x.order_id === o); Object.assign(r, { confirm_email_status: f.email || r.confirm_email_status, confirm_wa_status: f.wa || r.confirm_wa_status, confirm_attempts: (r.confirm_attempts || 0) + 1, confirmation_channel: f.channel, confirmation_error: f.error || null }); },
    async setCustomerStage(id, s) { customers.find((c) => c.id === id).stage = s; },
    async setZenoti(o, f) { Object.assign(regs.find((x) => x.order_id === o), { zenoti_sync: f.sync }); },
    async expirePending() {}, async addEvent(o, s, p) { events.push({ o, s, p }); },
    async exportRows(t) { return t === 'customers' ? customers : t === 'registrations' ? regs : t === 'enquiries' ? enquiries : null; },
  };
};
