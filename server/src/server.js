'use strict';
try { require('fs').readFileSync(require('path').join(__dirname, '..', '.env'), 'utf8').split('\n').forEach((l) => {
  const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^"|"$/g, '');
}); } catch { /* no .env file: use real environment */ }
const path = require('path');
const { create } = require('./repo');
const { createApp } = require('./app');
const cc = require('./ccavenue');
const { createLogger } = require('./paylog');
const { createMailer } = require('./mailer');
const { createWhatsApp } = require('./whatsapp');
const e = process.env;

(async () => {
  const repo = await create({ host: e.DB_HOST || 'localhost', port: Number(e.DB_PORT || 3306), user: e.DB_USER, password: e.DB_PASSWORD, database: e.DB_NAME });
  await repo.init();
  if (!(await repo.checkSchema())) throw new Error('Database needs the v22 update: open phpMyAdmin > your database > SQL, paste server/migrate-v22.sql and run it once, then start again.');
  const cfg = {
    publicUrl: (e.PUBLIC_URL || '').replace(/\/$/, ''),
    merchantId: e.CCAVENUE_MERCHANT_ID, accessCode: e.CCAVENUE_ACCESS_CODE, workingKey: e.CCAVENUE_WORKING_KEY,
    mode: e.CCAVENUE_MODE === 'live' ? 'live' : 'test',
    redirectUrl: (e.CCAVENUE_REDIRECT_URL || '').replace(/\/$/, ''),
    cancelUrl: (e.CCAVENUE_CANCEL_URL || '').replace(/\/$/, ''),
    statusApiUrl: (e.CCAVENUE_STATUS_API_URL || '').trim(),
    logFile: e.PAYMENT_LOG_FILE ? path.resolve(path.join(__dirname, '..'), e.PAYMENT_LOG_FILE) : path.join(__dirname, '..', 'logs', 'ccavenue.log'),
    adminToken: e.ADMIN_TOKEN, holdMinutes: Number(e.SEAT_HOLD_MINUTES || 20),
    verifyHoldMinutes: Number(e.VERIFY_HOLD_MINUTES || 45),
    enableTestCourse: e.ENABLE_TEST_COURSE === 'true',
    eventSecret: (e.CCAVENUE_EVENT_SECRET || '').trim(),
    allowedOrigins: (e.ALLOWED_ORIGINS || '').split(',').map((x) => x.trim()).filter(Boolean),
    batchDatesFallback: (e.BATCH_DATES_FALLBACK || '').trim() || 'To be announced',
    staticDir: e.STATIC_DIR ? path.resolve(e.STATIC_DIR) : path.join(__dirname, '..', '..', 'dist'),
  };
  if (!cfg.publicUrl) throw new Error('PUBLIC_URL is required');
  // Safety rules (v22). A weak admin token is only a warning in test mode; live mode will not start with one.
  const weakToken = !cfg.adminToken || cfg.adminToken.length < 32 || /^(admin|password|token|secret|krishna|test|changeme)/i.test(cfg.adminToken);
  if (weakToken) {
    const msg = 'ADMIN_TOKEN is missing or weak (use 32+ random characters, e.g. run: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"). Anyone who has seen the old token can read your customers and orders.';
    if (cfg.mode === 'live') throw new Error(msg);
    console.warn('WARNING:', msg);
  }
  if (cfg.mode === 'live') {
    if (cfg.enableTestCourse) throw new Error('ENABLE_TEST_COURSE must be false in live mode.');
    if (!/^https:\/\//.test(cfg.publicUrl)) throw new Error('PUBLIC_URL must start with https:// in live mode.');
  }
  if (cfg.eventSecret && cfg.eventSecret.length < 24) throw new Error('CCAVENUE_EVENT_SECRET must be at least 24 characters.');
  const paylog = createLogger(cfg.logFile);
  // One startup line records exactly what will be sent to CCAvenue (never the keys). Send this
  // line plus the matching "request" line when asking CCAvenue about a failed payment.
  paylog('startup', {
    ccavenue_mode: cfg.mode, encryption: cc.encryptionMode(), merchant_id: cfg.merchantId || '',
    access_code_set: Boolean(cfg.accessCode), working_key_set: Boolean(cfg.workingKey),
    public_url: cfg.publicUrl, admin_token_strong: !weakToken, event_webhook: Boolean(cfg.eventSecret), status_api_url: cfg.statusApiUrl || 'default(' + cfg.mode + ')', redirect_url: cfg.redirectUrl || `${cfg.publicUrl}/api/ccavenue/response`,
    cancel_url: cfg.cancelUrl || `${cfg.publicUrl}/api/ccavenue/response`, test_course: cfg.enableTestCourse,
  });
  const app = createApp({ repo, cfg, paylog, mailer: createMailer(e), whatsapp: createWhatsApp(e) });
  setInterval(() => repo.expirePending().catch((x) => console.error('expire', x.message)), 60 * 1000).unref();
  // Re-check orders CCAvenue could not confirm yet (slow to flip to Shipped, or status API down).
  if (app.reconcileAwaiting) setInterval(() => app.reconcileAwaiting().catch((x) => console.error('reconcile', x.message)), 2 * 60 * 1000).unref();
  // Resend confirmations (email / WhatsApp) that failed the first time, up to 5 tries over a few hours.
  if (app.retryConfirmations) setInterval(() => app.retryConfirmations().catch((x) => console.error('confirm retry', x.message)), 5 * 60 * 1000).unref();
  // Canonical host for public pages. Check Host directly rather than trusting
  // arbitrary forwarded-host headers. Keep APIs and non-read requests unchanged
  // so payment callbacks, webhooks and form submissions are not redirected.
  require('http').createServer((req, res) => {
    const host = String(req.headers.host || '').toLowerCase();
    const url = req.url || '/';
    const pathname = url.split('?')[0];
    const isApi = pathname === '/api' || pathname.startsWith('/api/');
    if ((req.method === 'GET' || req.method === 'HEAD') &&
        /^www\.florianhurelacademy\.com(?::\d+)?$/.test(host) &&
        url.startsWith('/') && !isApi) {
      res.writeHead(301, { Location: 'https://florianhurelacademy.com' + url });
      res.end();
      return;
    }
    app(req, res);
  }).listen(Number(e.PORT || 3000), () => console.log('academy server up, CCAvenue mode:', cfg.mode, 'test course:', cfg.enableTestCourse));
})().catch((x) => { console.error('startup failed:', x.message); process.exit(1); });