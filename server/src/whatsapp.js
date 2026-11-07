'use strict';
// Enrolment confirmation over WhatsApp through Interakt (FH's verified WhatsApp Business API).
// API shape per Interakt's public docs: POST https://api.interakt.ai/v1/public/message/ with
// "Authorization: Basic <API key>". Disabled until INTERAKT_API_KEY and INTERAKT_TEMPLATE_NAME are
// set in server/.env. The template must be created and approved in Interakt first; its body
// variables must be in this order: {{1}} name, {{2}} course, {{3}} batch dates, {{4}} order id,
// {{5}} amount paid. The message wording lives in the approved template, not in this code.
const URL = 'https://api.interakt.ai/v1/public/message/';

function splitPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (/^[1-9]\d{9}$/.test(digits)) return { countryCode: '+91', phoneNumber: digits };
  if (/^91[1-9]\d{9}$/.test(digits)) return { countryCode: '+91', phoneNumber: digits.slice(2) };
  return null;
}

function createWhatsApp(env, fetchImpl = fetch) {
  const configured = Boolean(env.INTERAKT_API_KEY && env.INTERAKT_TEMPLATE_NAME);
  return {
    enabled: () => configured,
    async sendEnrolmentConfirmation(d) {
      if (!configured) return { ok: false, error: 'interakt_not_configured' };
      const phone = splitPhone(d.phone);
      if (!phone) return { ok: false, error: 'phone_not_indian_mobile', permanent: true };
      const res = await fetchImpl(URL, {
        method: 'POST',
        headers: { Authorization: `Basic ${env.INTERAKT_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...phone, type: 'Template', callbackData: d.orderId,
          template: {
            name: env.INTERAKT_TEMPLATE_NAME, languageCode: env.INTERAKT_TEMPLATE_LANG || 'en',
            // WhatsApp rejects an empty variable ("Body's variable value can not be null or empty"), so every value has a fallback.
            bodyValues: [d.name, d.courseName, d.batchDatesText, d.orderId, `Rs. ${Number(d.amountInr).toLocaleString('en-IN')}`].map((v, i) => (String(v ?? '').replace(/\s+/g, ' ').trim() || ['Student', 'Your course', 'To be announced', '-', '-'][i])),
          },
        }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || out.result === false) return { ok: false, error: out.message || `interakt_http_${res.status}`, permanent: res.status >= 400 && res.status < 500 && res.status !== 429 && /variable|template|parameter/i.test(String(out.message || '')) };
      return { ok: true, id: out.id };
    },
  };
}
module.exports = { createWhatsApp, splitPhone };
