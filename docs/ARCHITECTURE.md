# Architecture
Stack: React 18, TypeScript, Vite, react-router-dom, hand-written CSS, self-hosted Playfair Display and Montserrat. No CSS framework, no animation library.

src/
- main.tsx, App.tsx: entry and routes (/, /brochure, /find-your-course). Every nav, footer and button link is a real page link (no long in-page jumps), which keeps phones reliable and gives each page its own URL for SEO.
- config/env.ts: public config only (site URL, enquiry endpoint, PAYMENTS_ENABLED)
- data/: courses.ts (the 7 brochure courses, single source of truth), courseFinder.ts (scoring engine), site.ts
- lib/: enquiry.ts (validation + delivery), seo.ts, router.ts, scroll.ts, payments/ (stub)
- components/: Navbar, Footer, FlipBook. sections/: one file per landing section. pages/: Landing, Brochure, FindCourse

Course finder: not a fixed path. Each answer adds or removes points for the 7 courses, then the next question is the unanswered one that best separates the leaders (3 to 5 questions). Edit weights in data/courseFinder.ts.

Build: npm install && npm run build, upload dist/ (or the prebuilt ready-to-upload/). Serve from the domain root with SPA fallback (configs included for Netlify/Cloudflare, Apache, Vercel).
