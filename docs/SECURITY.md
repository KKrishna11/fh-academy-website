# Security
- No secrets in the browser. Everything in src/config/env.ts and any VITE_* variable is public.
- Enquiries go from the browser to FormSubmit (formsubmit.co), which emails info@florianhurelhaircouture.com. FormSubmit only works from a real https website, not from file:// or sandboxed previews.
- First live submission: FormSubmit replies "needs Activation" and emails the inbox. Click the link once. Until then the form tells visitors to email the address.
- The address is visible in page source (true of any no-backend form). Built-in: honeypot, validation, length limits, cooldown.
- Form data passes through a third party. Mention it in your privacy notice, or replace it with your own endpoint.
- CSP and headers are in public/_headers and public/.htaccess. connect-src allows only self and formsubmit.co.

## v22 server hardening (backend)
- Secrets only in server/.env (git-ignored). The payment log and `payment_events` no longer store the student's name, email or phone, and the log keeps only allow-listed gateway fields.
- ADMIN_TOKEN: 32+ random characters; live mode will not start with a weak one. Rotate it if it was ever shared in chat or email. Admin endpoints are rate limited, compared in constant time, and failed attempts are logged.
- Checkout and enquiry accept JSON only; in live mode only from this site's own origin (blocks cross-site form posts). All inputs are length-limited and cleaned; every database query uses bound parameters.
- Rate limits on enquiry, checkout, order status and admin routes. Helmet security headers and a strict CSP. No stack traces are sent to browsers.
- Prices come only from the server. Paid status is only set after CCAvenue's own status API confirms status, amount, order number and currency, in one atomic step with the seat check (no double booking, no double confirmation).
- Live mode refuses to start with test courses on or a non-https PUBLIC_URL.
- Still to do at go-live: HTTPS on the domain, database user with only this database's rights, regular database backups, keep `server/logs` private (outside the web root), never expose `.env`.
