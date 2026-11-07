import { ENQUIRY_ENDPOINT } from '../config/env';
import { postJson } from './api';
import { checkCity, checkEmail, checkName, checkPhone, normalisePhone } from './validate';

export type EnquiryValues = {
    name: string; email: string; phone: string; city: string;
    course: string; level: string; message: string; consent: boolean;
};

export const LIMITS = { name: 80, email: 120, phone: 24, city: 60, course: 120, level: 60, message: 1000 } as const;

export const EMPTY_ENQUIRY: EnquiryValues = { name: '', email: '', phone: '', city: '', course: '', level: 'Working hairdresser', message: '', consent: false };

/** Strip control characters and trim. React escapes output, this keeps stored/emailed text clean. */
export function clean(v: string, max: number): string {
    // eslint-disable-next-line no-control-regex
    return v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
}

export function validateEnquiry(v: EnquiryValues): Record<string, string> {
    const e: Record<string, string> = {};
    const name = checkName(v.name); if (name) e.name = name;
    const email = checkEmail(v.email); if (email) e.email = email;
    const phone = checkPhone(v.phone); if (phone) e.phone = phone;
    const city = checkCity(v.city); if (city) e.city = city;
    if (!v.course) e.course = 'Please choose a course.';
    if (!v.consent) e.consent = 'Please tick the box to continue.';
    return e;
}

export type SubmitResult = { ok: true } | { ok: false; reason: 'rate' | 'network' | 'rejected' | 'inactive' | 'preview' };

let lastSent = 0;
const COOLDOWN_MS = 20_000;

export async function submitEnquiry(v: EnquiryValues, honeypot: string): Promise<SubmitResult> {
    if (honeypot) return { ok: true }; // bots: pretend success, send nothing
    // The hosted preview runs in a sandboxed frame with an opaque origin ("null"). FormSubmit rejects that.
    // On a real website (https://your-domain) the origin is normal and sending works.
    if (typeof self !== 'undefined' && (self.origin === 'null' || location.protocol === 'file:')) return { ok: false, reason: 'preview' };
    const now = Date.now();
    if (now - lastSent < COOLDOWN_MS) return { ok: false, reason: 'rate' };
    lastSent = now;
    const payload = {
        name: clean(v.name, LIMITS.name),
        email: clean(v.email, LIMITS.email),
        phone: '+91' + (normalisePhone(v.phone) || clean(v.phone, LIMITS.phone)),
        city: clean(v.city, LIMITS.city) || '-',
        course: clean(v.course, LIMITS.course),
        experience: clean(v.level, LIMITS.level),
        message: clean(v.message, LIMITS.message) || '-',
        _subject: `Academy 2027 enquiry: ${clean(v.course, LIMITS.course)}`,
        _template: 'table',
        _replyto: clean(v.email, LIMITS.email),
    };
    // Save the lead in our own database first (for marketing and follow-up). The email below stays as a second copy.
    let saved = false;
    try {
        const r = await postJson<{ emailed?: boolean }>('/enquiries', { name: payload.name, email: payload.email, phone: payload.phone, city: v.city, course: payload.course, experience: payload.experience, message: v.message, consent: true, website: honeypot });
        saved = r.ok;
        if (r.status === 400) { lastSent = 0; return { ok: false, reason: 'rejected' }; } // server rejected the details
        if (r.ok && r.data.emailed) return { ok: true }; // saved AND emailed by our own server: no second copy needed
    } catch { saved = false; }
    try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 45_000);
        const res = await fetch(ENQUIRY_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify(payload),
            signal: ctrl.signal,
            credentials: 'omit',
            referrerPolicy: 'strict-origin-when-cross-origin',
        });
        clearTimeout(t);
        const data = (await res.json().catch(() => ({}))) as { success?: string | boolean; message?: string };
        // FormSubmit answers HTTP 200 even on failure, so read the success flag.
        if (saved || (res.ok && (data.success === true || data.success === 'true'))) return { ok: true };
        lastSent = 0;
        if (/activat/i.test(data.message ?? '')) return { ok: false, reason: 'inactive' };
        return { ok: false, reason: 'rejected' };
    } catch {
        if (saved) return { ok: true };
        lastSent = 0;
        return { ok: false, reason: 'network' };
    }
}

/** Plain-text copy of an enquiry, used only for the manual fallback if sending fails. */
export function enquiryText(v: EnquiryValues): string {
    return [
        `I would like to enquire about: ${v.course}`,
        `Name: ${clean(v.name, LIMITS.name)}`,
        `Email: ${clean(v.email, LIMITS.email)}`,
        `Phone / WhatsApp: ${clean(v.phone, LIMITS.phone)}`,
        `City: ${clean(v.city, LIMITS.city) || '-'}`,
        `Experience: ${v.level}`,
        v.message.trim() ? `Message: ${clean(v.message, LIMITS.message)}` : '',
    ].filter(Boolean).join('\n');
}
