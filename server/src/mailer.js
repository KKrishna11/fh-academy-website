'use strict';
// Enrolment confirmation email. Uses any SMTP account (Google Workspace app password, Hostinger
// mailbox, etc.) through nodemailer. Disabled until SMTP_* values are set in server/.env, so the
// payment flow never breaks because email is not configured yet.
// Contact details come from SUPPORT_* env values; empty values are left out
// (never an invented phone number or address, never placeholder text).
let nodemailer = null;
try { nodemailer = require('nodemailer'); } catch { /* dependency not installed yet */ }


function fmtDates(dates, fallback) {
  if (!dates || !dates.length) return fallback || 'To be announced';
  return dates.map((d) => {
    const dt = new Date(`${d}T00:00:00+05:30`);
    return Number.isNaN(dt.getTime()) ? d : dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }).join(', ');
}
function fmtTiming(t) {
  const to12 = (h) => { const [H, M] = String(h).split(':').map(Number); const ap = H >= 12 ? 'PM' : 'AM'; const hh = ((H + 11) % 12) + 1; return `${hh}:${String(M ?? 0).padStart(2, '0')} ${ap}`; };
  return t && t.start && t.end ? `${to12(t.start)} - ${to12(t.end)} each day` : '';
}

/** "a@x.com, b@y.com" (commas, semicolons or spaces) -> "a@x.com, b@y.com". Bad entries are dropped, repeats removed. */
function addressList(v) {
  const seen = new Set();
  return String(v || '').split(/[,;\s]+/).map((x) => x.trim()).filter((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x) && !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase())).join(', ');
}

function createMailer(env) {
  const configured = Boolean(nodemailer && env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
  const tx = configured ? nodemailer.createTransport({
    host: env.SMTP_HOST, port: Number(env.SMTP_PORT || 587), secure: String(env.SMTP_PORT) === '465',
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  }) : null;
  const brand = 'Florian Hurel Academy';
  // Contact details come only from SUPPORT_* in server/.env. When empty, the Need Help box simply tells the
  // student to reply to this email; no placeholder text is ever shown to a customer.
  const supportEmail = (env.SUPPORT_EMAIL || '').trim();
  const supportPhone = (env.SUPPORT_PHONE || '').trim();
  const helpText = [supportEmail, supportPhone].filter(Boolean).join('  |  ') || 'Reply to this email and we will help.';
  const helpLine = [supportEmail, supportPhone].filter(Boolean).join(' | ') || 'Reply to this email and we will help.';
  // Venue is optional: the line is left out of the email entirely when VENUE_ADDRESS is empty.
  const venue = (env.VENUE_ADDRESS || '').trim();

  const row = (k, v, mono) => `<tr><td style="padding:7px 16px;color:#6b5f52;width:38%;vertical-align:top;font-size:14px">${k}</td><td style="padding:7px 16px;vertical-align:top;font-size:14px"><strong${mono ? ' style="letter-spacing:1px;font-family:Consolas,Menlo,monospace"' : ''}>${esc(v)}</strong></td></tr>`;

  function build(d) {
    const fee = `Rs. ${Number(d.amountInr).toLocaleString('en-IN')} (Paid Successfully)`;
    const datesText = fmtDates(d.batchDates, env.BATCH_DATES_FALLBACK);
    const timing = fmtTiming(d.timing);
    const testNote = d.isTest ? '<p style="color:#8a6d3b"><em>This was a test payment.</em></p>' : '';
    const subject = `You're enrolled - ${d.courseName} | ${brand}`;
    const text = [
      `Dear ${d.name},`, '', `Welcome to ${brand}!`, '',
      'Your Enrollment Details:', `Course: ${d.courseName}`, `Dates: ${datesText}`, ...(timing ? [`Timing: ${timing}`] : []),
      ...(venue ? [`Venue: ${venue}`] : []),
      `Course Fee: ${fee}`, `Order number: ${d.orderId} (keep it for any query)`, '',
      `Need help? ${helpLine}`,
    ].join('\n');
    const html = `<!doctype html><html><body style="margin:0;background:#f5efe6;font-family:Georgia,serif;color:#1c1712">
<div style="max-width:620px;margin:0 auto;background:#ffffff">
  <div style="background:#14100d;padding:28px 32px;text-align:center">
    <div style="font-size:22px;letter-spacing:4px;color:#f5efe6">FLORIAN HUREL</div>
    <div style="font-size:12px;letter-spacing:6px;color:#c9a25e;margin-top:4px">ACADEMY</div>
    <div style="font-size:10px;letter-spacing:3px;color:#8c8378;margin-top:6px">LEARN &bull; CREATE &bull; INSPIRE</div>
  </div>
  <div style="padding:32px">
    <p style="font-size:16px">Dear ${esc(d.name)},</p>
    <h1 style="font-size:24px;margin:8px 0">Welcome to <span style="color:#c9a25e;font-style:italic">${brand}!</span></h1>
    <p>We are delighted to have you on board. Your journey towards mastering the art of hair begins here.</p>
    ${testNote}
    <table role="presentation" style="width:100%;background:#f5efe6;border-radius:8px;margin:16px 0;border-collapse:collapse" cellpadding="0" cellspacing="0">
      <tr><td colspan="2" style="padding:14px 16px 6px;font-size:15px"><strong>Your Enrollment Details</strong></td></tr>
      ${row('Course Name', d.courseName)}
      ${row('Batch Dates', datesText)}
      ${timing ? row('Timing', timing) : ''}
      ${venue ? row('Venue', venue) : ''}
      ${row('Course Fee', fee)}
      ${row('Order Number', d.orderId, true)}
      <tr><td colspan="2" style="padding:6px 16px 14px;font-size:12px;color:#6b5f52">Please keep your order number for any query.</td></tr>
    </table>
    <p style="font-size:14px;line-height:1.6">Your seat is confirmed for the selected course and dates.</p>
    <p style="font-size:13px;color:#6b5f52">This enrolment is subject to the academy&#8217;s <a href="${esc(d.termsUrl)}" style="color:#8a6d3b">terms and conditions</a>.</p>
    <table style="width:100%;background:#f5efe6;border-radius:8px;margin-top:16px" cellpadding="14">
      <tr><td><strong>Need Help?</strong><br><span style="font-size:13px">${esc(helpText)}</span></td>
      <td style="text-align:right;font-style:italic;color:#8a6d3b">We look forward to<br>seeing you soon!</td></tr>
    </table>
  </div>
  <div style="background:#14100d;padding:18px 32px;text-align:center;color:#c9a25e;font-size:12px;letter-spacing:2px">
    ELEVATE YOUR SKILLS. SHAPE YOUR FUTURE.
  </div>
</div></body></html>`;
    return { subject, text, html };
  }

  const sendMail = (to, subject, text, html) => tx.sendMail({ from: env.MAIL_FROM || env.SMTP_USER, to, subject, text, html });
  return {
    enabled: () => configured,
    /** Owner alert (refund needed, confirmation could not be delivered). Goes to ALERT_EMAIL, else SUPPORT_EMAIL. */
    async sendAlert(subject, text) {
      const to = addressList(env.ALERT_EMAIL) || addressList(env.SUPPORT_EMAIL);
      if (!configured || !to) return { ok: false, error: 'no_alert_address' };
      await sendMail(to, `[Academy] ${subject}`, text);
      return { ok: true };
    },
    /** New website enquiry to the academy inbox: ENQUIRY_EMAIL, else ALERT_EMAIL, else SUPPORT_EMAIL. Reply goes to the enquirer. */
    async sendEnquiry(q) {
      const to = addressList(env.ENQUIRY_EMAIL) || addressList(env.ALERT_EMAIL) || addressList(env.SUPPORT_EMAIL);
      if (!configured || !to) return { ok: false, error: 'no_enquiry_address' };
      const lines = [['Name', q.name], ['Email', q.email], ['Phone / WhatsApp', q.phone], ['City', q.city || '-'], ['Course', q.course], ['Experience', q.experience || '-'], ['Message', q.message || '-']];
      const text = lines.map(([k, v]) => `${k}: ${v}`).join('\n');
      const html = `<table style="font-family:Arial,sans-serif;font-size:14px;border-collapse:collapse">${lines.map(([k, v]) => `<tr><td style="padding:6px 12px;color:#6b5f52;vertical-align:top">${esc(k)}</td><td style="padding:6px 12px"><strong>${esc(v).replace(/\n/g, '<br>')}</strong></td></tr>`).join('')}</table>`;
      await tx.sendMail({ from: env.MAIL_FROM || env.SMTP_USER, to, replyTo: q.email, subject: `Academy 2027 enquiry: ${String(q.course).replace(/[\r\n]/g, ' ').slice(0, 100)}`, text, html });
      return { ok: true };
    },
    /** Student told plainly that they are NOT enrolled although the money arrived. */
    async sendRefundNotice(d, reason) {
      if (!configured) return { ok: false };
      const why = reason === 'duplicate_payment_same_batch' ? 'We received a second payment for a batch you had already paid for.' : reason === 'amount_mismatch' ? 'The amount we received did not match the course fee.' : 'Your payment reached us after the last seat in this batch had been taken.';
      const text = [`Dear ${d.name},`, '', `Thank you for your payment of Rs. ${Number(d.amountInr).toLocaleString('en-IN')} for ${d.courseName} (order ${d.orderId}).`, '', why, 'Because of this, this payment is not an enrolment, and we are arranging a refund. The academy will contact you about it.', '', `Order number: ${d.orderId}`, `Need help? ${helpLine}`].join('\n');
      const html = `<div style="font-family:Georgia,serif;max-width:560px;margin:0 auto;color:#1c1712;line-height:1.6"><p>Dear ${esc(d.name)},</p><p>Thank you for your payment of Rs. ${Number(d.amountInr).toLocaleString('en-IN')} for <strong>${esc(d.courseName)}</strong> (order <strong>${esc(d.orderId)}</strong>).</p><p>${esc(why)} Because of this, this payment is <strong>not an enrolment</strong>, and we are arranging a refund. The academy will contact you about it.</p><p>Order number: <strong>${esc(d.orderId)}</strong><br>Need help? ${esc(helpText)}</p></div>`;
      await sendMail(d.to, `About your payment - ${brand}`, text, html);
      return { ok: true };
    },
    async sendEnrolmentConfirmation(d) {
      if (!configured) return { ok: false, error: 'smtp_not_configured' };
      const { subject, text, html } = build(d);
      await sendMail(d.to, subject, text, html);
      return { ok: true };
    },
  };
}
function esc(s) { return String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
module.exports = { createMailer };