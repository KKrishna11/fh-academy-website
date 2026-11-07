// Builds public/demo-batches.json from the server catalogue, for the preview build only (npm run build:demo).
// Same pricing rule as server/src/catalogue.js: 5% GST added on top; test courses carry no GST and are excluded.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cat = JSON.parse(fs.readFileSync(path.join(root, 'server/data/catalogue.json'), 'utf8'));
const bat = JSON.parse(fs.readFileSync(path.join(root, 'server/data/batches.json'), 'utf8'));
const GST_PERCENT = 5;
const pricing = (listed, isTest) => {
    const fee = Math.round(Number(listed) * 100);
    const gst = isTest ? 0 : Math.round((fee * GST_PERCENT) / 100);
    return { fee: fee / 100, gst: gst / 100, total: (fee + gst) / 100, gstPercent: isTest ? 0 : GST_PERCENT };
};
const batches = bat.batches
    .filter((b) => b.enabled === true && !b.test && Number.isInteger(b.seats) && b.seats > 0)
    .map((b) => {
        const c = cat.courses.find((x) => x.number === b.courseNumber);
        if (!c) return null;
        const pr = pricing(c.priceInr, Boolean(c.test));
        return { id: b.id, courseNumber: b.courseNumber, courseName: c.name, priceInr: pr.fee, gstInr: pr.gst, gstPercent: pr.gstPercent, totalInr: pr.total, dates: b.dates, seatsLeft: b.seats, capacity: b.seats, test: false };
    })
    .filter(Boolean);
fs.writeFileSync(path.join(root, 'public/demo-batches.json'), JSON.stringify({ timing: bat.timing, holdMinutes: 0, batches }, null, 2) + '\n');
console.log('demo-batches.json written:', batches.length, 'batches');
