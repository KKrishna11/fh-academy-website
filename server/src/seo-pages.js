'use strict';
/*
 * v32 - SEO page shells (10 November 2026).
 *
 * Every public page gets its real title, description, canonical URL, og tags
 * (with an absolute og:image) and its real text in the RAW HTML the server
 * sends, so crawlers that never run JavaScript can still read the site.
 * React replaces this block when the app loads, exactly as it replaces the
 * empty <div id="root"></div> today - visitors see no difference.
 *
 * All wording below is copied from the site itself (the same text the React
 * pages render). If you edit a page's text, edit it here too.
 */

const OG_IMAGE = '/og-image.jpg';

const STYLE = `<style>
#seo-pre{background:#0b0b0b;color:#f0e7d6;font-family:Georgia,'Times New Roman',serif;line-height:1.65;padding:3rem 1.25rem}
#seo-pre .seo-in{max-width:44rem;margin:0 auto}
#seo-pre h1{font-size:1.9rem;line-height:1.25;margin:0 0 1rem}
#seo-pre h2{font-size:1.25rem;margin:2rem 0 .5rem}
#seo-pre p,#seo-pre li{font-size:1rem;margin:.4rem 0}
#seo-pre ul{padding-left:1.25rem}
#seo-pre a{color:#f0e7d6}
#seo-pre .seo-fine{font-size:.85rem;opacity:.75;margin-top:2.5rem}
</style>`;

const wrap = (inner) => `${STYLE}<div id="seo-pre"><div class="seo-in">${inner}</div></div>`;

const COURSES = [
  { name: 'Salon Intensive Cut & Colour', duration: '3 days', price: '₹30,000', about: 'A focused programme for working hairdressers who want to sharpen cutting and colouring in one stretch. Precise, repeatable cutting methods and a solid grasp of colour, practised on models every day.' },
  { name: 'Express Colour', duration: '3 days', price: '₹25,000', about: 'A short, fast course on colour that works in a busy salon. Quick highlighting and balayage methods that give natural depth and a soft blend without long appointments.' },
  { name: 'Texture / Updos', duration: '3 days', price: '₹20,000', about: 'Work confidently with wavy and curly hair, and finish it as an updo. Learn how texture changes cutting, balance and shape, and how to section, pin and finish an updo that respects natural movement.' },
  { name: 'Photographic / Editorial with Florian Hurel', duration: '2 days', price: '₹2,50,000', about: 'Learn how hair is created for the camera. See how a look is planned and styled for a shoot, how to work with a team on set, and how salon skills adapt to images. You finish with a photograph of your own work.' },
  { name: 'Collection by FH Team', duration: '3 days', price: '₹75,000', about: "A first look at the Academy's newest work. The creative team presents the season's cut and colour ideas on models, explains the thinking behind them, and guides you through trying the techniques." },
  { name: 'Barbering', duration: '3 days', price: '₹25,000', about: "Modern barbering that gives short hair, fades and finishing the same care as long hair. Blend with clippers and scissors, shape for each client's head and hair type, and finish with a clean, confident style." },
  { name: 'Self Grooming Class', duration: '3 days', price: '₹10,000', about: 'A practical class on personal grooming and presentation. Learn what suits your face shape, hair, skin and style, and how to keep a clean, polished look every day, with hands-on guidance from the Academy team.' },
];

const FAQ = [
  ['How long are the courses?', 'Every course runs three days, hands-on, with daily model work.'],
  ['When are the 2027 dates?', 'Dates for the 2027 collection are confirmed by the Academy at enrolment.'],
  ['Do I need experience?', 'It depends on the course. Salon Intensive Cut & Colour is for qualified or experienced hairdressers. Barbering is open to all experience levels. The Self Grooming Class is open to everyone and needs no experience. Entry requirements are listed with each course.'],
  ['How much do the courses cost?', 'Prices run from ₹10,000 for the Self Grooming Class to ₹2,50,000 for Photographic / Editorial with Florian Hurel. Each course price is listed in the courses section.'],
  ['Which course is right for me?', 'Read the seven course descriptions in the courses section, then send an enquiry. The Academy team replies with dates and recommends the right course for your experience and goals.'],
  ['How do I enquire?', 'Use the enquiry form below. It is sent to the Florian Hurel Hair Couture & Spa team, who reply with dates and next steps.'],
];

const courseList = COURSES.map(
  (c) => `<li><strong>${c.name}</strong> - ${c.duration} - ${c.price}. ${c.about}</li>`
).join('\n');

const faqList = FAQ.map(([q, a]) => `<h2>${q}</h2><p>${a}</p>`).join('\n');

// Legal facts (from src/data/legal-config.ts, confirmed by the business on 10 November 2026).
const L = {
  brand: 'Florian Hurel Academy',
  parent: 'Florian Hurel Hair Couture & Spa',
  legalEntity: 'FLORIAN HUREL SALONS PRIVATE LIMITED',
  address: 'Jay Villa, Next to Asha Parekh Hospital, Santacruz West, Mumbai, Maharashtra 400052, India',
  email: 'legal@florianhurelhaircouture.com',
  phone: '+91 81081 12444',
  gstNote: 'Course fees do not include GST. 18% GST is added at checkout. GSTIN: 27AAFCF5192AIZT.',
  refundRule: 'We follow a strict no-refund policy. Once a batch is booked and paid for, the fee is not refunded and the booking cannot be cancelled.',
  transferRule: 'Bookings cannot be moved or transferred to another batch, so please choose your batch dates carefully before paying.',
  academyCancelRule: 'If the Academy cancels or reschedules a batch, we will inform you and reschedule the course to new dates. Your enrolment is carried over to the rescheduled dates.',
  grievanceName: 'academy@florianhurelhaircouture.com',
  jurisdiction: 'Mumbai',
  updated: '10 November 2026',
};

const PAGES = {
  '/': {
    title: 'Florian Hurel Academy 2027 | Seven hands-on hair courses',
    description: 'Seven hands-on courses in cutting, colour, texture, editorial work and barbering, taught by the creative team of Florian Hurel Hair Couture & Spa.',
    html: wrap(`
<h1>Where technique becomes artistry.</h1>
<p>Seven hands-on courses in cutting, colour, texture, editorial work and barbering, taught in small groups by the creative team of Florian Hurel Hair Couture &amp; Spa.</p>
<h2>An education in precision, artistry and couture discipline</h2>
<p>The Florian Hurel Academy distils years of session, salon and editorial work into seven compact courses for 2027. Small groups, models every day, and direct time with the creative team behind the collections.</p>
<ul>
<li><strong>Hands-on</strong> Demonstrations each morning, guided practice on models every day.</li>
<li><strong>Small groups</strong> Direct time with the educators, with room for questions throughout.</li>
<li><strong>Salon-first</strong> Techniques chosen to carry straight back to the salon floor.</li>
</ul>
<h2>Founder &amp; Creative Director</h2>
<p>Celebrity hairstylist and founder of Florian Hurel Hair Couture &amp; Spa, with ateliers across Mumbai, Pune, Ahmedabad and Hyderabad. The Academy is where his session, salon and editorial practice is passed on, course by course, to the next generation of hair professionals.</p>
<p><em>"Beauty is not a transaction, but a transformation, composed one visit at a time."</em></p>
<h2>Courses</h2>
<ul>
${courseList}
</ul>
<h2>Three days. Models daily.</h2>
<p>The same format runs across the collection: watch it done, do it yourself, refine it with the team.</p>
<h2>Questions, answered</h2>
${faqList}
<h2>Begin your 2027.</h2>
<p>Tell us which course interests you and how to reach you. The Academy team replies with dates and next steps, and helps you choose the right course for your experience. Email <a href="mailto:info@florianhurelhaircouture.com">info@florianhurelhaircouture.com</a>, or find us on Instagram <a href="https://www.instagram.com/florianhurelhaircoutureandspa">@florianhurelhaircoutureandspa</a> and at <a href="https://florianhurelhaircouture.com">florianhurelhaircouture.com</a>.</p>
<p class="seo-fine">© 2027 Florian Hurel Academy · <a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms &amp; Conditions</a> · <a href="/refund">Refund Policy</a></p>`),
  },

  '/enrol': {
    title: 'Enrol | Florian Hurel Academy',
    description: 'Choose your batch and enrol in a Florian Hurel Academy course.',
    html: wrap(`
<h1>Enrol in a batch</h1>
<p>No batches are open for booking right now. Please <a href="/#enquire">send us an enquiry</a> and we will tell you the next dates. Dates to be announced.</p>
<p>Each course runs as a batch of 3 consecutive days, from 10:00 AM to 5:00 PM each day. One payment books the whole batch. Every course includes a Florian Hurel Academy certificate. ${L.gstNote}</p>
<h2>Courses</h2>
<ul>
${courseList}
</ul>
<p class="seo-fine">© 2027 Florian Hurel Academy · <a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms &amp; Conditions</a> · <a href="/refund">Refund Policy</a></p>`),
  },

  '/payment/result': {
    title: 'Payment status | Florian Hurel Academy',
    description: 'Status of your Academy enrolment payment.',
    html: wrap(`
<h1>Payment status</h1>
<p>This page shows the status of your Academy enrolment payment. If anything is unclear, email <a href="mailto:${L.email}">${L.email}</a> with your order number.</p>
<p class="seo-fine">© 2027 Florian Hurel Academy</p>`),
  },

  '/brochure': {
    title: 'The 2027 brochure | Florian Hurel Academy',
    description: 'Read the Florian Hurel Academy 2027 course reference page by page: all seven courses, durations and prices.',
    html: wrap(`
<h1>The 2027 brochure - ten pages, cover to cover</h1>
<p>Read the Florian Hurel Academy 2027 course reference page by page: all seven courses, durations and prices.</p>
<p><a href="/FH-Academy-2027-Brochure.pdf">Download brochure (PDF)</a></p>
<ul>
${courseList}
</ul>
<p class="seo-fine">© 2027 Florian Hurel Academy</p>`),
  },

  '/privacy': {
    title: 'Privacy Policy | Florian Hurel Academy',
    description: 'How Florian Hurel Academy collects, uses and protects your personal information.',
    html: wrap(`
<h1>Privacy Policy</h1>
<p class="seo-fine">Last updated ${L.updated}</p>
<p>This policy explains what ${L.brand}, the education arm of ${L.parent} (${L.legalEntity}), does with your personal information when you use this website, send an enquiry or enrol in a course.</p>
<h2>What we collect</h2>
<ul>
<li>Details you give us: name, email, phone or WhatsApp number, city, the course you are interested in, your experience level and any message you write.</li>
<li>Enrolment details: the course and batch you booked, the amount, and payment references (order number, payment ID and bank reference) from our payment gateway.</li>
<li>How you found us: the page you landed on, the website that referred you and campaign tags in the link (for example utm_source), so we know which advertising and search work.</li>
</ul>
<p>We never see or store your card, UPI or bank login details. Payments are taken on the hosted page of our payment gateway, CCAvenue, which is responsible for that information.</p>
<h2>Why we use it</h2>
<ul>
<li>To answer your enquiry and tell you about dates and next steps.</li>
<li>To process your enrolment, take payment, confirm your seat and keep records of your registration.</li>
<li>To contact you about courses and Academy news, because you agreed to this when you submitted the form. You can ask us to stop at any time.</li>
<li>To understand which marketing works and to improve the website.</li>
</ul>
<h2>Who we share it with</h2>
<ul>
<li>CCAvenue, to process your payment.</li>
<li>Zenoti, the software ${L.parent} uses to manage bookings and customer records, so your registration is recorded.</li>
<li>Our website hosting and email providers, who handle data only to run the service for us.</li>
<li>Authorities, where the law requires it.</li>
</ul>
<p>We do not sell your personal information.</p>
<h2>Cookies and analytics</h2>
<p>This website may use analytics and advertising tools (such as Google Tag Manager and Meta Pixel) to measure visits and advertising results. They may set cookies. You can block cookies in your browser settings.</p>
<h2>How long we keep it</h2>
<p>We keep enquiry and enrolment records for as long as we need them for the purposes above, and for any period the law requires. ${L.gstNote}</p>
<h2>Your choices</h2>
<p>You can ask to see, correct or delete the information we hold about you, or withdraw your consent to marketing, by writing to <a href="mailto:${L.email}">${L.email}</a>. We will reply within a reasonable time.</p>
<h2>Security</h2>
<p>We use encrypted connections, restrict access to our records and keep payment secrets on the server only. No online system is perfectly secure, so we cannot promise absolute security.</p>
<h2>Contact</h2>
<p>${L.legalEntity}<br>${L.address}<br>Email: <a href="mailto:${L.email}">${L.email}</a><br>Phone: ${L.phone}<br>Complaints: <a href="mailto:${L.grievanceName}">${L.grievanceName}</a></p>`),
  },

  '/terms': {
    title: 'Terms & Conditions | Florian Hurel Academy',
    description: 'Terms for enrolling in Florian Hurel Academy courses.',
    html: wrap(`
<h1>Terms &amp; Conditions</h1>
<p class="seo-fine">Last updated ${L.updated}</p>
<p>These terms apply when you enrol in a course from ${L.brand} (${L.legalEntity}, part of ${L.parent}). By paying for a course you accept them.</p>
<h2>Courses and batches</h2>
<ul>
<li>Each course runs as a batch of 3 consecutive days, from 10:00 AM to 5:00 PM each day. One payment books all 3 days of the batch.</li>
<li>Course names, fees and dates are those shown on the enrolment page when you pay. Seats are limited and are confirmed only after payment succeeds.</li>
<li>Fees are in Indian rupees. ${L.gstNote}</li>
</ul>
<h2>Enrolling and paying</h2>
<ul>
<li>Payment is made online through CCAvenue. Your seat is held for a short time while you pay and released if payment is not completed.</li>
<li>Your enrolment is confirmed when you see the confirmation page and receive our confirmation. If money was deducted but you did not get a confirmation, write to us with your order number.</li>
<li>You must give correct details. We may cancel an enrolment made with false information.</li>
</ul>
<h2>Cancellation, refunds and changes</h2>
<p>Please read our <a href="/refund">Cancellation &amp; Refund Policy</a>.</p>
<h2>Attending the course</h2>
<ul>
<li>Please arrive on time and follow the instructions of the trainers and the salon rules.</li>
<li>Some courses are meant for qualified or experienced hairdressers, as stated on the course page. It is your responsibility to check the course suits you.</li>
<li>Course materials, techniques and photographs are the property of the Academy and its trainers and may not be copied or sold.</li>
<li>We may take photographs or video during classes for the Academy's use. Tell us at enrolment if you do not want to appear.</li>
</ul>
<h2>Changes by the Academy</h2>
<p>${L.academyCancelRule}</p>
<h2>Liability</h2>
<p>We do our best to run each course as described. To the extent the law allows, our liability for any claim about a course is limited to the fee you paid for it.</p>
<h2>Governing law</h2>
<p>These terms are governed by the laws of India. The courts at ${L.jurisdiction} have jurisdiction.</p>
<h2>Contact</h2>
<p>${L.address}<br>Email: <a href="mailto:${L.email}">${L.email}</a><br>Phone: ${L.phone}</p>`),
  },

  '/refund': {
    title: 'Cancellation & Refund Policy | Florian Hurel Academy',
    description: 'How cancellations, batch changes and refunds work at Florian Hurel Academy.',
    html: wrap(`
<h1>Cancellation &amp; Refund Policy</h1>
<p class="seo-fine">Last updated ${L.updated}</p>
<h2>Cancelling your enrolment</h2>
<p>${L.refundRule}</p>
<h2>Moving to another batch</h2>
<p>${L.transferRule}</p>
<h2>If the Academy cancels or reschedules</h2>
<p>${L.academyCancelRule}</p>
<h2>Payment failed or charged twice</h2>
<p>If your payment failed but money left your account, it is normally returned automatically by your bank or the payment gateway. If you were charged but have no confirmation, or were charged twice, email <a href="mailto:${L.email}">${L.email}</a> with your order number and we will check and correct it.</p>
<h2>Contact</h2>
<p>Email: <a href="mailto:${L.email}">${L.email}</a><br>Phone: ${L.phone}</p>`),
  },
};

const NOT_FOUND = {
  title: 'Page not found | Florian Hurel Academy',
  description: 'This page does not exist.',
  html: wrap(`
<h1>Page not found</h1>
<p>The page you asked for does not exist. <a href="/">Back to Florian Hurel Academy</a>.</p>`),
};

/** Normalise a request path to a known page, or null when it is not a public page. */
function forPath(reqPath) {
  let p = String(reqPath || '/');
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
  return Object.prototype.hasOwnProperty.call(PAGES, p) ? { path: p, ...PAGES[p] } : null;
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Put the page's own title, description, canonical, og tags (absolute og:image)
 * and crawlable text into the built index.html. page === null renders the 404 shell.
 */
function render(indexHtml, page, publicUrl) {
  const base = String(publicUrl || '').replace(/\/$/, '');
  const p = page || { path: '/', ...NOT_FOUND };
  let html = String(indexHtml);
  const put = (re, tag) => { if (re.test(html)) html = html.replace(re, tag); else html = html.replace('</head>', tag + '\n</head>'); };
  put(/<title>[\s\S]*?<\/title>/, `<title>${esc(p.title)}</title>`);
  put(/<meta name="description" content="[^"]*" ?\/?>/, `<meta name="description" content="${esc(p.description)}" />`);
  if (!page) put(/<meta name="robots" content="[^"]*" ?\/?>/, '<meta name="robots" content="noindex, follow" />');
  put(/<meta property="og:title" content="[^"]*" ?\/?>/, `<meta property="og:title" content="${esc(p.title)}" />`);
  put(/<meta property="og:description" content="[^"]*" ?\/?>/, `<meta property="og:description" content="${esc(p.description)}" />`);
  put(/<meta property="og:image" content="[^"]*" ?\/?>/, `<meta property="og:image" content="${esc(base + OG_IMAGE)}" />`);
  put(/<link rel="canonical" href="[^"]*" ?\/?>/, `<link rel="canonical" href="${esc(base + p.path)}" />`);
  put(/<meta property="og:url" content="[^"]*" ?\/?>/, `<meta property="og:url" content="${esc(base + p.path)}" />`);
  html = html.replace('<div id="root"></div>', `<div id="root">${p.html}</div>`);
  return html;
}

module.exports = { forPath, render };
