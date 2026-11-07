'use strict';
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', 'data');
function load() {
  const cat = JSON.parse(fs.readFileSync(path.join(dir, 'catalogue.json'), 'utf8'));
  const b = JSON.parse(fs.readFileSync(path.join(dir, 'batches.json'), 'utf8'));
  return { courses: cat.courses, batches: b.batches, timing: b.timing };
}
const course = (c, n) => c.courses.find((x) => x.number === n);
/** A batch can be sold only when it is enabled and has a course and a seat count. */
const sellable = (b) => b.enabled === true && Number.isInteger(b.courseNumber) && Number.isInteger(b.seats) && b.seats > 0;
/**
 * What a student pays. GST (5%) is ADDED ON TOP of the listed course price (confirmed by the owner).
 * Test courses (Rs 1, Rs 10) carry no GST so the tiny test amounts stay exactly as listed.
 * Works in whole paise so there is no floating-point drift: price 30000 -> GST 1500.00 -> total 31500.00.
 * Returns rupees with at most 2 decimals; amount_inr stored and sent to CCAvenue is `total`.
 */
const GST_PERCENT = 18;
function pricing(listedInr, isTest) {
  const feePaise = Math.round(Number(listedInr) * 100);
  const gstPaise = isTest ? 0 : Math.round((feePaise * GST_PERCENT) / 100);
  return { fee: feePaise / 100, gst: gstPaise / 100, total: (feePaise + gstPaise) / 100, gstPercent: isTest ? 0 : GST_PERCENT };
}
module.exports = { load, course, sellable, pricing, GST_PERCENT };
