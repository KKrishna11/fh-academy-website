# Academy backend: local setup, testing and go-live

## 1. Run it on your Windows PC (no PHP needed)
PHP is not part of this app. MySQL is only the database. phpMyAdmin is only a viewer for it.
1. Install Node.js 20 or newer (nodejs.org).
2. Install XAMPP, open the XAMPP control panel and start **MySQL** (Apache is optional, it only serves phpMyAdmin at http://localhost/phpmyadmin).
3. In phpMyAdmin create an empty database, for example `academy`. The default XAMPP user is `root` with an empty password.
4. In this folder run `npm run install:all`.
5. Copy `server/.env.example` to `server/.env` and fill it for local use:
   - `PUBLIC_URL=http://localhost:5173`
   - `DB_HOST=localhost`, `DB_NAME=academy`, `DB_USER=root`, `DB_PASSWORD=` (empty)
   - CCAvenue **test** merchant id (pre-filled), access code, working key, `CCAVENUE_ENCRYPTION=aes128` or `aes256` (match your account), and `CCAVENUE_MODE=test`
   - `ENABLE_TEST_COURSE=true`, `ADMIN_TOKEN=` any long random text
6. Run `npm run dev:all`. Open http://localhost:5173/enrol. The tables are created automatically on first start (or import `server/schema.sql` in phpMyAdmin).
7. Pick the Rs 1 test batch and pay. Check `registrations` and `customers` in phpMyAdmin.

Local limit: CCAvenue sends the payment result to `PUBLIC_URL`. On `localhost` the redirect works in your own browser, but CCAvenue may reject `localhost` redirect URLs. If so, test on a staging subdomain on Hostinger, or use a tunnel such as ngrok and set `PUBLIC_URL` to its https address.

**Whitelist the right URL.** CCAvenue compares the `redirect_url` and `cancel_url` the server sends against the URLs whitelisted on your merchant account, character for character. The server sends `PUBLIC_URL` + `/api/ccavenue/response`, so locally that is:

```
http://localhost:5173/api/ccavenue/response
```

Ask CCAvenue support to whitelist exactly that line (it is both the redirect and the cancel URL). The page address in your browser bar (`http://localhost:5173/enrol`) is NOT what the server sends, and `www.localhost` is not the same as `localhost`. If CCAvenue will not whitelist `localhost`, run `npx ngrok http 5173`, set `PUBLIC_URL` to the https address ngrok prints, and ask them to whitelist `https://<that-address>/api/ccavenue/response` instead. If they whitelisted something else that you cannot change, copy it into `CCAVENUE_REDIRECT_URL` and `CCAVENUE_CANCEL_URL` in `server/.env` so what you send matches it exactly.

Run the logic tests any time with `npm run test:server` (they use a stand-in database, so they need no MySQL).

## 1a. "Something went wrong while processing your request" on the CCAvenue page
CCAvenue shows that page when it rejected the payment request. Work through this list in order:

1. **Whitelisted URL does not match.** The most common cause. See "Whitelist the right URL" above.
2. **Merchant ID has letters.** It must be `3844979`, not `inf_3844979`. Check `CCAVENUE_MERCHANT_ID` in `server/.env`.
3. **Keys from the wrong environment.** The access code and working key from the live dashboard only work with `CCAVENUE_MODE=live`, and test keys only with `test`.
4. **Encryption mode.** If the account uses the AES-256 kit, set `CCAVENUE_ENCRYPTION=aes256` (and vice versa). A wrong mode means CCAvenue cannot even read the request (the error page then shows no order id).
5. Ask CCAvenue support (Mayur) for the exact reason: give them the order id from the log file and the date/time. They can see the rejection reason on their side.

**Status check answers "Internal Server Error" (HTTP 500).** The payment succeeds but the site stays on "Confirming your payment..." because the server-side status check fails. This is CCAvenue's own status service crashing, not the request format (the same keys encrypt and decrypt the payment itself both ways). Their test status service (apitest.ccavenue.com) is not provisioned for every account. First try pointing only the status check at the live service: set `CCAVENUE_STATUS_API_URL=https://api.ccavenue.com/apis/servlet/DoWebTrans` in `server/.env`, restart, and run the order-check command on the stuck order - if the live service knows the order, the order is reconciled (marked paid, confirmations sent). If the live service also errors, only CCAvenue can fix it: ask them to enable the Order Status API for the merchant id and to confirm the whitelisted IP. At go-live (`CCAVENUE_MODE=live`) everything uses the live service and the override is not needed.

**Payment log.** Every payment request, response and error is appended to `server/logs/ccavenue.log` (one JSON line per event, newest at the bottom; open in Notepad). The `startup` line records exactly which URLs, mode, encryption and merchant id will be sent; the `request` line records what was sent for each order; `response`, `settle` and `status_api` lines record what CCAvenue answered, including `failure_message` and `status_message`. The same events are in the `payment_events` table in phpMyAdmin. Send this file when reporting a problem. It never contains the working key, the access code or card data.

**Slow confirmations.** CCAvenue can take up to ~15 minutes to flip an order to Shipped. The server re-checks pending orders with CCAvenue every 2 minutes in the background (no customer action needed) and keeps the seat reserved for VERIFY_HOLD_MINUTES (45 by default); the moment CCAvenue answers Success/Shipped the order is marked paid and the confirmations go out. The payment status page keeps checking for about 15 minutes and tells the student not to pay again. If the status service is down (like the HTTP 500 problem), the re-checks simply keep trying until it recovers.

**Ask CCAvenue about a stuck order, and fix it.** To check whether CCAvenue ever accepted an order (a "No record found" answer means the request was rejected before any payment page):

```
curl -H "Authorization: Bearer YOUR_ADMIN_TOKEN" http://localhost:5173/api/admin/order-check/FH-ORDER-ID
```

If CCAvenue confirms the payment (same checks as the automatic verification), an unpaid order is marked paid and the enrolment confirmation goes out - the reply then contains `"reconciled": true`. Use this to recover orders stuck on "Confirming your payment..." after a status API problem (for example before the IP whitelist was active). The answer is also appended to the log file.

Note: when the payment request itself is rejected, CCAvenue shows the error in the student's browser and contacts this server only through the redirect URL - so for that failure the reason lives on CCAvenue's side. The log proves exactly what was sent, and the order-check above shows whether CCAvenue recorded the order at all.

## 1b. Enrolment confirmations (v16)
After a payment is verified, the server sends the student a confirmation and records the result on the registration (`confirmation_channel`, `confirmation_sent_at`, `confirmation_error`) and in the log file (`confirmation` event).

- **Email** works as soon as the `SMTP_*` values are set (any mailbox: a Google Workspace app password for info@florianhurelhaircouture.com, or a Hostinger mailbox). The email is a branded card in the academy's black-and-gold style with the real course name, batch dates, timing, fee paid and order number. `SUPPORT_EMAIL`, `SUPPORT_PHONE` and `VENUE_ADDRESS` appear in it; anything left empty shows a `[TO CONFIRM]` note instead of an invented value.
- **WhatsApp** goes through Interakt (the company's verified WhatsApp Business API). First create a Utility template in Interakt (template list > New), get it approved by Meta, with body variables in this exact order: `{{1}}` student name, `{{2}}` course name, `{{3}}` batch dates, `{{4}}` order id, `{{5}}` amount paid. Then set `INTERAKT_API_KEY` and `INTERAKT_TEMPLATE_NAME` (the template's code name from its Interakt URL). Each send uses Interakt credits. Delivery/read status shows in the Interakt dashboard.
- Both are optional and independent: whichever is configured is used, and a failed send never affects the payment.

## 2. Going live
Only `.env` values change. No code changes.
- `DB_HOST` and `DB_NAME`, `DB_USER`, `DB_PASSWORD`: from Hostinger hPanel > Databases > MySQL Databases (host is usually `localhost` when the Node app runs on the same Hostinger account).
- `CCAVENUE_MODE=live` and the **live** merchant id, access code and working key. Add your live domain to the IPs/domains CCAvenue whitelists.
- `PUBLIC_URL=https://your-real-domain`
- `ENABLE_TEST_COURSE=false`
- Fill every `[TO CONFIRM]` in `src/data/legal-config.ts`, then `npm run build`. CCAvenue reviews the Privacy, Terms and Refund pages.
- Set real batches in `server/data/batches.json` (`courseNumber`, `seats`, `enabled: true`).

## 3. Hostinger hosting
Node.js apps need a Hostinger plan that includes Node.js hosting (Business or Cloud web hosting, or a VPS). Plain single/Premium shared hosting runs PHP only and cannot run this API. In hPanel add a Node.js web app, set the startup file to `server/src/server.js`, run `npm install` inside `server`, put the `.env` values in the app's environment settings (or a `server/.env` file), and upload the `dist` folder from `npm run build` next to it (the server serves it). Confirm your plan's Node support in hPanel before relying on it.

## 4. Upgrading an existing database to v16
Run `server/migrate-v16.sql` once in phpMyAdmin (SQL tab) on the academy database. It adds the new columns (customer snapshot, attempt number, failure message, gateway environment, click ids, confirmation tracking, updated_at) and indexes, and backfills them for existing rows. No existing data is changed or deleted. From v16 all date/time values are UTC (add 5:30 to read as India time); older rows may mix server-local and UTC values - treat pre-v16 times as approximate.

## 5. Not done yet
- The order-status verification now follows CCAvenue's official Order Status document; confirm its response fields on the first real Rs 1 payment (especially with `CCAVENUE_ENCRYPTION=aes256`).
- Zenoti: `server/src/zenoti.js` is a placeholder until Zenoti confirms the workshop setup, seat hold and payment posting.
- WhatsApp confirmation needs the approved Interakt template (see 1b).
- Refund processing is manual in the CCAvenue dashboard.


## Updating from v21 to v22
1. Copy your existing `server/.env` into the new folder. Add the new lines from `server/.env.example` (ALERT_EMAIL, BATCH_DATES_FALLBACK, etc). Set a NEW strong ADMIN_TOKEN, fill SUPPORT_EMAIL and SUPPORT_PHONE.
2. In phpMyAdmin > your database > SQL, paste `server/migrate-v22.sql` and run it once (re-runnable, deletes nothing). The server will not start until this is done.
3. `npm run install:all`, then `npm run dev:all`.

## v23 notes

- **Validation (browser and server, same rules).** Name: letters, spaces, . ' - only (no digits). Email: normal address, digits, dots and + allowed. Phone: Indian mobile, 10 digits starting 6-9 (+91, 91 or 0 in front is accepted and stored as +91XXXXXXXXXX). All database writes use parameter placeholders, so form text can never become SQL.
- **Enquiry email.** `/api/enquiries` saves the enquiry, then emails it to ENQUIRY_EMAIL (else ALERT_EMAIL, else SUPPORT_EMAIL). Needs SMTP_* set. If the email fails the enquiry is still saved, and the website falls back to FormSubmit.
- **Sample batches.** `server/data/batches.json` holds 7 sample batches flagged `"placeholder": true` (dates and seats are samples). In live mode they are NOT sold. Replace with real dates and seats and remove the flag.
- **Brochure PDF.** `public/FH-Academy-2027-Brochure.pdf` is built from the flipbook pages. Replace the file (same name) with the original PDF when available.

## v24 notes

- The Enrol page was rebuilt to the Academy's design mock-ups: batch cards with filters and month headings, a live booking summary, a review step, and a phone layout with a sticky bottom bar.
- `/api/batches` now also returns `capacity` (seats per batch) and `holdMinutes` (SEAT_HOLD_MINUTES, default 20). The page shows the hold time only as a note: the hold really starts when the student clicks Pay.
- Course groupings for the filter chips, and the one "signature" card, are set in `src/data/enrol-config.ts`.

## v24 - GST on top (5%)
- GST is added on top of the listed price. The server alone works out fee, GST and total (server/src/catalogue.js `pricing`). Example: Rs 30,000 course = Rs 1,500 GST = Rs 31,500 charged.
- The total is what goes to CCAvenue, what the amount checks compare against, and what the email, WhatsApp message and result page show.
- Test courses (Rs 1 and Rs 10) carry no GST, so test payments stay Rs 1 and Rs 10.
- Run server/migrate-v24.sql once on the existing database (adds fee_inr and gst_inr). Untested on a real MariaDB. Older orders keep empty fee/GST columns.
- The legal pages still have a "GST note" placeholder (legal-config.ts) until the GSTIN is supplied.
