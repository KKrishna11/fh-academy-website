# Florian Hurel Hair Academy 2027
React + TypeScript + Vite. Pages: / (single long page with anchors), /brochure, /enrol, /payment/result.

## v25 - Enrol blank-page fix (5 Nov 2026)

- FIXED (the reported bug): on any static host that answers unknown paths with the site's own
  index.html and HTTP 200 (the hosted preview works this way), the Enrol page crashed to a fully
  blank page: /api/batches returned HTML, the page mistook it for data and broke while rendering.
  API answers are now accepted only when they are real JSON of the right shape; anything else shows
  a clear "could not load the batches" message with an enquiry link - never a white page.
- Added an error boundary: if anything ever crashes while rendering, visitors see a branded
  "Something went wrong" message with a reload and the academy email - never a white page.
- FIXED (mobile): on step 2 the fixed bottom Pay bar could cover the consent checkbox, so tapping
  it did nothing. The page now always leaves room above the bar.
- FIXED (mobile): the consent label both wrapped and pointed at its checkbox, which double-toggles
  on some touch browsers - the tap now reliably checks the box.
- Non-JSON or unreachable API during payment now says "We could not reach the server" instead of a
  generic failure, and specific server answers (already enrolled, batch full, duplicate attempt)
  show their proper messages again.
- New preview build: `npm run build:demo` creates dist-demo/ - the same site, except the Enrol page
  falls back to the sample batches in public/demo-batches.json when no backend answers, so the
  hosted preview can be clicked through end to end. It never charges or saves anything and says so
  on the page. Do not deploy dist-demo/ as the real site.
- Verified end to end locally (real server, simulated CCAvenue): choose batch -> details -> review
  -> CCAvenue checkout -> paid callback -> server-side verification -> "You are in." page; plus
  duplicate-enrolment blocking, invalid-phone validation, and the full mobile flow.


- npm install, npm run dev (local), npm run build (production, dist/).
- ready-to-upload/ is the prebuilt site: upload its contents to the web root of your host (Netlify, Cloudflare Pages, Vercel, cPanel). Serve at the domain root with SPA fallback.
- IMPORTANT before upload: public/sitemap.xml and public/robots.txt ship with the
  placeholder `YOUR-DOMAIN` - they are templates, not ready SEO files. Either replace
  `YOUR-DOMAIN` with your real domain (and set VITE_SITE_URL in .env, then rebuild),
  or do not upload those two files yet. Uploading them unchanged points search
  engines at a domain that does not exist.
- Enquiries go to info@florianhurelhaircouture.com via FormSubmit. After the first live submission, click the activation email.

## Analytics: Google Tag Manager + Meta Pixel

Both trackers are pre-placed in `index.html` as INACTIVE demo code: with the demo
IDs in place they run nothing, load nothing and contact no server, so the site can
be deployed as-is with zero junk tracking. They activate only when you put in your
real IDs.

1. Google Tag Manager
   - In the `<head>` of `index.html`, block `ANALYTICS: GOOGLE TAG MANAGER (INACTIVE DEMO)`:
     replace `GTM-XXXXXXX` in the `var GTM_ID = ...` line with your real container ID
     (looks like `GTM-ABC1234`). The snippet activates itself.
   - Then in the `<body>`, find the `Google Tag Manager (noscript)` comment, remove the
     outer comment markers around its `<noscript>` line and replace `GTM-XXXXXXX` there too.
2. Meta Pixel
   - In the `<head>`, block `ANALYTICS: META PIXEL (INACTIVE DEMO)`: replace
     `0000000000000000` in the `var META_PIXEL_ID = ...` line with your real Pixel ID
     (a long number). The snippet activates itself.
   - Then in the `<body>`, find the `Meta Pixel (noscript)` comment, remove the outer
     comment markers around its `<noscript>` line and replace `0000000000000000` there too.
3. Rebuild (`npm run build`) and re-upload `ready-to-upload/`, or edit the built
   `ready-to-upload/index.html` the same way if you deploy the prebuilt folder.
4. Verify after deploying: GTM Preview mode (Tag Assistant) should connect, and the
   Meta Pixel Helper Chrome extension should show your Pixel firing PageView.

Notes:
- This is a single-page app. If you track page views per section in GA4/GTM, use GTM's built-in "History Change" trigger - normal GTM/GA4 setups catch SPA route changes with it.
- Enquiry-form conversion events are not wired to the pixel. If you want a Lead event on enquiry submit, ask and it can be added to `src/sections/Enquire.tsx`.

## SEO

- Page titles, descriptions, Open Graph and canonical tags: set per page in `src/pages/Landing.tsx` and `src/pages/Brochure.tsx` (via `src/lib/seo.ts`); base tags in `index.html`. Canonical/OG URLs activate once `VITE_SITE_URL` is set.
- Structured data (schema.org JSON-LD): Organization in `index.html`; EducationalOrganization, the 7-course ItemList and the FAQPage schema in `src/pages/Landing.tsx` (`LANDING_LD`). Validate after launch with https://search.google.com/test/rich-results and https://validator.schema.org.
- `public/sitemap.xml` and `public/robots.txt`: PLACEHOLDER templates. Replace `YOUR-DOMAIN` with the real domain before deploying (or leave them out of the upload), then submit the sitemap in Google Search Console.
- Ranking note: this gives the site a clean technical SEO foundation. Google ranking itself depends on content, links and time - no one can guarantee a top position.

Docs: docs/ARCHITECTURE.md, docs/SECURITY.md, docs/PAYMENTS.md
