'use strict';
// CCAvenue helpers, matched to CCAvenue's official Node.js integration kit (ccavutil.js, ccavRequestHandler.js, ccavResponseHandler.js).
// Two ciphers exist in the kit. Set CCAVENUE_ENCRYPTION to match the "Encryption" setting of your CCAvenue account:
//   aes128 (kit folder AES-128): AES-128-CBC, key = MD5(workingKey), fixed IV 0x00..0x0f, hex output. Posts to /transaction/transaction.do
//   aes256 (kit folder AES-256): AES-256-GCM, key = the 32-character working key as-is, random 12-byte IV, output = hex(iv) + hex(ciphertext + 16-byte tag). Posts to /gTransaction.do
const crypto = require('crypto');
const IV = Buffer.from([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15]);

function mode256(cipher) { return String(cipher || process.env.CCAVENUE_ENCRYPTION || 'aes128').toLowerCase().replace(/[^a-z0-9]/g, '') === 'aes256'; }
function keyOf(workingKey) { return crypto.createHash('md5').update(workingKey).digest(); }
function encrypt(plain, workingKey, cipher) {
  if (mode256(cipher)) {
    const iv = crypto.randomBytes(12);
    const c = crypto.createCipheriv('aes-256-gcm', Buffer.from(workingKey, 'utf8'), iv);
    const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
    return iv.toString('hex') + Buffer.concat([enc, c.getAuthTag()]).toString('hex');
  }
  const c = crypto.createCipheriv('aes-128-cbc', keyOf(workingKey), IV);
  return c.update(plain, 'utf8', 'hex') + c.final('hex');
}
function decrypt(hex, workingKey, cipher) {
  if (mode256(cipher)) {
    const buf = Buffer.from(hex, 'hex');
    const d = crypto.createDecipheriv('aes-256-gcm', Buffer.from(workingKey, 'utf8'), buf.subarray(0, 12));
    d.setAuthTag(buf.subarray(buf.length - 16));
    return Buffer.concat([d.update(buf.subarray(12, buf.length - 16)), d.final()]).toString('utf8');
  }
  const d = crypto.createDecipheriv('aes-128-cbc', keyOf(workingKey), IV);
  return d.update(hex, 'hex', 'utf8') + d.final('utf8');
}
function toQuery(obj) {
  return Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');
}
function parseQuery(str) {
  const out = {};
  for (const part of str.split('&')) {
    if (!part) continue;
    const i = part.indexOf('=');
    const k = i < 0 ? part : part.slice(0, i);
    const v = i < 0 ? '' : part.slice(i + 1);
    try { out[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' ')); } catch { out[k] = v; }
  }
  return out;
}
const HOSTS = {
  test: { pay: 'https://test.ccavenue.com/transaction/transaction.do?command=initiateTransaction', pay256: 'https://test.ccavenue.com/gTransaction.do?command=initiateTransaction', api: 'https://apitest.ccavenue.com/apis/servlet/DoWebTrans' },
  live: { pay: 'https://secure.ccavenue.com/transaction/transaction.do?command=initiateTransaction', pay256: 'https://secure.ccavenue.com/gTransaction.do?command=initiateTransaction', api: 'https://api.ccavenue.com/apis/servlet/DoWebTrans' },
};
function hosts(mode) { const h = HOSTS[mode === 'live' ? 'live' : 'test']; return { ...h, pay: mode256() ? h.pay256 : h.pay }; }

function encryptionMode(cipher) { return mode256(cipher) ? 'aes256' : 'aes128'; }

/**
 * The plain parameters sent to CCAvenue inside encRequest. Safe to log: no working key, no access code.
 * redirect_url and cancel_url must match the URL CCAvenue whitelisted for the account, character for
 * character; override them with CCAVENUE_REDIRECT_URL / CCAVENUE_CANCEL_URL when the whitelisted URL
 * differs from PUBLIC_URL + /api/ccavenue/response.
 */
function requestParams(cfg, order) {
  const back = `${cfg.publicUrl}/api/ccavenue/response`;
  return {
    merchant_id: cfg.merchantId,
    order_id: order.orderId,
    currency: 'INR',
    amount: order.amount.toFixed(2),
    redirect_url: cfg.redirectUrl || back,
    cancel_url: cfg.cancelUrl || back,
    language: 'EN',
    billing_name: order.name,
    billing_email: order.email,
    billing_tel: order.phone,
    billing_country: 'India',
    tid: String(Date.now()),
    merchant_param1: order.orderId,
  };
}

/** Build the fields the browser will POST to CCAvenue. Amount is decided by the server. */
function buildPaymentForm(cfg, order) {
  const params = requestParams(cfg, order);
  return { action: hosts(cfg.mode).pay, fields: { encRequest: encrypt(toQuery(params), cfg.workingKey), access_code: cfg.accessCode }, params };
}

/** Server-to-server check of an order with CCAvenue. Never trust the browser redirect alone. */
async function orderStatus(cfg, orderId, fetchImpl = fetch) {
  const encReq = encrypt(JSON.stringify({ order_no: orderId }), cfg.workingKey);
  const body = toQuery({ enc_request: encReq, access_code: cfg.accessCode, command: 'orderStatusTracker', request_type: 'JSON', response_type: 'JSON', version: '1.1' });
  // CCAVENUE_STATUS_API_URL can point only the status check at the live API while payments stay on
  // the test environment: CCAvenue's test status service (apitest) is not provisioned for every
  // account and answers HTTP 500, while the same account works on the live API.
  const res = await fetchImpl(cfg.statusApiUrl || hosts(cfg.mode).api, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
  const text = await res.text();
  const outer = parseQuery(text.trim());
  if (outer.status !== '0' || !outer.enc_response) return { ok: false, error: 'status_api_error', errorCode: outer.error_code || undefined, detail: outer.error_desc || outer.enc_response || text.slice(0, 200) };
  const json = JSON.parse(decrypt(outer.enc_response.trim(), cfg.workingKey));
  return { ok: true, data: json };
}
module.exports = { encrypt, decrypt, toQuery, parseQuery, buildPaymentForm, requestParams, orderStatus, hosts, encryptionMode };
