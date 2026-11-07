'use strict';
const assert = require('assert');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const cc = require('../src/ccavenue');
const { createApp } = require('../src/app');
const { createLogger } = require('../src/paylog');
const memRepo = require('./memrepo');
const logFile = path.join(os.tmpdir(), `ccav-test-${process.pid}.log`);
fs.rmSync(logFile, { force: true });

const cfg = { publicUrl: 'http://site.test', merchantId: '123', accessCode: 'AVXX', workingKey: '0123456789abcdef0123456789abcdef', mode: 'test', adminToken: 'secret-admin', holdMinutes: 20, enableTestCourse: true, attemptGuardSeconds: 0 };
let npN = 0; const np = () => ({ ...person0, email: `s${++npN}@example.com` }); let person0;
const catalogueData = {
  timing: { start: '10:00', end: '17:00', timezone: 'Asia/Kolkata' },
  courses: [{ number: 99, name: 'Payment test (Rs 1)', priceInr: 1, test: true }, { number: 2, name: 'Express Colour', priceInr: 25000 }],
  batches: [
    { id: 'TEST', courseNumber: 99, dates: [], seats: 5, enabled: false, test: true },
    { id: 'B1', courseNumber: 2, dates: ['2026-10-29', '2026-10-30', '2026-10-31'], seats: null, enabled: false },
  ],
};
let statusReply = { status: '0', order_status: 'Successful', order_amt: '1.00' };
const statusCalls = [];
const fetchImpl = async (url, opts) => {
  statusCalls.push({ url, body: String((opts && opts.body) || '') });
  if (statusReply.rawOuter) return { text: async () => statusReply.rawOuter };
  return { text: async () => `status=${statusReply.status}&enc_response=${cc.encrypt(JSON.stringify(statusReply), cfg.workingKey)}` };
};

async function main() {
  // crypto round trip + known scheme
  const e = cc.encrypt('a=1&b=two words', cfg.workingKey);
  assert.strictEqual(cc.decrypt(e, cfg.workingKey), 'a=1&b=two words');

  const repo = memRepo();
  const app = createApp({ repo, cfg, catalogueData, fetchImpl, paylog: createLogger(logFile) });
  const srv = http.createServer(app).listen(0); const base = `http://127.0.0.1:${srv.address().port}`;
  const j = (p, o) => fetch(base + p, { redirect: 'manual', ...o }).then(async (r) => ({ r, body: await r.text().then((t) => { try { return JSON.parse(t); } catch { return t; } }) }));
  const post = (p, b) => j(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  const person = { name: 'Test Student', email: 'T@Example.com', phone: '+91 99999 11111', consent: true, utm_source: 'google', batchId: 'TEST' }; person0 = person;

  // batches: only the enabled test batch is listed; B1 has no seats so it is closed
  let r = await j('/api/batches'); assert.deepStrictEqual(r.body.batches.map((b) => b.id), ['TEST']); assert.strictEqual(r.body.batches[0].seatsLeft, 5);

  // enquiry needs consent, stores lead with utm
  r = await post('/api/enquiries', { ...person, course: 'Express Colour', consent: false }); assert.strictEqual(r.r.status, 400);
  r = await post('/api/enquiries', { ...person, course: 'Express Colour' }); assert.strictEqual(r.r.status, 200);
  assert.strictEqual(repo.customers[0].stage, 'lead'); assert.strictEqual(repo.customers[0].utm_source, 'google'); assert.strictEqual(repo.customers[0].email, 't@example.com');

  // checkout: price server side, ignores client amount, closed batch refused
  r = await post('/api/checkout', { ...person, batchId: 'B1' }); assert.strictEqual(r.r.status, 404);
  r = await post('/api/checkout', { ...person, amount: 99999 }); assert.strictEqual(r.r.status, 200);
  const order = r.body.orderId; assert.ok(/^FHACADEMY\d{4}[A-Z2-9]{5}$/.test(order), 'order id format: ' + order);
  assert.strictEqual(repo.regs[0].attempt_no, 1); assert.strictEqual(repo.regs[0].customer_name, 'Test Student'); assert.strictEqual(repo.regs[0].gateway_env, 'test');
  assert.strictEqual(repo.regs[0].amount_inr, 1);
  const sent = cc.parseQuery(cc.decrypt(r.body.fields.encRequest, cfg.workingKey));
  assert.strictEqual(sent.amount, '1.00'); assert.strictEqual(sent.order_id, order); assert.strictEqual(sent.redirect_url, 'http://site.test/api/ccavenue/response');
  assert.strictEqual(r.body.fields.access_code, 'AVXX'); assert.ok(r.body.action.startsWith('https://test.ccavenue.com'));
  assert.strictEqual(repo.customers[0].stage, 'checkout');
  // v15: what was sent is recorded, without secrets
  assert.ok(repo.events.some((ev) => ev.s === 'request' && ev.p.order_id === order));
  assert.ok(!JSON.stringify(repo.events).includes(cfg.workingKey));
  assert.ok(!JSON.stringify(repo.events).includes(cfg.accessCode));

  const respond = (fields) => j('/api/ccavenue/response', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'encResp=' + cc.encrypt(cc.toQuery(fields), cfg.workingKey) });

  // forged amount: success claimed for wrong amount is rejected
  r = await respond({ order_id: order, order_status: 'Success', amount: '0.10', tracking_id: 'T1', currency: 'INR' });
  assert.strictEqual(repo.regs[0].status, 'refund_due'); assert.strictEqual(repo.regs[0].refund_reason, 'amount_mismatch'); // money moved, amount wrong: owner reviews, never confirmed

  // new order: success claim but server-side check disagrees -> not confirmed
  r = await post('/api/checkout', person); const o2 = r.body.orderId;
  statusReply = { status: '0', order_status: 'Unsuccessful', order_amt: '1.00' };
  await respond({ order_id: o2, order_status: 'Success', amount: '1.00', tracking_id: 'T2', currency: 'INR' });
  assert.strictEqual(repo.regs[1].status, 'pending');

  // real success, verified
  statusReply = { status: '0', order_status: 'Successful', order_amt: '1.00' };
  r = await respond({ order_id: o2, order_status: 'Success', amount: '1.00', tracking_id: 'T3', bank_ref_no: 'BANK9', currency: 'INR' });
  assert.strictEqual(r.r.status, 303); assert.strictEqual(r.r.headers.get('location'), `http://site.test/payment/result?order=${o2}`);
  assert.strictEqual(repo.regs[1].status, 'paid'); assert.strictEqual(repo.regs[1].ccavenue_bank_ref, 'BANK9'); assert.strictEqual(repo.regs[1].verified_server_side, true);
  assert.strictEqual(repo.customers[0].stage, 'customer');
  // a later failure callback can not downgrade a paid order
  await respond({ order_id: o2, order_status: 'Failure', amount: '1.00' });
  assert.strictEqual(repo.regs[1].status, 'paid');

  // status API request shape (official Order Status doc): command/access_code/request_type plain, order_no inside the encrypted enc_request
  const lastCall = statusCalls[statusCalls.length - 1];
  const sentParams = cc.parseQuery(lastCall.body);
  assert.strictEqual(sentParams.command, 'orderStatusTracker');
  assert.strictEqual(sentParams.request_type, 'JSON');
  assert.strictEqual(sentParams.response_type, 'JSON');
  assert.strictEqual(sentParams.access_code, 'AVXX');
  assert.deepStrictEqual(JSON.parse(cc.decrypt(sentParams.enc_request, cfg.workingKey)), { order_no: o2 });
  assert.ok(lastCall.url.startsWith('https://apitest.ccavenue.com/'));

  // v20: status API URL override sends the same signed request to the given endpoint
  {
    const calls = [];
    const repo2 = memRepo();
    const app2 = createApp({ repo: repo2, cfg: { ...cfg, statusApiUrl: 'https://api.ccavenue.com/apis/servlet/DoWebTrans' }, catalogueData,
      fetchImpl: async (url, opts) => { calls.push({ url, body: String(opts.body) }); return { text: async () => `status=0&enc_response=${cc.encrypt(JSON.stringify({ order_status: 'Successful', order_amt: '1.00' }), cfg.workingKey)}` }; },
      paylog: () => {} });
    const srv2 = http.createServer(app2).listen(0); const base2 = `http://127.0.0.1:${srv2.address().port}`;
    const r2 = await fetch(base2 + '/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(person) }).then((x) => x.json());
    await fetch(base2 + '/api/ccavenue/response', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'encResp=' + cc.encrypt(cc.toQuery({ order_id: r2.orderId, order_status: 'Success', amount: '1.00', currency: 'INR' }), cfg.workingKey), redirect: 'manual' });
    assert.strictEqual(repo2.regs[0].status, 'paid');
    assert.strictEqual(calls[0].url, 'https://api.ccavenue.com/apis/servlet/DoWebTrans');
    srv2.close();
  }

  // cancel
  r = await post('/api/checkout', np()); const o3 = r.body.orderId;
  await respond({ order_id: o3, order_status: 'Aborted', amount: '1.00' }); assert.strictEqual(repo.regs.find((x) => x.order_id === o3).status, 'cancelled');

  // status API reply names a different order -> not confirmed; correct order_no + CCAvenue's order_currncy spelling -> confirmed
  r = await post('/api/checkout', np()); const o4 = r.body.orderId;
  statusReply = { status: '0', order_status: 'Successful', order_amt: '1.00', order_no: 'FHDIFFERENT1' };
  await respond({ order_id: o4, order_status: 'Success', amount: '1.00', currency: 'INR' });
  assert.strictEqual(repo.regs.find((x) => x.order_id === o4).status, 'pending');
  statusReply = { status: '0', order_status: 'Successful', order_amt: '1.00', order_no: o4, order_currncy: 'INR' };
  await respond({ order_id: o4, order_status: 'Success', amount: '1.00', currency: 'INR' });
  assert.strictEqual(repo.regs.find((x) => x.order_id === o4).status, 'paid');

  // currency mismatch in the status reply -> not confirmed; outer API failure (status=1, plain error per doc) -> not confirmed
  r = await post('/api/checkout', np()); const o5 = r.body.orderId;
  statusReply = { status: '0', order_status: 'Successful', order_amt: '1.00', order_no: o5, order_currncy: 'USD' };
  await respond({ order_id: o5, order_status: 'Success', amount: '1.00', currency: 'INR' });
  assert.strictEqual(repo.regs.find((x) => x.order_id === o5).status, 'pending');
  statusReply = { rawOuter: 'status=1&error_code=51313&error_desc=' + encodeURIComponent('No record found') + '&enc_response=' + encodeURIComponent('No record found') };
  await respond({ order_id: o5, order_status: 'Success', amount: '1.00', currency: 'INR' });
  assert.strictEqual(repo.regs.find((x) => x.order_id === o5).status, 'pending');
  statusReply = { status: '0', order_status: 'Successful', order_amt: '1.00' };

  // seats: capacity 5, three seats taken (o2 paid, o4 paid, o5 held). two more holds fill it, then full.
  r = await post('/api/checkout', np()); assert.strictEqual(r.r.status, 200);
  r = await post('/api/checkout', np()); assert.strictEqual(r.r.status, 200);
  r = await post('/api/checkout', np()); assert.strictEqual(r.r.status, 409);

  // garbage and tampered responses
  r = await j('/api/ccavenue/response', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'encResp=zz' }); assert.strictEqual(r.r.status, 303);
  r = await j('/api/ccavenue/response', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'encResp=' + cc.encrypt('order_id=' + o2 + '&order_status=Success', 'wrongkeywrongkeywrongkeywrongkey12') });
  assert.strictEqual(r.r.status, 303);

  // order status endpoint and admin export
  r = await j('/api/orders/' + o2); assert.strictEqual(r.body.status, 'paid'); assert.strictEqual(r.body.isTest, true); assert.ok(!('customer_email' in r.body));
  r = await j('/api/admin/export/registrations.csv'); assert.strictEqual(r.r.status, 401);
  r = await j('/api/admin/export/registrations.csv', { headers: { Authorization: 'Bearer secret-admin' } }); assert.strictEqual(r.r.status, 200); assert.ok(String(r.body).includes(o2));

  // v15: manual order check endpoint (auth required, returns CCAvenue's answer, is logged)
  r = await j('/api/admin/order-check/' + o2); assert.strictEqual(r.r.status, 401);
  r = await j('/api/admin/order-check/' + o2, { headers: { Authorization: 'Bearer secret-admin' } });
  assert.strictEqual(r.r.status, 200); assert.strictEqual(r.body.ok, true); assert.strictEqual(r.body.data.order_status, 'Successful');
  assert.ok(repo.events.some((ev) => ev.s === 'status_api_manual' && ev.o === o2));

  // v16: paid order gets an enrolment confirmation through the configured channels
  {
    const sent = [];
    const repo2 = memRepo();
    const app2 = createApp({ repo: repo2, cfg, catalogueData, fetchImpl, paylog: () => {},
      mailer: { enabled: () => true, sendEnrolmentConfirmation: async (d) => { sent.push({ ch: 'email', ...d }); } },
      whatsapp: { enabled: () => true, sendEnrolmentConfirmation: async (d) => { sent.push({ ch: 'whatsapp', ...d }); return { ok: true, id: 'w1' }; } } });
    const srv2 = http.createServer(app2).listen(0); const base2 = `http://127.0.0.1:${srv2.address().port}`;
    const post2 = (p, b) => fetch(base2 + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then((x) => x.json());
    const r2 = await post2('/api/checkout', person);
    const enc = cc.encrypt(cc.toQuery({ order_id: r2.orderId, order_status: 'Success', amount: '1.00', currency: 'INR', tracking_id: 'TC1' }), cfg.workingKey);
    await fetch(base2 + '/api/ccavenue/response', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'encResp=' + enc, redirect: 'manual' });
    assert.strictEqual(sent.length, 2);
    assert.strictEqual(sent[0].ch, 'email'); assert.strictEqual(sent[0].courseName, 'Payment test (Rs 1)'); assert.strictEqual(sent[0].orderId, r2.orderId);
    assert.strictEqual(sent[1].ch, 'whatsapp'); assert.strictEqual(sent[1].phone, '+919999911111');
    const reg = repo2.regs[0];
    assert.strictEqual(reg.status, 'paid'); assert.strictEqual(reg.confirmation_channel, 'email+whatsapp');
    assert.ok(repo2.events.some((ev) => ev.s === 'confirmation'));
    // failed WhatsApp still keeps email and records the error
    sent.length = 0;
    const app3 = createApp({ repo: repo2, cfg, catalogueData, fetchImpl, paylog: () => {},
      mailer: { enabled: () => true, sendEnrolmentConfirmation: async () => {} },
      whatsapp: { enabled: () => true, sendEnrolmentConfirmation: async () => { throw new Error('interakt_http_400'); } } });
    const srv3 = http.createServer(app3).listen(0); const base3 = `http://127.0.0.1:${srv3.address().port}`;
    const r3 = await fetch(base3 + '/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(np()) }).then((x) => x.json());
    const enc3 = cc.encrypt(cc.toQuery({ order_id: r3.orderId, order_status: 'Success', amount: '1.00', currency: 'INR' }), cfg.workingKey);
    await fetch(base3 + '/api/ccavenue/response', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'encResp=' + enc3, redirect: 'manual' });
    const reg3 = repo2.regs.find((x) => x.order_id === r3.orderId);
    assert.strictEqual(reg3.status, 'paid'); assert.strictEqual(reg3.confirmation_channel, 'email');
    assert.ok(String(reg3.confirmation_error).includes('whatsapp'));
    assert.strictEqual(reg3.attempt_no, 1);
    srv2.close(); srv3.close();
  }

  // v19: order-check reconciles a stuck pending order when CCAvenue confirms it
  {
    const repo2 = memRepo();
    statusReply = { status: '0', order_status: 'Successful', order_amt: '1.00' };
    const app2 = createApp({ repo: repo2, cfg, catalogueData, fetchImpl, paylog: () => {} });
    const srv2 = http.createServer(app2).listen(0); const base2 = `http://127.0.0.1:${srv2.address().port}`;
    const r2 = await fetch(base2 + '/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(np()) }).then((x) => x.json());
    const chk = await fetch(base2 + '/api/admin/order-check/' + r2.orderId, { headers: { Authorization: 'Bearer secret-admin' } }).then((x) => x.json());
    assert.strictEqual(chk.ok, true); assert.strictEqual(chk.reconciled, true);
    assert.strictEqual(repo2.regs[0].status, 'paid'); assert.strictEqual(repo2.regs[0].status_message, 'reconciled_via_order_check');
    // second call does not downgrade or double-confirm
    const chk2 = await fetch(base2 + '/api/admin/order-check/' + r2.orderId, { headers: { Authorization: 'Bearer secret-admin' } }).then((x) => x.json());
    assert.strictEqual(chk2.reconciled, undefined); assert.strictEqual(repo2.regs[0].status, 'paid');
    // amount mismatch is not reconciled
    const r3 = await fetch(base2 + '/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(np()) }).then((x) => x.json());
    statusReply = { status: '0', order_status: 'Successful', order_amt: '999.00' };
    const chk3 = await fetch(base2 + '/api/admin/order-check/' + r3.orderId, { headers: { Authorization: 'Bearer secret-admin' } }).then((x) => x.json());
    assert.strictEqual(chk3.reconciled, false); assert.strictEqual(chk3.mismatch.amountOk, false);
    assert.strictEqual(repo2.regs[1].status, 'refund_due'); // real money, wrong amount: flagged for the owner
    srv2.close();
    statusReply = { status: '0', order_status: 'Successful', order_amt: '1.00' };
  }

  // v21: background reconciler confirms slow orders and fails dead ones; hold is extended meanwhile
  {
    const repo2 = memRepo();
    statusReply = { status: '0', order_status: 'Awaited', order_amt: '1.00' };
    const app2 = createApp({ repo: repo2, cfg, catalogueData, fetchImpl, paylog: () => {} });
    const srv2 = http.createServer(app2).listen(0); const base2 = `http://127.0.0.1:${srv2.address().port}`;
    const r2 = await fetch(base2 + '/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(np()) }).then((x) => x.json());
    const holdBefore = repo2.regs[0].hold_expires_at;
    const enc = cc.encrypt(cc.toQuery({ order_id: r2.orderId, order_status: 'Success', amount: '1.00', currency: 'INR' }), cfg.workingKey);
    await fetch(base2 + '/api/ccavenue/response', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'encResp=' + enc, redirect: 'manual' });
    assert.strictEqual(repo2.regs[0].status, 'pending');
    assert.strictEqual(repo2.regs[0].status_message, 'awaiting_server_verification');
    assert.ok(repo2.regs[0].hold_expires_at > holdBefore, 'hold extended while awaiting');
    // CCAvenue still not ready: reconciler leaves it pending
    await app2.reconcileAwaiting();
    assert.strictEqual(repo2.regs[0].status, 'pending');
    // CCAvenue flips to Shipped: reconciler marks paid
    statusReply = { status: '0', order_status: 'Shipped', order_amt: '1.00' };
    await app2.reconcileAwaiting();
    assert.strictEqual(repo2.regs[0].status, 'paid');
    assert.strictEqual(repo2.regs[0].verified_server_side, true);
    // a second order that CCAvenue reports Unsuccessful is marked failed, not left hanging
    const r3 = await fetch(base2 + '/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(np()) }).then((x) => x.json());
    statusReply = { status: '0', order_status: 'Awaited', order_amt: '1.00' };
    const enc3 = cc.encrypt(cc.toQuery({ order_id: r3.orderId, order_status: 'Success', amount: '1.00', currency: 'INR' }), cfg.workingKey);
    await fetch(base2 + '/api/ccavenue/response', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'encResp=' + enc3, redirect: 'manual' });
    statusReply = { status: '0', order_status: 'Unsuccessful', order_amt: '1.00' };
    await app2.reconcileAwaiting();
    const reg3 = repo2.regs.find((x) => x.order_id === r3.orderId);
    assert.strictEqual(reg3.status, 'failed');
    assert.strictEqual(reg3.status_message, 'ccavenue_reports_unsuccessful');
    srv2.close();
    statusReply = { status: '0', order_status: 'Successful', order_amt: '1.00' };
  }


  // v22: payment scenarios
  {
    const mk = (extra = {}) => {
      const repo2 = memRepo(); const sent = []; const alerts = []; const refunds = [];
      const mailer = { enabled: () => true, sendEnrolmentConfirmation: async (d) => { sent.push('email:' + d.orderId); }, sendAlert: async (s) => { alerts.push(s); }, sendRefundNotice: async (d, why) => { refunds.push(d.orderId + ':' + why); } };
      const whatsapp = { enabled: () => true, sendEnrolmentConfirmation: async (d) => { sent.push('wa:' + d.orderId); return { ok: true }; } };
      const cat2 = { ...catalogueData, batches: [{ id: 'S1', courseNumber: 99, dates: ['2026-12-01', '2026-12-02', '2026-12-03'], seats: extra.seats || 1, enabled: true, test: true }] };
      const app2 = createApp({ repo: repo2, cfg: { ...cfg, eventSecret: 'e'.repeat(30), ...extra.cfg }, catalogueData: cat2, fetchImpl, paylog: () => {}, mailer: extra.mailer || mailer, whatsapp: extra.whatsapp || whatsapp });
      const srv2 = http.createServer(app2).listen(0); const base2 = `http://127.0.0.1:${srv2.address().port}`;
      const post2 = (p, b, headers = {}) => fetch(base2 + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(b) }).then(async (x) => ({ status: x.status, body: await x.json().catch(() => ({})) }));
      const cb = (orderId, fields = {}) => fetch(base2 + '/api/ccavenue/response', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'encResp=' + cc.encrypt(cc.toQuery({ order_id: orderId, order_status: 'Success', amount: '1.00', currency: 'INR', ...fields }), cfg.workingKey), redirect: 'manual' });
      return { repo2, app2, srv2, base2, post2, cb, sent, alerts, refunds };
    };
    const P = (n) => ({ ...person, batchId: 'S1', email: `v22-${n}@example.com` });
    statusReply = { status: '0', order_status: 'Successful', order_amt: '1.00' };

    // 1. Late payment after the hold expired and the seat was resold: not enrolled, refund flagged, owner + student told, no "enrolled" message
    { const t = mk();
      const a = await t.post2('/api/checkout', P(1)); assert.strictEqual(a.status, 200);
      t.repo2.regs[0].status = 'expired'; t.repo2.regs[0].hold_expires_at = new Date(Date.now() - 1000); // hold lapsed, seat free again
      const b = await t.post2('/api/checkout', P(2)); assert.strictEqual(b.status, 200);
      await t.cb(b.body.orderId); assert.strictEqual(t.repo2.regs[1].status, 'paid'); // second student pays on time and takes the seat
      await t.cb(a.body.orderId); // first student's money arrives late
      assert.strictEqual(t.repo2.regs[0].status, 'refund_due'); assert.strictEqual(t.repo2.regs[0].refund_reason, 'seat_no_longer_available');
      assert.ok(t.alerts.some((x) => x.includes('REFUND NEEDED'))); assert.deepStrictEqual(t.refunds, [`${a.body.orderId}:seat_no_longer_available`]);
      assert.ok(!t.sent.some((x) => x.endsWith(a.body.orderId)), 'no enrolment confirmation for a refund order');
      const st = await fetch(t.base2 + '/api/orders/' + a.body.orderId).then((x) => x.json()); assert.strictEqual(st.status, 'refund_due');
      // a later Failure callback or order-check cannot change it
      await t.cb(a.body.orderId, { order_status: 'Failure' }); assert.strictEqual(t.repo2.regs[0].status, 'refund_due');
      t.srv2.close(); }

    // 2. Tab closed: no callback ever arrived; background re-check finds it paid, sends confirmation once
    { const t = mk();
      const a = await t.post2('/api/checkout', P(3));
      t.repo2.regs[0].status = 'expired';
      await t.app2.reconcileAwaiting();
      assert.strictEqual(t.repo2.regs[0].status, 'paid'); assert.deepStrictEqual(t.sent, [`email:${a.body.orderId}`, `wa:${a.body.orderId}`]);
      await t.app2.reconcileAwaiting(); await t.cb(a.body.orderId); // replayed callback and another pass: nothing is sent twice
      assert.strictEqual(t.sent.length, 2);
      t.srv2.close(); }

    // 3. Same person pays twice for one batch (double pay): second becomes refund_due; enrol attempt after paid is refused
    { const t = mk({ seats: 3, cfg: { attemptGuardSeconds: 0 } });
      const a = await t.post2('/api/checkout', { ...P(4), batchId: 'S1' }); const b = await t.post2('/api/checkout', { ...P(4), batchId: 'S1' });
      assert.strictEqual(b.status, 200);
      await t.cb(a.body.orderId); await t.cb(b.body.orderId);
      assert.strictEqual(t.repo2.regs[0].status, 'paid'); assert.strictEqual(t.repo2.regs[1].status, 'refund_due'); assert.strictEqual(t.repo2.regs[1].refund_reason, 'duplicate_payment_same_batch');
      const c = await t.post2('/api/checkout', P(4)); assert.strictEqual(c.status, 409); assert.strictEqual(c.body.error, 'already_enrolled');
      t.srv2.close(); }

    // 4. Double click: a second payment started within 90 seconds for the same batch is refused
    { const t = mk({ cfg: { attemptGuardSeconds: 90 } });
      assert.strictEqual((await t.post2('/api/checkout', P(5))).status, 200);
      const b = await t.post2('/api/checkout', P(5)); assert.strictEqual(b.status, 409); assert.strictEqual(b.body.error, 'attempt_in_progress');
      t.srv2.close(); }

    // 5. Failed WhatsApp / email is retried automatically, and only the channel that failed is resent
    { let waFail = true; const log2 = [];
      const t = mk({ mailer: { enabled: () => true, sendEnrolmentConfirmation: async (d) => { log2.push('email'); }, sendAlert: async () => {} },
        whatsapp: { enabled: () => true, sendEnrolmentConfirmation: async () => { log2.push('wa'); return waFail ? { ok: false, error: 'temporary' } : { ok: true }; } } });
      const a = await t.post2('/api/checkout', P(6)); await t.cb(a.body.orderId);
      assert.deepStrictEqual(log2, ['email', 'wa']); assert.strictEqual(t.repo2.regs[0].confirm_wa_status, 'failed');
      waFail = false; await t.app2.retryConfirmations();
      assert.deepStrictEqual(log2, ['email', 'wa', 'wa']); assert.strictEqual(t.repo2.regs[0].confirm_wa_status, 'sent'); assert.strictEqual(t.repo2.regs[0].confirm_email_status, 'sent');
      await t.app2.retryConfirmations(); assert.strictEqual(log2.length, 3);
      t.srv2.close(); }

    // 6. Browser POST rules: JSON only; in live mode only from our own site
    { const t = mk({ cfg: { mode: 'live' } });
      const form = await fetch(t.base2 + '/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'name=x' }); assert.strictEqual(form.status, 415);
      assert.strictEqual((await t.post2('/api/checkout', P(7), { Origin: 'https://evil.example' })).status, 403);
      assert.strictEqual((await t.post2('/api/checkout', P(7), { Origin: 'http://site.test' })).status, 200);
      t.srv2.close(); }

    // 7. Dynamic Event Notification: wrong secret is invisible; right secret only triggers our own status check
    { const t = mk();
      const a = await t.post2('/api/checkout', P(8)); statusCalls.length = 0;
      assert.strictEqual((await t.post2('/api/ccavenue/event/wrong-secret', { order_no: a.body.orderId, order_status: 'Success' })).status, 404); assert.strictEqual(statusCalls.length, 0);
      assert.strictEqual((await t.post2('/api/ccavenue/event/' + 'e'.repeat(30), { note: 'x', order_no: a.body.orderId, order_status: 'Success', amount: '999' })).status, 200);
      await new Promise((r) => setTimeout(r, 150));
      assert.strictEqual(statusCalls.length, 1); assert.strictEqual(t.repo2.regs[0].status, 'paid'); // decided by CCAvenue's status API, not by the payload
      t.srv2.close(); }

    // 8. An order not yet confirmed stays "pending" for the page while an expired one is still being re-checked
    { const t = mk(); const a = await t.post2('/api/checkout', P(9));
      t.repo2.regs[0].status = 'expired'; t.repo2.regs[0].created_at = new Date();
      assert.strictEqual((await fetch(t.base2 + '/api/orders/' + a.body.orderId).then((x) => x.json())).status, 'pending');
      t.repo2.regs[0].created_at = new Date(Date.now() - 2 * 3600 * 1000);
      assert.strictEqual((await fetch(t.base2 + '/api/orders/' + a.body.orderId).then((x) => x.json())).status, 'expired');
      t.srv2.close(); }

    // 9. Confirmation texts: no empty WhatsApp value, no placeholder text or uneven layout in the email
    { const { createWhatsApp } = require('../src/whatsapp'); let body;
      const wa = createWhatsApp({ INTERAKT_API_KEY: 'k', INTERAKT_TEMPLATE_NAME: 't' }, async (u, o) => { body = JSON.parse(o.body); return { ok: true, json: async () => ({ result: true }) }; });
      await wa.sendEnrolmentConfirmation({ name: 'A', courseName: 'C', batchDatesText: '', orderId: 'O1', amountInr: 10, phone: '9922379106' });
      assert.ok(body.template.bodyValues.every((v) => v.length > 0)); assert.strictEqual(body.template.bodyValues[2], 'To be announced');
      const { createMailer } = require('../src/mailer'); let mail;
      const m = createMailer({ SMTP_HOST: 'h', SMTP_USER: 'u', SMTP_PASS: 'p' });
      if (m.enabled()) {
        const nm = require('nodemailer'); const orig = nm.createTransport; nm.createTransport = () => ({ sendMail: async (x) => { mail = x; } });
        const m2 = createMailer({ SMTP_HOST: 'h', SMTP_USER: 'u', SMTP_PASS: 'p' }); nm.createTransport = orig;
        await m2.sendEnrolmentConfirmation({ name: 'A', courseName: 'Barbering', batchDates: [], amountInr: 10, orderId: 'FHACADEMY0311ABWHV', timing: { start: '10:00', end: '17:00' }, termsUrl: 'http://x/terms', to: 'a@b.c' });
        assert.ok(!/TO CONFIRM/.test(mail.html + mail.text)); assert.ok(mail.html.includes('To be announced')); assert.ok(mail.html.includes('Order Number'));
      }
    }
    // 10. The Rs 10 barber test course is in the real catalogue with price and 3 future dates
    { const c = require('../src/catalogue').load(); const b = c.batches.find((x) => x.id === 'TEST-BARBER'); const co = c.courses.find((x) => x.number === b.courseNumber);
      assert.strictEqual(co.priceInr, 10); assert.strictEqual(b.dates.length, 3); assert.ok(b.test === true); assert.ok(c.batches.find((x) => x.id === 'TEST').dates.length === 3); }
    console.log('v22 payment scenarios ok');
  }


  // v23: input validation (server side) and enquiry email
  {
    const sent = [];
    const mailer = { enabled: () => true, sendEnquiry: async (q) => { sent.push(q); return { ok: true }; } };
    const repo2 = memRepo();
    const app2 = createApp({ repo: repo2, cfg, catalogueData, fetchImpl, paylog: () => {}, mailer });
    const srv2 = http.createServer(app2).listen(0); const base2 = `http://127.0.0.1:${srv2.address().port}`;
    const post2 = (p, b) => fetch(base2 + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(async (x) => ({ status: x.status, body: await x.json().catch(() => ({})) }));
    const ok = { name: "Anne-Marie O'Neil", email: 'krishna.k+academy2312@gmail.com', phone: '98765 43210', consent: true, course: 'Barbering' };
    let r2 = await post2('/api/enquiries', ok); assert.strictEqual(r2.status, 200); assert.strictEqual(r2.body.emailed, true);
    assert.strictEqual(sent.length, 1); assert.strictEqual(repo2.customers[0].phone, '+919876543210');
    for (const phone of ['987654321', '98765432101', '5876543210', 'abcdefghij', '+1 202 555 0143', '9876-54321']) {
      r2 = await post2('/api/enquiries', { ...ok, phone }); assert.strictEqual(r2.status, 400, 'phone should fail: ' + phone); assert.ok(r2.body.fields.phone);
    }
    for (const phone of ['+91 98765 43210', '09876543210', '919876543210', '(98765) 43210']) { r2 = await post2('/api/enquiries', { ...ok, phone, email: `p${phone.length}${Math.random().toString(36).slice(2, 6)}@x.co` }); assert.strictEqual(r2.status, 200, 'phone should pass: ' + phone); }
    for (const name of ['R2D2', 'Krishna 123', 'A', "x'; DROP TABLE customers;--", '<script>alert(1)</script>', 'Ana_Maria']) { r2 = await post2('/api/enquiries', { ...ok, name }); assert.strictEqual(r2.status, 400, 'name should fail: ' + name); assert.ok(r2.body.fields.name); }
    for (const email of ['a@b', 'a b@c.com', '@c.com', 'a@@c.com', 'a..b@c.com', '.a@c.com', 'a@c.c', "a'; DROP TABLE x;--@c.com", 'a@c.com\nBcc: x@y.com']) { r2 = await post2('/api/enquiries', { ...ok, email }); assert.strictEqual(r2.status, 400, 'email should fail: ' + email); }
    for (const email of ['name2312@gmail.com', 'first.last+tag@sub.example.co.in', '2003krishna@florianhurelhaircouture.com']) { r2 = await post2('/api/enquiries', { ...ok, email }); assert.strictEqual(r2.status, 200, 'email should pass: ' + email); }
    r2 = await post2('/api/enquiries', { ...ok, course: '' }); assert.strictEqual(r2.status, 400);
    r2 = await post2('/api/checkout', { ...ok, batchId: 'TEST', phone: '12345' }); assert.strictEqual(r2.status, 400); // checkout uses the same rules
    // a mail failure never loses the enquiry
    const app3 = createApp({ repo: memRepo(), cfg, catalogueData, fetchImpl, paylog: () => {}, mailer: { enabled: () => true, sendEnquiry: async () => { throw new Error('smtp down'); } } });
    const srv3 = http.createServer(app3).listen(0);
    const x3 = await fetch(`http://127.0.0.1:${srv3.address().port}/api/enquiries`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(ok) }).then((x) => x.json());
    assert.strictEqual(x3.ok, true); assert.strictEqual(x3.emailed, false);
    srv2.close(); srv3.close();
    // real catalogue: 7 courses with the brochure prices, one batch each, one week apart, flagged as placeholders
    const c = require('../src/catalogue').load();
    const real = c.courses.filter((x) => !x.test).map((x) => [x.number, x.name, x.priceInr]);
    assert.deepStrictEqual(real.map((x) => x[2]), [30000, 25000, 20000, 250000, 75000, 25000, 10000]);
    const bs = c.batches.filter((b) => !b.test);
    assert.strictEqual(bs.length, 7);
    bs.forEach((b, i) => { assert.strictEqual(b.courseNumber, i + 1); assert.strictEqual(b.dates.length, 3); assert.ok(b.placeholder === true && b.enabled === true);
      if (i) assert.strictEqual((new Date(b.dates[0]) - new Date(bs[i - 1].dates[0])) / 86400000, 7); });
    // live mode never sells placeholder batches
    const app4 = createApp({ repo: memRepo(), cfg: { ...cfg, mode: 'live', enableTestCourse: false }, fetchImpl, paylog: () => {} });
    const srv4 = http.createServer(app4).listen(0);
    const live = await fetch(`http://127.0.0.1:${srv4.address().port}/api/batches`).then((x) => x.json()); assert.strictEqual(live.batches.length, 0);
    const app5 = createApp({ repo: memRepo(), cfg, fetchImpl, paylog: () => {} });
    const srv5 = http.createServer(app5).listen(0);
    const tst = await fetch(`http://127.0.0.1:${srv5.address().port}/api/batches`).then((x) => x.json()); assert.strictEqual(tst.batches.length, 9);
    srv4.close(); srv5.close();
    console.log('v23 validation ok');
  }

  // v24: GST 5% is added on top of the listed price, computed on the server only
  {
    const { pricing } = require('../src/catalogue');
    const expect = [[30000, 1500, 31500], [25000, 1250, 26250], [20000, 1000, 21000], [250000, 12500, 262500], [75000, 3750, 78750], [25000, 1250, 26250], [10000, 500, 10500]];
    expect.forEach(([fee, gst, total]) => { const p = pricing(fee, false); assert.deepStrictEqual([p.fee, p.gst, p.total], [fee, gst, total]); });
    assert.deepStrictEqual(pricing(1, true), { fee: 1, gst: 0, total: 1, gstPercent: 0 });
    assert.deepStrictEqual(pricing(10, true), { fee: 10, gst: 0, total: 10, gstPercent: 0 });
    // checkout on a real course charges fee + GST; the mismatch check runs on the total
    const cd = { timing: { start: '10:00', end: '17:00' }, courses: [{ number: 2, name: 'Express Colour', priceInr: 25000 }], batches: [{ id: 'B2', courseNumber: 2, dates: ['2026-12-01', '2026-12-02', '2026-12-03'], seats: 5, enabled: true }] };
    const repo6 = memRepo();
    const app6 = createApp({ repo: repo6, cfg, catalogueData: cd, fetchImpl: async () => ({ text: async () => `status=0&enc_response=${cc.encrypt(JSON.stringify({ order_status: 'Successful', order_amt: '26250.00' }), cfg.workingKey)}` }), paylog: () => {} });
    const srv6 = http.createServer(app6).listen(0); const base6 = `http://127.0.0.1:${srv6.address().port}`;
    const bt = await fetch(base6 + '/api/batches').then((x) => x.json());
    assert.deepStrictEqual([bt.batches[0].priceInr, bt.batches[0].gstInr, bt.batches[0].totalInr], [25000, 1250, 26250]);
    const r6 = await fetch(base6 + '/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...person, batchId: 'B2', amount: 1 }) }).then((x) => x.json());
    const sent6 = Object.fromEntries(new URLSearchParams(cc.decrypt ? cc.decrypt(r6.fields.encRequest, cfg.workingKey) : ''));
    assert.strictEqual(repo6.regs[0].amount_inr, 26250); assert.strictEqual(repo6.regs[0].fee_inr, 25000); assert.strictEqual(repo6.regs[0].gst_inr, 1250);
    if (cc.decrypt) assert.strictEqual(sent6.amount, '26250.00');
    const cb6 = (amount) => fetch(base6 + '/api/ccavenue/response', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'encResp=' + cc.encrypt(cc.toQuery({ order_id: r6.orderId, order_status: 'Success', amount, currency: 'INR' }), cfg.workingKey), redirect: 'manual' });
    await cb6('25000.00'); // fee only: not the total, so never confirmed
    assert.strictEqual(repo6.regs[0].status, 'refund_due'); assert.strictEqual(repo6.regs[0].refund_reason, 'amount_mismatch');
    const o6 = await fetch(base6 + '/api/orders/' + r6.orderId).then((x) => x.json());
    assert.strictEqual(o6.amountInr, 26250); assert.strictEqual(o6.gstInr, 1250);
    srv6.close();
    console.log('v24 GST ok');
  }

  // v16: order id collision draws a fresh id instead of failing
  {
    const repo2 = memRepo();
    repo2.regs.push({ order_id: 'FHACADEMY0211AAAAA', customer_id: 99, batch_id: 'OTHER', status: 'paid' });
    let calls = 0;
    const app2 = createApp({ repo: repo2, cfg, catalogueData, fetchImpl, paylog: () => {}, newOrderId: () => (++calls === 1 ? 'FHACADEMY0211AAAAA' : 'FHACADEMY0211BBBBB') });
    const srv2 = http.createServer(app2).listen(0); const base2 = `http://127.0.0.1:${srv2.address().port}`;
    const r2 = await fetch(base2 + '/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(np()) }).then((x) => x.json());
    assert.strictEqual(r2.orderId, 'FHACADEMY0211BBBBB');
    assert.strictEqual(calls, 2);
    srv2.close();
  }

  // no card fields in stored events
  assert.ok(!JSON.stringify(repo.events).match(/card_number|cvv|cvv_number|card_no/i));

  // v15: audit log file has request/response/status lines and no secrets
  const logText = fs.readFileSync(logFile, 'utf8');
  assert.ok(logText.includes('"event":"request"'));
  assert.ok(logText.includes('"event":"response"'));
  assert.ok(logText.includes('"event":"status_api"'));
  assert.ok(!logText.includes(cfg.workingKey) && !logText.includes(cfg.accessCode));
  fs.rmSync(logFile, { force: true });

  // v15: redirect/cancel overrides match a differently whitelisted URL exactly
  {
    const f = cc.buildPaymentForm({ ...cfg, redirectUrl: 'http://www.example.test/enrol', cancelUrl: 'http://www.example.test/enrol' }, { orderId: 'FHX1', amount: 1, name: 'A B', email: 'a@b.co', phone: '999' });
    const sp = cc.parseQuery(cc.decrypt(f.fields.encRequest, cfg.workingKey));
    assert.strictEqual(sp.redirect_url, 'http://www.example.test/enrol');
    assert.strictEqual(sp.cancel_url, 'http://www.example.test/enrol');
  }
  srv.close(); console.log('all server tests passed');
}
main().catch((x) => { console.error('FAIL', x); process.exit(1); });

// Official-kit parity: cipher vectors for both kit schemes
{
  const assert2 = require('assert'); const cc2 = require('../src/ccavenue'); const crypto2 = require('crypto');
  const key = '0123456789abcdef0123456789abcdef';
  // AES-128 exactly as kit ccavutil.js
  const kitEnc = (t, k) => { const kk = crypto2.createHash('md5').update(k).digest(); const iv = '\x00\x01\x02\x03\x04\x05\x06\x07\x08\x09\x0a\x0b\x0c\x0d\x0e\x0f'; const c = crypto2.createCipheriv('aes-128-cbc', kk, iv); return c.update(t, 'utf8', 'hex') + c.final('hex'); };
  assert2.strictEqual(cc2.encrypt('a=1&b=2', key, 'aes128'), kitEnc('a=1&b=2', key));
  // AES-256-GCM round trip + kit-format decrypt
  const e = cc2.encrypt('a=1&b=2', key, 'aes256');
  const buf = Buffer.from(e, 'hex'); const d = crypto2.createDecipheriv('aes-256-gcm', key, buf.slice(0, 12)); d.setAuthTag(buf.slice(-16));
  assert2.strictEqual(Buffer.concat([d.update(buf.slice(12, -16)), d.final()]).toString(), 'a=1&b=2');
  assert2.strictEqual(cc2.decrypt(e, key, 'aes256'), 'a=1&b=2');
  console.log('kit parity ok');
}