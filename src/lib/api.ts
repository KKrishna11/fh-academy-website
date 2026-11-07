import { API_BASE } from '../config/env';

export type Batch = { id: string; courseNumber: number; courseName: string; priceInr: number; gstInr: number; gstPercent: number; totalInr: number; dates: string[]; seatsLeft: number; capacity?: number; test: boolean };
export type BatchesResponse = { holdMinutes?: number; timing: { start: string; end: string; timezone: string }; batches: Batch[] };
export type OrderInfo = { orderId: string; status: 'pending' | 'paid' | 'failed' | 'cancelled' | 'expired' | 'refund_due'; courseName: string; dates: string[]; amountInr: number; feeInr?: number | null; gstInr?: number | null; isTest: boolean };

/** Campaign and referrer details captured on first visit, sent with every form for marketing tracking. */
export function trackingInfo(): Record<string, string> {
    const out: Record<string, string> = {};
    try {
        const KEY = 'fh_track';
        let saved: Record<string, string> = {};
        try { saved = JSON.parse(sessionStorage.getItem(KEY) || '{}'); } catch { saved = {}; }
        if (!saved.landing_path) {
            const q = new URLSearchParams(location.search);
            ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid'].forEach((k) => { const v = q.get(k); if (v) saved[k] = v.slice(0, 160); });
            saved.landing_path = (location.pathname + location.hash).slice(0, 255);
            saved.referrer = (document.referrer || '').slice(0, 255);
            sessionStorage.setItem(KEY, JSON.stringify(saved));
        }
        Object.assign(out, saved);
    } catch { /* storage blocked: send without tracking */ }
    return out;
}

async function call<T>(path: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: T }> {
    try {
        const res = await fetch(API_BASE + path, { credentials: 'omit', ...init });
        // A static preview host answers every unknown path (including /api/*) with the site's own
        // index.html and HTTP 200. That is NOT an API answer: only a real JSON object counts.
        const type = res.headers.get('content-type') || '';
        if (!type.includes('application/json')) return { ok: false, status: res.status, data: {} as T };
        const data = (await res.json().catch(() => null)) as T | null;
        if (data === null || typeof data !== 'object') return { ok: false, status: res.status, data: {} as T };
        return { ok: res.ok, status: res.status, data };
    } catch {
        return { ok: false, status: 0, data: {} as T };
    }
}
export const getBatches = () => call<BatchesResponse>('/batches');
export const getOrder = (id: string) => call<OrderInfo>('/orders/' + encodeURIComponent(id));
export const postJson = <T,>(path: string, body: unknown) =>
    call<T>(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...trackingInfo(), ...(body as object) }) });

/** Send the browser to CCAvenue's hosted payment page with the encrypted request from our server. */
export function goToGateway(action: string, fields: Record<string, string>) {
    const f = document.createElement('form');
    f.method = 'POST'; f.action = action;
    Object.entries(fields).forEach(([k, v]) => { const i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = v; f.appendChild(i); });
    document.body.appendChild(f); f.submit();
}
