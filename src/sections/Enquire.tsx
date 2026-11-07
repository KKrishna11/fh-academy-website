import React, { useEffect, useState } from 'react';
import { COURSES } from '../data/courses';
import { CONTACT_URL, INSTAGRAM_URL } from '../data/site';
import { ENQUIRY_EMAIL } from '../config/env';
import { EMPTY_ENQUIRY, EnquiryValues, LIMITS, enquiryText, submitEnquiry, validateEnquiry } from '../lib/enquiry';
import { takePrefillCourse } from '../lib/nav';
import { Link } from '../lib/router';
import { filterCity, filterName, filterPhone } from '../lib/validate';

type Status = 'idle' | 'sending' | 'sent' | 'failed' | 'rate' | 'inactive' | 'preview';

export function Enquire() {
    const [vals, setVals] = useState<EnquiryValues>(EMPTY_ENQUIRY);
    const [errs, setErrs] = useState<Record<string, string>>({});
    const [status, setStatus] = useState<Status>('idle');
    const [honey, setHoney] = useState('');
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        const apply = () => { const c = takePrefillCourse(); if (c) setVals((v) => ({ ...v, course: c })); };
        apply();
        window.addEventListener('prefill-course', apply);
        return () => window.removeEventListener('prefill-course', apply);
    }, []);

    const set = (k: keyof EnquiryValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const raw = e.target.value;
        const val = k === 'name' ? filterName(raw) : k === 'phone' ? filterPhone(raw) : k === 'city' ? filterCity(raw) : raw;
        setVals((v) => ({ ...v, [k]: val }));
        setErrs((x) => (x[k] ? { ...x, [k]: '' } : x));
    };

    const onSubmit = async (ev?: React.FormEvent) => {
        ev?.preventDefault();
        if (status === 'sending') return;
        const e = validateEnquiry(vals);
        setErrs(e);
        const first = ['name', 'email', 'phone', 'city', 'course', 'consent'].find((k) => e[k]);
        if (first) { document.getElementById('eq-' + first)?.focus(); return; }
        setStatus('sending');
        const r = await submitEnquiry(vals, honey);
        if (r.ok) setStatus('sent');
        else setStatus(r.reason === 'rate' || r.reason === 'inactive' || r.reason === 'preview' ? r.reason : 'failed');
    };

    const copy = async () => {
        try { await navigator.clipboard.writeText(enquiryText(vals)); setCopied(true); } catch { setCopied(false); }
    };

    const reset = () => { setVals(EMPTY_ENQUIRY); setStatus('idle'); setCopied(false); };

    return (
        <section className="section enquire" id="enquire">
            <div className="bg-word" aria-hidden="true">Academy</div>
            <div className="wrap">
                <p className="eyebrow is-center rv">08 · Enquiries</p>
                <h2 className="h-display rv">Begin your <em>2027.</em></h2>
                <p className="lede rv">
                    Tell us which course interests you and how to reach you. The Academy team replies with dates
                    and next steps, and helps you choose the right course for your experience.
                </p>
                <div className="enquire-card rv">
                    {status === 'sent' ? (
                        <div className="enquire-done" role="status">
                            <h3>Thank you, {vals.name.split(' ')[0] || 'we have it'}.</h3>
                            <p>Your enquiry about <strong>{vals.course}</strong> has been sent to the Academy team. They will reply to <strong>{vals.email}</strong>.</p>
                            <div className="enquire-done-actions">
                                <button type="button" className="btn btn-solid" onClick={reset}>Send another enquiry</button>
                                <a className="btn btn-ghost" href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">Follow the Academy</a>
                            </div>
                        </div>
                    ) : (
                        <form className="enquire-form" onSubmit={onSubmit} noValidate>
                            <div className="field">
                                <label htmlFor="eq-name">Full name</label>
                                <input id="eq-name" type="text" autoComplete="name" maxLength={LIMITS.name} value={vals.name} onChange={set('name')} aria-invalid={!!errs.name} aria-describedby={errs.name ? 'eq-name-err' : undefined} />
                                {errs.name && <span id="eq-name-err" className="field-err" role="alert">{errs.name}</span>}
                            </div>
                            <div className="field">
                                <label htmlFor="eq-email">Email</label>
                                 <input id="eq-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={LIMITS.email} value={vals.email} onChange={set('email')} aria-invalid={!!errs.email} aria-describedby={errs.email ? 'eq-email-err' : undefined} />
                                {errs.email && <span id="eq-email-err" className="field-err" role="alert">{errs.email}</span>}
                            </div>
                            <div className="field">
                                <label htmlFor="eq-phone">Phone / WhatsApp</label>
                                <input id="eq-phone" type="tel" inputMode="tel" placeholder="98765 43210" autoComplete="tel" maxLength={16} value={vals.phone} onChange={set('phone')} aria-invalid={!!errs.phone} aria-describedby={errs.phone ? 'eq-phone-err' : undefined} />
                                {errs.phone && <span id="eq-phone-err" className="field-err" role="alert">{errs.phone}</span>}
                            </div>
                            <div className="field">
                                <label htmlFor="eq-city">City</label>
                                <input id="eq-city" type="text" autoComplete="address-level2" maxLength={LIMITS.city} value={vals.city} onChange={set('city')} aria-invalid={!!errs.city} aria-describedby={errs.city ? 'eq-city-err' : undefined} />
                                {errs.city && <span id="eq-city-err" className="field-err" role="alert">{errs.city}</span>}
                            </div>
                            <div className="field">
                                <label htmlFor="eq-course">Course</label>
                                <select id="eq-course" value={vals.course} onChange={set('course')} aria-invalid={!!errs.course} aria-describedby={errs.course ? 'eq-course-err' : undefined}>
                                    <option value="" disabled>Choose a course</option>
                                    {COURSES.map((c) => (
                                        <option key={c.number} value={c.name}>{`${String(c.number).padStart(2, '0')} · ${c.name} · ${c.price}`}</option>
                                    ))}
                                    <option value="Not sure yet">Not sure yet</option>
                                </select>
                                {errs.course && <span id="eq-course-err" className="field-err" role="alert">{errs.course}</span>}
                            </div>
                            <div className="field">
                                <label htmlFor="eq-level">Your experience</label>
                                <select id="eq-level" value={vals.level} onChange={set('level')}>
                                    <option>Student / beginner</option>
                                    <option>Working hairdresser</option>
                                    <option>Salon owner / senior stylist</option>
                                    <option>Other</option>
                                </select>
                            </div>
                            <div className="field field-wide">
                                <label htmlFor="eq-msg">Message (optional)</label>
                                <textarea id="eq-msg" rows={4} maxLength={LIMITS.message} value={vals.message} onChange={set('message')} />
                            </div>
                            {/* Honeypot: hidden from people, bots fill it. Submissions with a value are dropped. */}
                            <div className="hp" aria-hidden="true">
                                <label htmlFor="eq-site">Leave this empty</label>
                                <input id="eq-site" type="text" tabIndex={-1} autoComplete="off" value={honey} onChange={(e) => setHoney(e.target.value)} />
                            </div>
                            <div className="field field-wide consent">
                                <label htmlFor="eq-consent">
                                    <input id="eq-consent" type="checkbox" checked={vals.consent} onChange={(e) => { setVals((v) => ({ ...v, consent: e.target.checked })); setErrs((x) => ({ ...x, consent: '' })); }} />
                                    <span>I agree to the <Link to="/privacy">Privacy Policy</Link> and to be contacted by Florian Hurel Hair Academy about my enquiry and future courses.</span>
                                </label>
                                {errs.consent && <span className="field-err" role="alert">{errs.consent}</span>}
                            </div>
                            {(status === 'failed' || status === 'rate' || status === 'inactive' || status === 'preview') && (
                                <div className="field-wide enquire-fail" role="alert">
                                    {status === 'rate'
                                        ? 'You just sent an enquiry. Please wait a few seconds before sending another.'
                                        : status === 'inactive'
                                        ? <>Enquiries are not switched on yet: the Academy&apos;s inbox must confirm this form once (an activation email has been sent to <strong>{ENQUIRY_EMAIL}</strong>). Until then, please copy your enquiry and email it to that address. <button type="button" className="linkish" onClick={copy}>{copied ? 'Copied' : 'Copy enquiry'}</button></>
                                        : status === 'preview'
                                        ? <>This is a preview page, and direct sending only works on the live website. For now, copy your enquiry and email <strong>{ENQUIRY_EMAIL}</strong>. <button type="button" className="linkish" onClick={copy}>{copied ? 'Copied' : 'Copy enquiry'}</button></>
                                        : <>We could not send your enquiry right now. Please try again, or copy it and email <strong>{ENQUIRY_EMAIL}</strong>. <button type="button" className="linkish" onClick={copy}>{copied ? 'Copied' : 'Copy enquiry'}</button></>}
                                </div>
                            )}
                            <div className="field-wide enquire-submit">
                                <button type="button" onClick={() => onSubmit()} className="btn btn-solid" disabled={status === 'sending'}>{status === 'sending' ? 'Sending…' : 'Send enquiry'}</button>
                                <a className="btn btn-ghost" href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">Follow the Academy</a>
                            </div>
                            <p className="enquire-note field-wide">Your details are sent only to the Florian Hurel Hair Couture &amp; Spa team to answer this enquiry. You can also use their <a href={CONTACT_URL} target="_blank" rel="noopener noreferrer">contact page</a>.</p>
                        </form>
                    )}
                </div>
            </div>
        </section>
    );
}
