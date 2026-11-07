# Payments (CCAvenue) and enrolment backend

React site (this folder) + Node/Express API (`server/`) + MySQL. The API never exposes secrets to the browser.

## Flow
1. `/enrol` loads batches from `GET /api/batches` (seats left come from the database).
2. Student fills name, phone, email and ticks the consent box. Browser calls `POST /api/checkout` with only the batch id and details. The server looks up the price, holds a seat for `SEAT_HOLD_MINUTES`, saves the customer and a pending registration, encrypts the CCAvenue request and returns it.
3. Browser posts the encrypted request to CCAvenue's hosted page. Card details never touch this site.
4. CCAvenue posts the result to `POST /api/ccavenue/response`. The server decrypts it, checks the amount matches our record, then asks CCAvenue's order status API to confirm. Only then is the registration marked paid.
5. The student lands on `/payment/result`, which shows the real status from our database.
6. Paid registrations are handed to Zenoti (`server/src/zenoti.js`) once that is switched on. A Zenoti failure never undoes the payment: it is flagged `zenoti_sync = failed` for retry.

## What is stored (MySQL, see `server/schema.sql`)
- `customers`: every person, with stage `lead` / `checkout` / `customer`, Zenoti guest id, consent time and text, UTM source/medium/campaign/term/content, landing page, referrer. Enquiry-only people are kept as leads.
- `enquiries`: every enquiry with its course and tracking fields.
- `registrations`: one row per payment attempt: our order id, customer id, course and batch, amount, status, CCAvenue tracking id, bank reference, payment mode, whether the server verified it, Zenoti registration and invoice ids.
- `payment_events`: allow-listed gateway responses for audit. No card data (CCAvenue does not send it, and nothing is stored if it did).

## Rules
- Price is decided on the server (`server/data/catalogue.json`, from the brochure). The browser cannot change it.
- A batch is sold only when it is `enabled` with a course number and seat count in `server/data/batches.json`.
- The Rs 1 test batch shows only when `ENABLE_TEST_COURSE=true`. Turn it off at go-live.
- Export for marketing: `GET /api/admin/export/customers.csv` (also `enquiries.csv`, `registrations.csv`) with header `Authorization: Bearer <ADMIN_TOKEN>`.

## Official CCAvenue kit and documents (v14)
The encryption and request flow follow CCAvenue's official Node.js integration kit (nonseamless / hosted checkout). The kit ships two ciphers. Set `CCAVENUE_ENCRYPTION` in `server/.env` to the one your CCAvenue account uses:
- `aes128`: AES-128-CBC, key = MD5(working key), fixed IV, posts to `/transaction/transaction.do` (kit folder AES-128).
- `aes256`: AES-256-GCM, working key used as the key, random IV, posts to `/gTransaction.do` (kit folder AES-256).
The merchant ID is pre-filled as given. The access code and working key are blank: fill them in `server/.env` only, never in the React app or chat.

The server-side status check follows CCAvenue's official Order Status document (`orderStatusTracker`, POST to `apitest.ccavenue.com` / `api.ccavenue.com` `apis/servlet/DoWebTrans`): `command`, `access_code`, `request_type=JSON` and `response_type=JSON` go plain; the order number goes AES-encrypted in `enc_request`. An outer `status` of `1` means the call failed and `enc_response` is a plain error message (e.g. error 51313 "No record found"). Its best practices are implemented: a unique order id per attempt, a unique `tid`, the order stored before the browser is sent to CCAvenue, and the decrypted reply must match our order id, amount and currency (`order_currncy`, CCAvenue's own spelling) before a payment is confirmed. Node validates CCAvenue's TLS certificate on every call. Still to confirm on the first real Rs 1 payment: the exact response fields for `aes256` and the live environment.


## v22: every payment scenario (what the server does)
| What happens | Result |
|---|---|
| Paid, CCAvenue says Success/Shipped, amount matches | Enrolled. Email + WhatsApp sent. |
| Browser says Success, CCAvenue still says Awaited | Stays "Confirming". Seat held 45 min. Server re-checks every ~2 min and enrols by itself, then sends the confirmation. |
| Student closes the tab / never comes back | No callback arrives. The server still re-checks the order for 3 days and enrols it if CCAvenue shows it paid. |
| Payment fails / bank declines | "Payment failed. You are not enrolled." Seat released. |
| Student cancels on CCAvenue | "Payment cancelled. You are not enrolled." Seat released. |
| Hold (20 min) ran out but money arrives later | If the seat is still free: enrolled. If it was sold to someone else: status refund_due, student told they are NOT enrolled, owner alerted by email to refund. |
| Same person pays twice for one batch (two tabs) | The second payment is refund_due (owner alerted). A new attempt after paying is refused ("already enrolled"). A second click within 90 s is refused. |
| Callback amount differs from the price | Never confirmed. refund_due with reason amount_mismatch, owner alerted. |
| Status reply names another order / currency | Not trusted: stays pending until CCAvenue gives a clear answer. |
| Replayed or repeated callback | Does nothing the second time: no second confirmation, a late Failure cannot undo a paid order. |
| Forged callback | Cannot be built without the working key (encrypted); success is also re-checked with CCAvenue's own status API. |
| Email or WhatsApp fails | Retried automatically every 5 min, up to 5 tries; only the channel that failed is resent. After 5 failures the owner is emailed. Payment is never undone. |
| WhatsApp with no batch dates | Sends BATCH_DATES_FALLBACK ("To be announced"); WhatsApp never gets an empty value. |
| Zenoti fails after payment | Payment stays; flagged zenoti_sync=failed for retry. |

Money cases need a human: look for `status = 'refund_due'` in `registrations` (phpMyAdmin) or the alert email, refund the order in the CCAvenue dashboard, contact the student. Note CCAvenue blocks refunds for 30 minutes after a successful payment (their risk window).

### Dynamic Event Notifications (optional, at go-live)
CCAvenue can push the reconciled status to a URL you register in its dashboard. v22 supports it as a nudge only: the payload is never trusted; the server reads the order number out of it and asks CCAvenue's status API itself. Set `CCAVENUE_EVENT_SECRET` and register `https://YOUR-DOMAIN/api/ccavenue/event/<secret>`. It needs a public https URL, so it cannot be tested on localhost. CCAvenue publishes no payload format for it, which is why nothing in it is relied on.

### Test courses
`ENABLE_TEST_COURSE=true` shows the Rs 1 payment test and the Rs 10 "Barbering (test course)" batch. Their dates in `server/data/batches.json` are placeholders: change them to any future three consecutive days. In live mode the server refuses to start while this is true.
