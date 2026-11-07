'use strict';
// Payment audit log: appends one JSON line per event to a plain text file that can be opened in
// Notepad and sent over WhatsApp when CCAvenue fails. Never logs the working key or access code.
// CCAvenue never sends card numbers in its responses; events are allow-listed in app.js anyway.
const fs = require('fs');
const path = require('path');

function createLogger(file) {
  if (!file) return () => {};
  let dirReady = false;
  return (event, data) => {
    try {
      if (!dirReady) { fs.mkdirSync(path.dirname(file), { recursive: true }); dirReady = true; }
      fs.appendFileSync(file, JSON.stringify({ at: new Date().toISOString(), event, ...data }) + '\n');
    } catch { /* logging must never break a payment */ }
  };
}
module.exports = { createLogger };
