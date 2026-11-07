// Form rules. The server checks the same rules again: this file only gives people quick, friendly messages.
// Email may contain digits (name2312@gmail.com), dots, + and - . Digits are not allowed in a name.
const EMAIL_RE = /^(?!\.)(?!.*\.\.)[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}(?<!\.)@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,24}$/;
const NAME_RE = /^[\p{L}][\p{L}\p{M} .'\u2019-]*$/u;
const CITY_RE = /^[\p{L}][\p{L}\p{M} .,'\u2019()-]*$/u;

export const checkName = (v: string): string => {
    const s = v.replace(/\s+/g, ' ').trim();
    if (s.length < 2) return 'Please enter your name.';
    if (!NAME_RE.test(s)) return 'Please use letters only in your name (no numbers).';
    return '';
};
export const checkEmail = (v: string): string => (EMAIL_RE.test(v.trim()) && v.trim().length <= 190 ? '' : 'Please enter a valid email address, like name@gmail.com.');
/** Indian mobile: 10 digits starting 6, 7, 8 or 9. +91, 91 or 0 in front is fine. */
export function normalisePhone(v: string): string | null {
    let d = v.replace(/[\s().-]/g, '');
    if (!/^\+?\d+$/.test(d)) return null;
    d = d.replace(/^\+/, '');
    if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
    else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
    return /^[6-9]\d{9}$/.test(d) ? d : null;
}
export const checkPhone = (v: string): string => (normalisePhone(v) ? '' : 'Please enter a 10-digit Indian mobile number, like 98765 43210.');
export const checkCity = (v: string): string => (!v.trim() || (v.trim().length <= 60 && CITY_RE.test(v.trim())) ? '' : 'Please use letters only for the city.');

/** Keystroke filters: stop characters that can never be valid, so people see the rule as they type. */
export const filterName = (v: string) => v.replace(/[^\p{L}\p{M} .'\u2019-]/gu, '').replace(/^[^\p{L}]+/u, '').slice(0, 80);
export const filterCity = (v: string) => v.replace(/[^\p{L}\p{M} .,'\u2019()-]/gu, '').replace(/^[^\p{L}]+/u, '').slice(0, 60);
export const filterPhone = (v: string) => v.replace(/[^\d+\s()-]/g, '').slice(0, 16);
