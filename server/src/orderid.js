'use strict';
// Order id format requested by Krishna: FHACADEMY + DDMM (today, IST) + 5 random letters/digits,
// e.g. FHACADEMY0211X7K2P. Ambiguous characters (I, O, 0, 1) are left out so the id is easy to
// read out on a call. Uniqueness is enforced by the registrations.order_id UNIQUE key; the app
// retries with a fresh id on the rare duplicate.
const crypto = require('crypto');
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const istParts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit' });

function newOrderId(randomInt = (n) => crypto.randomInt(n)) {
  const parts = Object.fromEntries(istParts.formatToParts(new Date()).map((p) => [p.type, p.value]));
  let tail = '';
  for (let i = 0; i < 5; i++) tail += ALPHABET[randomInt(ALPHABET.length)];
  return `FHACADEMY${parts.day}${parts.month}${tail}`;
}
module.exports = { newOrderId, ALPHABET };
