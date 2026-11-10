'use strict';
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const cc = require('./ccavenue');
const catalogue = require('./catalogue');
const { newOrderId: defaultNewOrderId } = require('./orderid');
const zenotiDefault = require('./zenoti');

const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
// ---- Input validation (v23). The browser checks the same rules for friendly messages; the server is the real gate.
// Email: normal addresses (letters, DIGITS, dots, + - _ etc). Digits are fine in an email, not in a name.
const EMAIL_RE = /^(?!\.)(?!.*\.\.)[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}(?<!\.)@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,24}$/;
const NAME_RE = /^[\p{L}][\p{L}\p{M} .'\u2019-]*$/u; // letters, spaces, . ' - only: no digits or symbols
const CITY_RE = /^[\p{L}][\p{L}\p{M} .,'\u2019()-]*$/u;
/** Indian mobile: 10 digits starting 6-9, optional +91 / 91 / 0 in front. Returns "+91XXXXXXXXXX" or null. */
function normalisePhone(raw) {
  let d = String(raw ?? '').replace(/[\s().-]/g, '');
  if (!/^\+?\d+$/.test(d)) return null;
  d = d.replace(/^\+/, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? '+91' + d : null;
}
const UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid'];
const CONSENT_TEXT = 'I agree to the Privacy Policy and to be contacted by Florian Hurel Academy about my enquiry and future courses.';

function readPerson(b) {
  const p = {
    name: clean(b.name, 120).replace(/\s+/g, ' '), email: clean(b.email, 190).toLowerCase(), phone: clean(b.phone, 30), city: clean(b.city, 80),
    landing_path: clean(b.landing_path, 255), referrer: clean(b.referrer, 255),
  };
  for (const k of UTM) p[k] = clean(b[k], 160);
  const err = {};
  if (p.name.length < 2 || p.name.length > 80 || !NAME_RE.test(p.name)) err.name = 'Please enter your name using letters only (no numbers).';
  if (p.email.length > 190 || !EMAIL_RE.test(p.email)) err.email = 'Please enter a valid email address.';
  const ph = normalisePhone(p.phone);
  if (!ph) err.phone = 'Please enter a 10-digit Indian mobile number.'; else p.phone = ph;
  if (p.city && (p.city.length > 60 || !CITY_RE.test(p.city))) err.city = 'Please enter a city name using letters only.';
  return { p, err };
}
const csvCell = (v) => {
  if (v === null || v === undefined) return '';
  let s = v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // spreadsheet formula injection guard
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/**
 * deps: { repo, cfg, zenoti?, fetchImpl?, catalogueData? }
 * cfg: { publicUrl, merchantId, accessCode, workingKey, mode, adminToken, holdMinutes, enableTestCourse, staticDir? }
 */
function createApp(deps) {
  const { repo, cfg } = deps;
  const zenoti = deps.zenoti || zenotiDefault;
  const log = deps.paylog || require('./paylog').createLogger(cfg.logFile);
  const newOrderId = deps.newOrderId || defaultNewOrderId;
  const cat = () => deps.catalogueData || catalogue.load();
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        'default-src': ["'self'"], 'img-src': ["'self'", 'data:'], 'style-src': ["'self'", "'unsafe-inline'"], 'font-src': ["'self'"],
        'script-src': ["'self'"], 'connect-src': ["'self'", 'https://formsubmit.co'],
        // Checkout posts the encrypted request to CCAvenue's hosted page.
        'form-action': ["'self'", 'https://secure.ccavenue.com', 'https://test.ccavenue.com'],
        'frame-ancestors': ["'none'"], 'base-uri': ["'self'"],
      },
    },
  }));
  app.use(express.json({ limit: '20kb' }));
  app.use(express.urlencoded({ extended: false, limit: '50kb' }));
  app.use(express.text({ type: ['text/*'], limit: '50kb' }));
  // Browser-facing POSTs (enquiry, checkout): JSON only, and in live mode only from our own site.
  // This stops another website from silently posting forms on a visitor's behalf (CSRF).
  const allowedOrigins = new Set([cfg.publicUrl, ...(cfg.allowedOrigins || [])].filter(Boolean).map((u) => u.replace(/\/$/, '')));
  const browserPost = (req, res, next) => {
    if (!req.is('application/json')) return res.status(415).json({ error: 'json_required' });
    const origin = req.get('origin');
    if (cfg.mode === 'live' && origin && !allowedOrigins.has(origin)) { log('blocked_origin', { origin, path: req.path }); return res.status(403).json({ error: 'forbidden' }); }
    next();
  };
  const limiter = (max) => rateLimit({ windowMs: 10 * 60 * 1000, max, standardHeaders: true, legacyHeaders: false });

  const sellableBatches = () => {
    const c = cat();
    return c.batches.filter((b) => {
      if (b.placeholder && cfg.mode === 'live') return false; // sample dates/seats are never sold for real money
      if (!catalogue.sellable({ ...b, enabled: b.test ? b.enabled || cfg.enableTestCourse : b.enabled })) return false;
      return true;
    }).map((b) => ({ ...b, course: catalogue.course(c, b.courseNumber) })).filter((b) => b.course);
  };

  app.get('/api/health', async (_req, res) => {
    try { await repo.ping(); res.json({ ok: true }); } catch { res.status(503).json({ ok: false }); }
  });

  app.get('/api/batches', async (_req, res) => {
    try {
      const c = cat();
      const out = [];
      for (const b of sellableBatches()) {
        const taken = await repo.seatsTaken(b.id);
        const pr = catalogue.pricing(b.course.priceInr, Boolean(b.test || b.course.test));
        out.push({ id: b.id, courseNumber: b.courseNumber, courseName: b.course.name, priceInr: pr.fee, gstInr: pr.gst, gstPercent: pr.gstPercent, totalInr: pr.total, dates: b.dates,
          seatsLeft: Math.max(0, b.seats - taken), capacity: b.seats, test: Boolean(b.test) });
      }
      res.json({ timing: c.timing, holdMinutes: cfg.holdMinutes, batches: out });
    } catch (e) { console.error('batches', e.message); res.status(500).json({ error: 'server_error' }); }
  });

  // Enquiries and leads. Saved even when the person never pays.
  app.post('/api/enquiries', limiter(30), browserPost, async (req, res) => {
    try {
      const b = req.body || {};
      if (b.website) return res.json({ ok: true }); // honeypot
      const { p, err } = readPerson(b);
      if (Object.keys(err).length) return res.status(400).json({ error: 'invalid', fields: err });
      if (b.consent !== true) return res.status(400).json({ error: 'consent_required' });
      const id = await repo.upsertCustomer({ ...p, stage: 'lead', consent: true, consentText: CONSENT_TEXT });
      const enq = { course: clean(b.course, 160), experience: clean(b.experience, 80), message: clean(b.message, 1000) };
      if (!enq.course) return res.status(400).json({ error: 'invalid', fields: { course: 'Please choose a course.' } });
      await repo.addEnquiry(id, { ...enq, ...Object.fromEntries(UTM.map((k) => [k, p[k]])), landing_path: p.landing_path, referrer: p.referrer });
      // Email the academy inbox (SMTP). The enquiry is already saved, so a mail problem never loses it.
      let emailed = false;
      try { if (deps.mailer && deps.mailer.enabled() && deps.mailer.sendEnquiry) { const r = await deps.mailer.sendEnquiry({ ...p, ...enq }); emailed = Boolean(r && r.ok); } }
      catch (e) { log('enquiry_email_failed', { error: e.message }); }
      res.json({ ok: true, emailed });
    } catch (e) { console.error('enquiry', e.message); res.status(500).json({ error: 'server_error' }); }
  });

  // Start a payment. The browser sends only batchId + person. Price comes from the server.
  app.post('/api/checkout', limiter(20), browserPost, async (req, res) => {
    try {
      const b = req.body || {};
      const { p, err } = readPerson(b);
      if (Object.keys(err).length) return res.status(400).json({ error: 'invalid', fields: err });
      if (b.consent !== true) return res.status(400).json({ error: 'consent_required' });
      if (!(cfg.merchantId && cfg.accessCode && cfg.workingKey)) return res.status(503).json({ error: 'payments_not_configured' });
      const batch = sellableBatches().find((x) => x.id === clean(b.batchId, 40));
      if (!batch) return res.status(404).json({ error: 'batch_unavailable' });
      // Already enrolled in this batch, or a payment for it was started moments ago (double click, two tabs).
      if (await repo.findPaidSameBatch(p.email, batch.id)) return res.status(409).json({ error: 'already_enrolled' });
      if ((cfg.attemptGuardSeconds ?? 90) > 0 && await repo.findRecentAttempt(p.email, batch.id, cfg.attemptGuardSeconds ?? 90)) return res.status(409).json({ error: 'attempt_in_progress' });
      const price = catalogue.pricing(batch.course.priceInr, Boolean(batch.test || batch.course.test)); // fee + 5% GST, computed here only: the browser never sends an amount
      const customerId = await repo.upsertCustomer({ ...p, stage: 'checkout', consent: true, consentText: CONSENT_TEXT });
      const holdExpires = new Date(Date.now() + cfg.holdMinutes * 60 * 1000);
      // Order id is unique by DB constraint; on the rare duplicate, draw a fresh one and retry.
      let orderId = null, ok = false, collided = false;
      for (let tries = 0; tries < 5 && !ok; tries++) {
        orderId = newOrderId();
        try {
          ok = await repo.createRegistrationIfSeat({
            order_id: orderId, customer_id: customerId, customer_name: p.name, customer_email: p.email, customer_phone: p.phone,
            course_number: batch.courseNumber, course_name: batch.course.name,
            batch_id: batch.id, batch_dates: batch.dates.join(','), amount_inr: price.total, fee_inr: price.fee, gst_inr: price.gst, is_test: Boolean(batch.test),
            hold_expires_at: holdExpires, gateway_env: cfg.mode, ...Object.fromEntries(UTM.map((k) => [k, p[k]])),
          }, batch.seats);
        } catch (e) {
          if (e && (e.code === 'ER_DUP_ENTRY' || e.errno === 1062)) { collided = true; continue; }
          throw e;
        }
      }
      if (!ok && collided) return res.status(503).json({ error: 'please_retry' });
      if (!ok) return res.status(409).json({ error: 'batch_full' });
      const { action, fields, params } = cc.buildPaymentForm(cfg, { orderId, amount: price.total, name: p.name, email: p.email, phone: p.phone });
      // The log and audit table never get the student's name, email or phone.
      const sent = { order_id: orderId, gateway_url: action, ccavenue_mode: cfg.mode, encryption: cc.encryptionMode(), merchant_id: params.merchant_id, amount: params.amount, currency: params.currency, redirect_url: params.redirect_url, cancel_url: params.cancel_url };
      await repo.addEvent(orderId, 'request', sent);
      log('request', sent);
      res.json({ orderId, action, fields });
    } catch (e) { console.error('checkout', e.message); res.status(500).json({ error: 'server_error' }); }
  });

  // CCAvenue posts the encrypted result here (both success and cancel). Never trust the redirect alone.
  app.post('/api/ccavenue/response', async (req, res) => {
    const back = (orderId) => res.redirect(303, `${cfg.publicUrl}/payment/result?order=${encodeURIComponent(orderId || '')}`);
    try {
      const enc = String(req.body.encResp || '').trim();
      if (!enc || !/^[0-9a-fA-F]+$/.test(enc)) { log('response', { ok: false, reason: 'missing_or_invalid_encResp' }); return back(''); }
      let data;
      try { data = cc.parseQuery(cc.decrypt(enc, cfg.workingKey)); }
      catch (e) { log('response', { ok: false, reason: 'decrypt_failed', error: e.message }); return back(''); }
      const orderId = clean(data.order_id, 40);
      log('response', { ok: true, order_id: orderId, payload: pickSafe(data) });
      const reg = await repo.getRegistration(orderId);
      if (!reg) { log('response', { ok: false, order_id: orderId, reason: 'unknown_order' }); return back(''); }
      await repo.addEvent(orderId, 'redirect', pickSafe(data));
      await settle(reg, data);
      back(orderId);
    } catch (e) { console.error('ccavenue response', e.message); log('response', { ok: false, reason: 'handler_error', error: e.message }); back(''); }
  });

  /** Full server-side verification of one order against CCAvenue's status API. */
  async function verifyWithGateway(reg) {
    const r = await cc.orderStatus(cfg, reg.order_id, deps.fetchImpl || fetch).catch((e) => ({ ok: false, error: e.message }));
    try { await repo.touchChecked(reg.order_id); } catch { /* bookkeeping only */ }
    await repo.addEvent(reg.order_id, 'status_api', r.ok ? pickSafe(r.data) : { error: r.error, error_code: r.errorCode, detail: r.detail });
    log('status_api', { order_id: reg.order_id, ...(r.ok ? { ok: true, data: pickSafe(r.data) } : { ok: false, error: r.error, error_code: r.errorCode, detail: r.detail }) });
    if (!r.ok) return { state: 'unknown', error: r.error, errorCode: r.errorCode, detail: r.detail };
    const d = r.data || {};
    const status = String(d.order_status || '');
    if (['Successful', 'Shipped', 'Success'].includes(status)) {
      const checks = gatewayChecks(d, reg);
      // Wrong amount with the right order = real money, wrong price: owner reviews. Wrong order id or currency in the reply = we cannot trust it: keep waiting.
      return { state: checks.ok ? 'confirmed' : (checks.idOk && checks.currOk ? 'mismatch' : 'waiting'), data: d, checks };
    }
    if (['Aborted', 'Cancelled'].includes(status)) return { state: 'cancelled', data: d };
    if (['Unsuccessful', 'Failure', 'Failed', 'Auto-Cancelled', 'Invalid', 'Fraud', 'Chargeback'].includes(status)) return { state: 'failed', data: d };
    return { state: 'waiting', data: d }; // Awaited / Initiated / Pending: CCAvenue not done yet
  }
  /** Official Order Status doc: trust a payment only when status, amount, order id and currency match our record. */
  function gatewayChecks(d, reg) {
    const amountOk = Math.abs(parseFloat(d.order_amt ?? d.order_amount) - Number(reg.amount_inr)) < 0.005;
    const idOk = d.order_no === undefined || d.order_no === '' || String(d.order_no) === reg.order_id;
    const curr = d.order_currncy ?? d.order_currency ?? d.order_curr; // CCAvenue's own spellings vary
    const currOk = !curr || curr === 'INR';
    return { ok: amountOk && idOk && currOk, amountOk, idOk, currOk };
  }

  const seatsFor = (reg) => { const b = cat().batches.find((x) => x.id === reg.batch_id); return b && Number.isInteger(b.seats) ? b.seats : Number.MAX_SAFE_INTEGER; };

  /**
   * The ONE place an order becomes paid. Atomic seat check: if the seat is gone (late payment after the hold
   * expired and the seat was resold) or the same person already paid for this batch, the order becomes
   * 'refund_due' instead, and the owner is alerted. Returns 'paid' | 'refund_due' | 'already'.
   */
  async function confirmPaid(reg, d, how) {
    const fields = {
      tracking_id: d.reference_no || d.tracking_id || null, bank_ref_no: d.order_bank_ref_no || d.bank_ref_no || null,
      payment_mode: d.order_payment_mode || d.payment_mode || null, order_status: 'Success', status_message: how, verified: true,
    };
    const out = await repo.markPaidIfSeat(reg.order_id, fields, seatsFor(reg));
    if (out === 'paid') { log('paid', { order_id: reg.order_id, how }); await afterPaid(reg); }
    else if (out === 'refund_due') { const fresh = await repo.getRegistration(reg.order_id); log('refund_due', { order_id: reg.order_id, reason: fresh && fresh.refund_reason }); await afterRefundDue(fresh || reg); }
    return out;
  }

  /** Act on what CCAvenue said (status API or webhook nudge). Waiting/unknown change nothing. */
  async function applyVerdict(reg, v, how, cb = {}) {
    if (v.state === 'confirmed') return confirmPaid(reg, { ...cb, ...v.data }, how);
    if (v.state === 'mismatch') {
      const first = await repo.markRefundDue(reg.order_id, 'amount_mismatch', { ...v.data, status_message: 'verification_mismatch' });
      if (first) await afterRefundDue(await repo.getRegistration(reg.order_id));
      return first ? 'refund_due' : 'already';
    }
    if (v.state === 'failed' || v.state === 'cancelled') {
      await repo.markUnpaid(reg.order_id, v.state, { order_status: v.data.order_status, status_message: 'ccavenue_reports_' + String(v.data.order_status || v.state).toLowerCase(), failure_message: v.data.error_reason || '' });
      log('gateway_verdict', { order_id: reg.order_id, result: v.state, gateway_status: v.data.order_status || '' });
      return v.state;
    }
    return 'waiting';
  }

  /**
   * Background reconciler (runs every couple of minutes from server.js). Re-checks (1) orders whose callback
   * claimed success but CCAvenue could not confirm yet, and (2) pending/expired orders with no clear answer
   * (customer closed the tab, slow bank), for up to 3 days. Each pass settles whatever CCAvenue can answer now.
   */
  async function reconcileAwaiting() {
    const seen = new Set();
    const regs = [];
    for (const r of [...(await repo.findAwaitingVerification(25)), ...(await repo.findToRecheck(25))]) { if (!seen.has(r.order_id)) { seen.add(r.order_id); regs.push(r); } }
    for (const reg of regs) {
      try { await applyVerdict(reg, await verifyWithGateway(reg), 'confirmed_by_reconciler'); }
      catch (e) { console.error('reconciler', reg.order_id, e.message); }
    }
    return regs.length;
  }
  app.reconcileAwaiting = reconcileAwaiting;

  /** Decide the outcome of a browser callback. A success claim is only accepted after amount match and a server-side status check. */
  async function settle(reg, data) {
    const claimed = String(data.order_status || '');
    log('settle', { order_id: reg.order_id, claimed_status: claimed, failure_message: data.failure_message || '', status_message: data.status_message || '' });
    if (claimed === 'Success') {
      const amountOk = Math.abs(parseFloat(data.amount) - Number(reg.amount_inr)) < 0.005 && (!data.currency || data.currency === 'INR');
      if (!amountOk) {
        // Money moved but not the amount we asked for: never confirm, never silently fail. Owner reviews / refunds.
        const first = await repo.markRefundDue(reg.order_id, 'amount_mismatch', { ...data, status_message: 'amount_mismatch' });
        if (first) await afterRefundDue(await repo.getRegistration(reg.order_id));
        return;
      }
      if (cfg.verifyServerSide === false) { await confirmPaid(reg, data, 'callback_unverified'); return; }
      const v = await verifyWithGateway(reg);
      if (v.state !== 'confirmed' && v.state !== 'mismatch') {
        // Callback says Success but CCAvenue is not (yet) saying so: do not confirm and do not fail on a conflict. Keep the seat reserved and leave pending: the background reconciler re-checks every couple of minutes.
        await repo.markUnpaid(reg.order_id, 'pending', { ...data, order_status: claimed, status_message: 'awaiting_server_verification' });
        await repo.extendHold(reg.order_id, cfg.verifyHoldMinutes || 45);
        return;
      }
      await applyVerdict(reg, v, 'confirmed_by_callback', data);
    } else if (claimed === 'Aborted') {
      await repo.markUnpaid(reg.order_id, 'cancelled', data);
    } else {
      await repo.markUnpaid(reg.order_id, 'failed', data);
    }
  }

  const detailsFor = (reg) => {
    const batchDates = String(reg.batch_dates || '').split(',').filter(Boolean);
    return {
      name: reg.customer_name, courseName: reg.course_name, batchDates,
      batchDatesText: batchDates.length ? batchDates.join(', ') : (cfg.batchDatesFallback || 'To be announced'),
      amountInr: Number(reg.amount_inr), orderId: reg.order_id, timing: cat().timing,
      termsUrl: `${cfg.publicUrl}/terms`, isTest: Boolean(reg.is_test), to: reg.customer_email, phone: reg.customer_phone,
    };
  };
  const alertOwner = async (subject, text) => {
    try { if (deps.mailer && deps.mailer.enabled() && deps.mailer.sendAlert) await deps.mailer.sendAlert(subject, text); else log('alert_not_sent', { subject }); }
    catch (e) { log('alert_failed', { subject, error: e.message }); }
  };

  /**
   * Send the enrolment confirmation on each channel that has not succeeded yet. Called right after payment
   * and again by the retry pass, so a temporary SMTP/Interakt problem is repaired without the student
   * paying or the owner doing anything. A permanent problem (e.g. non-Indian mobile for WhatsApp) is not retried.
   */
  async function sendConfirmations(reg) {
    const d = detailsFor(reg);
    const st = { email: reg.confirm_email_status || null, wa: reg.confirm_wa_status || null };
    const errors = [], done = [];
    const out = { email: null, wa: null };
    const mailOn = Boolean(deps.mailer && deps.mailer.enabled()), waOn = Boolean(deps.whatsapp && deps.whatsapp.enabled());
    if (st.email !== 'sent' && st.email !== 'skipped') {
      if (!mailOn) out.email = 'skipped';
      else { const r = await deps.mailer.sendEnrolmentConfirmation(d).then(() => ({ ok: true })).catch((e) => ({ ok: false, error: e.message })); if (r.ok) { out.email = 'sent'; done.push('email'); } else { out.email = 'failed'; errors.push(`email: ${r.error}`); } }
    }
    if (st.wa !== 'sent' && st.wa !== 'skipped') {
      if (!waOn) out.wa = 'skipped';
      else { const r = await deps.whatsapp.sendEnrolmentConfirmation(d).catch((e) => ({ ok: false, error: e.message })); if (r.ok) { out.wa = 'sent'; done.push('whatsapp'); } else if (r.permanent) { out.wa = 'skipped'; errors.push(`whatsapp: ${r.error}`); } else { out.wa = 'failed'; errors.push(`whatsapp: ${r.error}`); } }
    }
    if (!out.email && !out.wa) return;
    const attempts = Number(reg.confirm_attempts || 0) + 1;
    await repo.recordConfirmationState(reg.order_id, { email: out.email, wa: out.wa, channel: done.join('+') || reg.confirmation_channel || null, sentAt: done.length ? new Date() : null, error: errors.join('; ') || null });
    await repo.addEvent(reg.order_id, 'confirmation', { sent: done, errors });
    log('confirmation', { order_id: reg.order_id, attempt: attempts, sent: done, errors });
    if (attempts >= 5 && (out.email === 'failed' || out.wa === 'failed')) await alertOwner(`Confirmation could not be sent for ${reg.order_id}`, `The student paid and is enrolled, but the confirmation could not be delivered after 5 tries.\nOrder: ${reg.order_id}\nStudent: ${reg.customer_name} ${reg.customer_email} ${reg.customer_phone}\nProblems: ${errors.join('; ')}\nPlease contact the student directly.`);
  }
  async function retryConfirmations() {
    const regs = await repo.findConfirmationsToRetry(25);
    for (const reg of regs) { try { await sendConfirmations(reg); } catch (e) { console.error('confirm retry', reg.order_id, e.message); } }
    return regs.length;
  }
  app.retryConfirmations = retryConfirmations;

  // Zenoti is optional and comes later. A failure never undoes the payment; it is flagged for retry.
  async function afterPaid(reg) {
    try { await repo.setCustomerStage(reg.customer_id, 'customer'); } catch (e) { console.error(e.message); }
    try { await sendConfirmations(reg); } catch (e) { console.error('confirmation failed for', reg.order_id, e.message); log('confirmation', { order_id: reg.order_id, errors: [e.message] }); }
    if (reg.is_test || !zenoti.enabled()) return;
    try {
      const batch = cat().batches.find((x) => x.id === reg.batch_id);
      const r = await zenoti.registerAndRecordPayment({ name: reg.customer_name, email: reg.customer_email, phone: reg.customer_phone }, reg, batch);
      await repo.setZenoti(reg.order_id, { registrationId: r.registrationId, invoiceId: r.invoiceId, sync: 'synced' });
    } catch (e) {
      console.error('zenoti sync failed for', reg.order_id, e.message);
      await repo.setZenoti(reg.order_id, { sync: 'failed', error: e.message });
    }
  }

  /** Money received but no seat for this person (seat resold, duplicate payment, or odd amount). Tell the student and the owner. */
  async function afterRefundDue(reg) {
    const why = { seat_no_longer_available: 'the seat was no longer available when the payment was confirmed', duplicate_payment_same_batch: 'this person had already paid for this batch (duplicate payment)', amount_mismatch: 'the amount received did not match the course price' }[reg.refund_reason] || 'it could not be matched to a seat';
    try { if (deps.mailer && deps.mailer.enabled() && deps.mailer.sendRefundNotice) await deps.mailer.sendRefundNotice(detailsFor(reg), reg.refund_reason); } catch (e) { log('refund_notice_failed', { order_id: reg.order_id, error: e.message }); }
    await alertOwner(`REFUND NEEDED: ${reg.order_id}`, `Payment received but the student is NOT enrolled: ${why}.\nOrder: ${reg.order_id}\nCCAvenue reference: ${reg.ccavenue_tracking_id || '-'}\nStudent: ${reg.customer_name} ${reg.customer_email} ${reg.customer_phone}\nCourse: ${reg.course_name}\nAmount: Rs ${reg.amount_inr}\nRefund this order from the CCAvenue dashboard and contact the student.`);
  }

  // Result page polls this. Order ids are random, and only status and course info come back.
  app.get('/api/orders/:orderId', limiter(90), async (req, res) => {
    try {
      const reg = await repo.getRegistration(clean(req.params.orderId, 40));
      if (!reg) return res.status(404).json({ error: 'not_found' });
      // An 'expired' order younger than an hour is still being re-checked with CCAvenue: show it as confirming.
      let status = reg.status;
      if (status === 'expired' && Date.now() - new Date(reg.created_at).getTime() < 60 * 60 * 1000) status = 'pending';
      res.json({ orderId: reg.order_id, status, courseName: reg.course_name, dates: String(reg.batch_dates).split(',').filter(Boolean), amountInr: Number(reg.amount_inr), feeInr: reg.fee_inr == null ? null : Number(reg.fee_inr), gstInr: reg.gst_inr == null ? null : Number(reg.gst_inr), isTest: Boolean(reg.is_test) });
    } catch (e) { res.status(500).json({ error: 'server_error' }); }
  });

  // Admin endpoints: bearer token, rate limited, constant-time compare.
  const adminLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 40, standardHeaders: true, legacyHeaders: false });
  const adminAuth = (req, res, next) => {
    const tok = String(req.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const a = Buffer.from(tok), b = Buffer.from(cfg.adminToken || '');
    if (!cfg.adminToken || a.length !== b.length || !crypto.timingSafeEqual(a, b)) { log('admin_denied', { path: req.path, ip: req.ip }); return res.status(401).json({ error: 'unauthorized' }); }
    next();
  };

  // Owner export for marketing and reconciliation.
  app.get('/api/admin/export/:type.csv', adminLimiter, adminAuth, async (req, res) => {
    const rows = await repo.exportRows(req.params.type);
    if (!rows) return res.status(404).json({ error: 'unknown_export' });
    const cols = rows.length ? Object.keys(rows[0]) : [];
    res.type('text/csv').send([cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\n'));
  });

  // Ask CCAvenue about one order on demand. Same checks and same outcome rules as the automatic flow
  // (status, amount, order id, currency, seat still free). "No record found" = CCAvenue never accepted the order.
  app.get('/api/admin/order-check/:orderId', adminLimiter, adminAuth, async (req, res) => {
    const orderId = clean(req.params.orderId, 40);
    const reg = await repo.getRegistration(orderId);
    let out;
    if (!reg) {
      const r = await cc.orderStatus(cfg, orderId, deps.fetchImpl || fetch).catch((e) => ({ ok: false, error: e.message }));
      log('status_api_manual', { order_id: orderId, ok: r.ok, data: r.ok ? pickSafe(r.data) : undefined, error: r.error });
      await repo.addEvent(orderId, 'status_api_manual', r.ok ? pickSafe(r.data) : { error: r.error, error_code: r.errorCode, detail: r.detail });
      return res.json(r.ok ? { ok: true, data: r.data } : { ok: false, error: r.error, errorCode: r.errorCode, detail: r.detail });
    }
    const v = await verifyWithGateway(reg);
    log('status_api_manual', { order_id: orderId, state: v.state });
    await repo.addEvent(orderId, 'status_api_manual', { state: v.state, ...(v.data ? pickSafe(v.data) : { error: v.error, error_code: v.errorCode }) });
    out = v.state === 'unknown' ? { ok: false, error: v.error, errorCode: v.errorCode, detail: v.detail } : { ok: true, data: v.data, state: v.state };
    if (reg.status !== 'paid' && reg.status !== 'refund_due' && v.state !== 'unknown') {
      if (v.state === 'mismatch') { out.reconciled = false; out.mismatch = v.checks; }
      const res2 = await applyVerdict(reg, v, 'reconciled_via_order_check');
      if (v.state === 'confirmed') { out.reconciled = res2 === 'paid'; if (res2 === 'refund_due') out.refund_due = true; }
    }
    res.json(out);
  });

  // CCAvenue "Dynamic Event Notifications" (optional, for go-live). The payload is only a NUDGE: we pull the
  // order number out of it and ask CCAvenue's status API ourselves. Nothing in the payload is trusted, so a
  // forged call can at worst trigger one extra status check. Enabled only when CCAVENUE_EVENT_SECRET is set;
  // register https://YOUR-DOMAIN/api/ccavenue/event/<that secret> in the CCAvenue dashboard.
  app.post('/api/ccavenue/event/:secret', rateLimit({ windowMs: 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false }), async (req, res) => {
    const a = Buffer.from(String(req.params.secret || '')), b = Buffer.from(cfg.eventSecret || '');
    if (!cfg.eventSecret || a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.status(404).json({ error: 'not_found' });
    res.json({ ok: true }); // answer fast; CCAvenue only needs a 200
    try {
      const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
      const m = raw.match(/FHACADEMY\d{4}[A-HJ-NP-Z2-9]{5}/);
      if (!m) return log('event_nudge', { matched: false });
      const reg = await repo.getRegistration(m[0]);
      log('event_nudge', { matched: Boolean(reg), order_id: m[0] });
      if (reg && reg.status !== 'paid' && reg.status !== 'refund_due') await applyVerdict(reg, await verifyWithGateway(reg), 'confirmed_by_event');
    } catch (e) { log('event_nudge', { error: e.message }); }
  });

  app.use('/api', (_req, res) => res.status(404).json({ error: 'not_found' }));
  // Never show stack traces or internals to the browser.
  app.use((err, _req, res, _next) => { console.error('unhandled', err && err.message); log('unhandled_error', { error: err && err.message }); if (res.headersSent) return; res.status(err && err.status === 413 ? 413 : 500).json({ error: 'server_error' }); });

  // Serve the built React site from the same server when a static dir is given.
  if (cfg.staticDir && fs.existsSync(cfg.staticDir)) {
    const seoPages = require('./seo-pages');
    const indexHtml = fs.readFileSync(path.join(cfg.staticDir, 'index.html'), 'utf8');
    // Static files only; a missing file falls through instead of receiving the app HTML.
    app.use(express.static(cfg.staticDir, { index: false, maxAge: '1h', fallthrough: true }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      // A path that names a file (for example /assets/index.js or /og-image.jpg) but does
      // not exist is a real 404 - it must never receive the app's HTML shell (a soft-404
      // confuses crawlers and hides broken asset links).
      if (path.extname(req.path)) return res.status(404).type('text/plain').send('Not found: ' + req.path);
      // A known public page gets its own title, description, canonical, og tags and real
      // text in the raw HTML (seo-pages.js). Anything else is a real 404.
      const page = seoPages.forPath(req.path);
      res.status(page ? 200 : 404).type('html').send(seoPages.render(indexHtml, page, cfg.publicUrl));
    });
  }
  return app;
}

/** Keep only fields useful for reconciliation. CCAvenue does not send card numbers, but we still allow-list. */
function pickSafe(d) {
  const keep = ['order_id', 'order_no', 'tracking_id', 'reference_no', 'bank_ref_no', 'order_status', 'failure_message', 'payment_mode', 'card_name', 'status_code', 'status_message', 'currency', 'order_currncy', 'amount', 'order_amt', 'order_status_date_time', 'response_code'];
  const o = {};
  for (const k of keep) if (d && d[k] !== undefined) o[k] = d[k];
  return o;
}
module.exports = { createApp, CONSENT_TEXT };