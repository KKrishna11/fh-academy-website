'use strict';
// Zenoti integration point. NOT ACTIVE until Zenoti confirms API access and the workshop setup.
// Steps 3 and 6 of the flow depend on their answers (seat hold or unpaid registration, invoice, custom payment type).
// When ready, implement the two functions below using ZENOTI_BASE_URL and ZENOTI_API_KEY (server-side only).
// They must be idempotent: the server may call them again after a failure.
const enabled = () => Boolean(process.env.ZENOTI_BASE_URL && process.env.ZENOTI_API_KEY);

/** Find or create the guest in Zenoti. Return { guestId }. */
async function upsertGuest(/* customer */) { throw new Error('zenoti_not_configured'); }

/** Register the guest into the workshop (all 3 sessions) and post the CCAvenue payment on the invoice.
 *  Return { registrationId, invoiceId }. */
async function registerAndRecordPayment(/* customer, registration, batch */) { throw new Error('zenoti_not_configured'); }

module.exports = { enabled, upsertGuest, registerAndRecordPayment };
