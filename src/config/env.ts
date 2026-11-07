// Public (non-secret) configuration only. Anything here ships to the browser.
// NEVER put API secrets, gateway keys (secret key / key secret) or webhook secrets in this app.
// Secrets belong on a server (see docs/PAYMENTS.md).

type ViteEnv = { VITE_SITE_URL?: string; VITE_API_BASE?: string; VITE_DEMO_PREVIEW?: string };
const env: ViteEnv = (() => {
    try { return ((import.meta as unknown as { env?: ViteEnv }).env) ?? {}; } catch { return {}; }
})();

/** Public site origin used for canonical/OG tags, e.g. https://academy.example.com (no trailing slash). */
export const SITE_URL: string = (env.VITE_SITE_URL ?? '').replace(/\/$/, '');

/** Where enquiries are delivered. Confirmed by the owner: the Florian Hurel Hair Couture & Spa info inbox. */
export const ENQUIRY_EMAIL = 'info@florianhurelhaircouture.com';

/** No-backend delivery service (FormSubmit). Replace with your own API endpoint when you add a backend. */
export const ENQUIRY_ENDPOINT = `https://formsubmit.co/ajax/${ENQUIRY_EMAIL}`;

/** Flip to true only once a server-side checkout endpoint exists. See docs/PAYMENTS.md. */
export const PAYMENTS_ENABLED = true;

/** True ONLY in the special preview build (npm run build:demo). Never set on the real site: it lets the
 *  Enrol page fall back to sample batches (public/demo-batches.json) when no backend answers, so the
 *  hosted preview can be clicked through without charging or saving anything. */
export const DEMO_PREVIEW: boolean = env.VITE_DEMO_PREVIEW === 'true';

/** Backend API path. Same origin in production (/api). In local dev, Vite proxies /api to the Node server. */
export const API_BASE: string = (env.VITE_API_BASE ?? '/api').replace(/\/$/, '');
