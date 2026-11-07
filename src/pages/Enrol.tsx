import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { useSeo } from '../lib/seo';
import { scrollToTopNow } from '../lib/scroll';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { Link, useNavigate } from '../lib/router';
import { LegalModal } from '../components/LegalModal';
import type { LegalKey } from './Legal';
import { checkEmail, checkName, checkPhone, filterName, normalisePhone } from '../lib/validate';
import { Batch, BatchesResponse, getBatches, getOrder, goToGateway, OrderInfo, postJson } from '../lib/api';
import { CATEGORY_BY_COURSE, CATEGORY_CHIPS, Category, INCLUDED, isTestCourse, SIGNATURE_COURSE } from '../data/enrol-config';
import { DEMO_PREVIEW } from '../config/env';

const fmtDate = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const rupees = (n: number) => '₹' + n.toLocaleString('en-IN');
const D = (iso: string) => new Date(iso + 'T00:00:00');
/** "12–14 Nov" or "30 Nov – 2 Dec" */
const span = (d: string[]) => {
    if (!d.length) return 'Dates to be announced';
    const a = D(d[0]), z = D(d[d.length - 1]);
    const mon = (x: Date) => x.toLocaleDateString('en-IN', { month: 'short' });
    return a.getMonth() === z.getMonth() ? `${a.getDate()}–${z.getDate()} ${mon(z)}` : `${a.getDate()} ${mon(a)} – ${z.getDate()} ${mon(z)}`;
};
const dayRange = (d: string[]) => (d.length ? `${D(d[0]).toLocaleDateString('en-IN', { weekday: 'short' })}–${D(d[d.length - 1]).toLocaleDateString('en-IN', { weekday: 'short' })}` : '');
const monthKey = (b: Batch) => (b.dates[0] || '9999-99').slice(0, 7);
const monthLabel = (b: Batch) => (b.dates[0] ? D(b.dates[0]).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }).toUpperCase() : 'DATES TO BE ANNOUNCED');
const categoryOf = (b: Batch) => (isTestCourse(b.courseNumber) ? 'Test' : CATEGORY_BY_COURSE[b.courseNumber] || 'Styling');

function useIsMobile() {
    const q = '(max-width: 860px)';
    const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
    useEffect(() => { const mq = window.matchMedia(q); const f = () => setM(mq.matches); mq.addEventListener('change', f); f(); return () => mq.removeEventListener('change', f); }, []);
    return m;
}
const Tick = () => <svg className="e3-tick" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;

const Lock = () => <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true" style={{ marginRight: 8, verticalAlign: -1 }}><rect x="2.5" y="6" width="9" height="6.5" rx="1.4" fill="currentColor" /><path d="M4.5 6V4.5a2.5 2.5 0 015 0V6" stroke="currentColor" strokeWidth="1.4" /></svg>;

function Stepper({ step }: { step: 1 | 2 | 3 }) {
    const items = ['Batch & details', 'Review & pay', 'Confirmed'];
    return (
        <ol className="e3-stepper" aria-label="Progress">
            {items.map((t, i) => (
                <li key={t} className={'e3-st' + (step === i + 1 ? ' is-now' : step > i + 1 ? ' is-done' : '')} aria-current={step === i + 1 ? 'step' : undefined}>
                    <span className="e3-st-dot">{step > i + 1 ? <Tick /> : i + 1}</span><span className="e3-st-t">{t}</span>
                </li>
            ))}
        </ol>
    );
}
function MobileTop({ step, onBack }: { step: 1 | 2 | 3; onBack: () => void }) {
    return (
        <div className="e3-mtop">
            <div className="e3-mtop-row">
                <button type="button" className="e3-back" onClick={onBack} aria-label="Go back"><svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M11 3L5 9l6 6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
                <span className="e3-mtop-label">STEP {step} OF 3</span><span className="e3-back-pad" />
            </div>
            <div className="e3-bars" aria-hidden="true">{[1, 2, 3].map((n) => <i key={n} className={n <= step ? 'on' : ''} />)}</div>
        </div>
    );
}

function SeatBadge({ b }: { b: Batch }) {
    if (b.seatsLeft < 1) return <span className="e3-badge is-out">Full</span>;
    if (b.seatsLeft <= 3) return <span className="e3-badge is-low">{`Only ${b.seatsLeft} seat${b.seatsLeft === 1 ? '' : 's'} left`}</span>;
    return <span className="e3-badge is-open">{b.capacity ? `${b.seatsLeft} of ${b.capacity} open` : `${b.seatsLeft} open`}</span>;
}

type Vals = { name: string; email: string; phone: string };
const cleanPhone = (raw: string) => {
    let d = raw.replace(/\D/g, '');
    if (d.length > 10 && d.startsWith('91')) d = d.slice(2); else if (d.length > 10 && d.startsWith('0')) d = d.slice(1);
    return d.slice(0, 10);
};

export function EnrolPage() {
    useSeo({ title: 'Enrol | Florian Hurel Hair Academy', description: 'Choose your batch and enrol in a Florian Hurel Hair Academy course.', path: '/enrol' });
    useLayoutEffect(() => { scrollToTopNow(); }, []);
    const mobile = useIsMobile();
    const navigate = useNavigate();
    const [data, setData] = useState<BatchesResponse | null>(null);
    const [demo, setDemo] = useState(false);
    const [loadErr, setLoadErr] = useState(false);
    const [step, setStep] = useState<1 | 2>(1);
    const [sub, setSub] = useState<'pick' | 'details'>('pick'); // phone layout shows the batch list and the details on two screens
    const [filter, setFilter] = useState<'All' | Category>('All');
    const [batchId, setBatchId] = useState('');
    const [v, setV] = useState<Vals>({ name: '', email: '', phone: '' });
    const [touched, setTouched] = useState<Record<string, boolean>>({});
    const [consent, setConsent] = useState(false);
    const [errs, setErrs] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState('');
    const [legal, setLegal] = useState<LegalKey | null>(null);
    const closeLegal = useCallback(() => setLegal(null), []);

    useEffect(() => {
        let stop = false;
        (async () => {
            const r = await getBatches().catch(() => ({ ok: false, status: 0, data: {} as BatchesResponse }));
            if (stop) return;
            // Accept only a real batches answer; a static host's 200 HTML fallback must not crash the page.
            if (r.ok && r.data && Array.isArray(r.data.batches)) { setData(r.data); return; }
            if (DEMO_PREVIEW) {
                try {
                    const d = await fetch('demo-batches.json').then((x) => (x.ok ? x.json() : null));
                    if (!stop && d && Array.isArray(d.batches)) { setData(d); setDemo(true); return; }
                } catch { /* fall through to the error message */ }
            }
            if (!stop) setLoadErr(true);
        })();
        return () => { stop = true; };
    }, []);
    const batch: Batch | undefined = (data?.batches || []).find((b) => b.id === batchId);
    const timing = data ? `${data.timing.start}–${data.timing.end}` : '10:00–17:00';

    const live = {
        name: checkName(v.name), email: checkEmail(v.email), phone: checkPhone(v.phone),
    };
    const set = (k: keyof Vals) => (e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.value;
        const val = k === 'name' ? filterName(raw) : k === 'phone' ? cleanPhone(raw) : raw.replace(/\s/g, '');
        setV({ ...v, [k]: val }); setErrs({ ...errs, [k]: '' });
    };
    const blur = (k: keyof Vals) => () => { setTouched({ ...touched, [k]: true }); setErrs((x) => ({ ...x, [k]: live[k] })); };
    const detailErrors = () => { const er: Record<string, string> = {}; if (live.name) er.name = live.name; if (live.email) er.email = live.email; if (live.phone) er.phone = live.phone; return er; };
    const focusFirst = (er: Record<string, string>) => {
        const k = ['batch', 'name', 'email', 'phone', 'consent'].find((x) => er[x]);
        if (!k) return;
        const el = document.getElementById(k === 'batch' ? 'e3-batches' : 'e3-' + k);
        el?.focus(); el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };
    const goStep = (s: 1 | 2, sb?: 'pick' | 'details') => { setStep(s); if (sb) setSub(sb); setMsg(''); scrollToTopNow(); };

    const next = () => {
        if (!batch) { setErrs({ ...errs, batch: 'Please choose a course.' }); focusFirst({ batch: 'x' }); return; }
        if (mobile && sub === 'pick') { goStep(1, 'details'); return; }
        const er = detailErrors();
        setTouched({ name: true, email: true, phone: true }); setErrs(er);
        if (Object.keys(er).length) { focusFirst(er); return; }
        goStep(2);
    };
    const back = () => {
        if (step === 2) { goStep(1, 'details'); return; }
        if (mobile && sub === 'details') { goStep(1, 'pick'); return; }
        if (history.length > 1) history.back(); else navigate('/');
    };

    const pay = async () => {
        if (busy) return;
        const er: Record<string, string> = {};
        if (!batch) er.batch = 'Please choose a course.';
        Object.assign(er, detailErrors());
        if (!consent) er.consent = 'Please tick the box to continue.';
        setErrs(er); setMsg('');
        if (Object.keys(er).length) { if (er.batch || er.name || er.email || er.phone) goStep(1, er.batch ? 'pick' : 'details'); setTimeout(() => focusFirst(er), 60); return; }
        if (demo) { setMsg('Demo preview: your details passed every check. Payment is switched off in this preview, so nothing was charged or saved.'); return; }
        setBusy(true);
        try {
            const r = await postJson<{ orderId?: string; action?: string; fields?: Record<string, string>; error?: string }>('/checkout', { ...v, phone: '+91' + normalisePhone(v.phone), batchId, consent: true });
            if (r.ok && r.data.action && r.data.fields) { goToGateway(r.data.action, r.data.fields); return; }
            setMsg(r.status === 0 ? 'We could not reach the server. Please check your connection and try again.'
                : r.status === 429 ? 'Too many attempts. Please wait a few minutes and try again.'
                : r.status === 400 ? 'Please check your name, email and phone number and try again.'
                : r.data.error === 'already_enrolled' ? 'You have already paid for this batch with this email address. Your confirmation was sent to you; please check your email and WhatsApp.'
                : r.data.error === 'attempt_in_progress' ? 'A payment for this batch was started a moment ago. Please wait a minute before trying again, so you are not charged twice.'
                : r.data.error === 'batch_full' ? 'Sorry, this batch just filled up. Please choose another or send us an enquiry.'
                : r.data.error === 'demo' ? 'Demo preview: your details passed every check. Payment is switched off in this preview, so nothing was charged or saved.'
                : r.data.error === 'payments_not_configured' ? 'Online payment is not switched on yet. Please send us an enquiry instead.'
                : 'We could not start the payment. Please try again in a moment.');
        } catch { setMsg('We could not reach the server. Please check your connection and try again.'); }
        setBusy(false);
    };
    const onSubmit = (e: React.FormEvent) => { e.preventDefault(); if (step === 1) next(); else pay(); };

    // ----- batch list -----
    const shown = (data?.batches || []).filter((b) => filter === 'All' || categoryOf(b) === filter).slice().sort((a, b) => (a.dates[0] || '').localeCompare(b.dates[0] || '') || a.courseNumber - b.courseNumber);
    const months: { key: string; label: string; items: Batch[] }[] = [];
    shown.forEach((b) => { const k = monthKey(b); let m = months.find((x) => x.key === k); if (!m) { m = { key: k, label: monthLabel(b), items: [] }; months.push(m); } m.items.push(b); });
    const hasTest = (data?.batches || []).some((b) => isTestCourse(b.courseNumber));
    const chips: ('All' | Category)[] = ['All', ...CATEGORY_CHIPS];

    const renderCard = (b: Batch) => {
        const full = b.seatsLeft < 1, on = b.id === batchId, sig = b.courseNumber === SIGNATURE_COURSE, test = isTestCourse(b.courseNumber);
        return (
            <label key={b.id} className={'e3-card' + (on ? ' is-on' : '') + (full ? ' is-full' : '') + (sig ? ' is-sig' : '')}>
                <input type="radio" name="batch" value={b.id} checked={on} disabled={full} onChange={() => { setBatchId(b.id); setErrs({ ...errs, batch: '' }); }} />
                <span className="e3-card-eyebrow">{sig ? 'SIGNATURE · WITH FLORIAN HUREL' : test ? 'TEST ONLY' : categoryOf(b).toUpperCase()}</span>
                <span className="e3-card-name">{b.courseName}{test && <em className="e3-testtag">Test</em>}</span>
                <span className="e3-card-meta">{span(b.dates)} · {dayRange(b.dates)} · {b.dates.length || 3} days</span>
                <span className="e3-card-foot">
                    <span className="e3-card-price">{rupees(b.priceInr)}{b.gstInr > 0 && <small className="e3-plusgst"> + {b.gstPercent}% GST</small>}</span>
                    {sig && !full && b.capacity ? <span className="e3-badge is-limited">Limited to {b.capacity}</span> : <SeatBadge b={b} />}
                </span>
                <span className="e3-check" aria-hidden="true"><Tick /></span>
            </label>
        );
    };

    const field = (k: keyof Vals, label: string, input: React.ReactNode) => {
        const showErr = errs[k]; const ok = touched[k] && !live[k];
        return (
            <div className={'e3-field' + (showErr ? ' has-err' : ok ? ' is-ok' : '')}>
                <label htmlFor={'e3-' + k}>{label}</label>
                <div className="e3-input">{input}{ok && <Tick />}</div>
                {showErr && <span className="e3-err" role="alert">{errs[k]}</span>}
            </div>
        );
    };
    const sum = batch && (
        <div className="e3-course">
            <span className="e3-thumb" aria-hidden="true" />
            <span className="e3-course-t"><strong>{batch.courseName}</strong><small>{span(batch.dates)} · {timing}</small></span>
        </div>
    );
    const holdNote = data?.holdMinutes ? <p className="e3-hold" role="note">Your seat is held for {data.holdMinutes} minutes once you click Pay.</p> : null;
    const showPick = step === 1 && (!mobile || sub === 'pick');
    const showDetails = step === 1 && (!mobile || sub === 'details');

    return (
        <>
            <div className="e3-sitenav"><Navbar minimal /></div>
            <main className="e3 enrol3">
                <div className="wrap e3-wrap">
                    <MobileTop step={step} onBack={back} />
                    <div className="e3-head">
                        <div>
                            <h1 className="e3-title">{step === 2 ? <>Review &amp; <em>pay</em></> : mobile && sub === 'details' ? <>Your <em>details</em></> : <>Reserve your <em>seat</em></>}</h1>
                            <p className="e3-sub">{step === 2 ? 'Check your booking and you are in.' : mobile && sub === 'details' ? 'We will send your confirmation here.' : <>Florian Hurel Hair Academy · 3-day courses · {timing} · one payment books all 3 days</>}</p>
                        </div>
                        <Stepper step={step} />
                    </div>
                    {loadErr && <p role="alert">We could not load the batches. Please refresh, or <Link to="/#enquire">send us an enquiry</Link>.</p>}
                    {demo && <p className="e3-note" role="note">Preview: sample batches shown. Nothing is charged or saved here.</p>}
                    {data && (data.batches || []).length === 0 && !demo && <p>No batches are open for booking right now. Please <Link to="/#enquire">send us an enquiry</Link> and we will tell you the next dates.</p>}
                    {data && (data.batches || []).length > 0 && (
                        <form className={'e3-grid step-' + step} onSubmit={onSubmit} noValidate>
                            <div className="e3-left">
                                {showPick && (
                                    <section className="e3-panel" aria-labelledby="e3-h1">
                                        <h2 id="e3-h1" className="e3-h e3-h-desk"><span className="e3-no">1</span> Choose your course</h2>
                                        <p className="e3-note e3-note-desk">Select one batch. Prices are per seat for all 3 days. 18% GST is added at checkout.</p>
                                        <div className="e3-chips" role="group" aria-label="Filter courses">
                                            {chips.map((c) => <button key={c} type="button" className={'e3-chip' + (filter === c ? ' is-on' : '')} aria-pressed={filter === c} onClick={() => setFilter(c)}>{c}</button>)}
                                        </div>
                                        <div id="e3-batches" className="e3-batches" role="radiogroup" aria-label="Courses and batches" tabIndex={-1}>
                                            {months.map((m) => (
                                                <div key={m.key}>
                                                    <p className="e3-month">{m.label}</p>
                                                    <div className="e3-cards">{m.items.map((b) => renderCard(b))}</div>
                                                </div>
                                            ))}
                                            {months.length === 0 && <p className="e3-note">No batches in this group yet.</p>}
                                        </div>
                                        {errs.batch && <span className="e3-err" role="alert">{errs.batch}</span>}
                                        {hasTest && <p className="e3-note">Cards marked TEST are for payment testing and are never shown on the live site.</p>}
                                    </section>
                                )}
                                {showDetails && (
                                    <section className="e3-panel" aria-labelledby="e3-h2">
                                        <h2 id="e3-h2" className="e3-h e3-h-desk"><span className="e3-no">2</span> Your details</h2>
                                        {mobile && batch && <div className="e3-mini"><div className="e3-mini-in">{sum}</div><button type="button" className="e3-link" onClick={() => goStep(1, 'pick')}>Change</button></div>}
                                        <p className="e3-note e3-note-desk">We will send your confirmation here.</p>
                                        {field('name', 'FULL NAME', <input id="e3-name" autoComplete="name" value={v.name} onChange={set('name')} onBlur={blur('name')} maxLength={80} aria-invalid={!!errs.name} />)}
                                        <div className="e3-two">
                                            {field('email', 'EMAIL', <input id="e3-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="name@gmail.com" value={v.email} onChange={set('email')} onBlur={blur('email')} maxLength={190} aria-invalid={!!errs.email} />)}
                                            {field('phone', 'MOBILE / WHATSAPP', <><span className="e3-cc"><i className="e3-flag" aria-hidden="true" /> +91</span><input id="e3-phone" type="tel" inputMode="numeric" pattern="[0-9]*" autoComplete="tel-national" placeholder="98765 43210" value={v.phone.replace(/^(\d{5})(\d+)/, '$1 $2')} onChange={set('phone')} onBlur={blur('phone')} maxLength={11} aria-invalid={!!errs.phone} /></>)}
                                        </div>
                                        <p className="e3-note">10-digit Indian mobile number. No OTP needed.</p>
                                    </section>
                                )}
                                {step === 2 && batch && (
                                    <>
                                        <section className="e3-panel" aria-labelledby="e3-r1">
                                            <h2 id="e3-r1" className="e3-h"><span className="e3-no">1</span> Booking review</h2>
                                            <p className="e3-note">Everything look right?</p>
                                            <div className="e3-review">
                                                <div className="e3-rcard">
                                                    <div className="e3-rhead"><span>COURSE</span><button type="button" className="e3-link" onClick={() => goStep(1, 'pick')}>Change</button></div>
                                                    <p className="e3-rbig">{batch.courseName}</p>
                                                    <p>{batch.dates.length ? batch.dates.map((d) => D(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })).join(', ') + ' ' + D(batch.dates[0]).getFullYear() : 'Dates to be announced'}</p>
                                                    <p>{timing} each day</p>
                                                    <p className="e3-rincl">Includes: {INCLUDED.join(', ')}</p>
                                                </div>
                                                <div className="e3-rcard">
                                                    <div className="e3-rhead"><span>ATTENDEE</span><button type="button" className="e3-link" onClick={() => goStep(1, 'details')}>Edit</button></div>
                                                    <p className="e3-rbig">{v.name}</p>
                                                    <p className="e3-break">{v.email}</p>
                                                    <p>+91 {v.phone.replace(/^(\d{5})(\d+)/, '$1 $2')}</p>
                                                </div>
                                            </div>
                                        </section>
                                        <section className="e3-panel" aria-labelledby="e3-r2">
                                            <h2 id="e3-r2" className="e3-h"><span className="e3-no">2</span> Payment</h2>
                                            <p className="e3-note">You will complete payment on CCAvenue&apos;s secure page, where you choose UPI, card or net banking. We never see or store your card or bank details.</p>
                                            <div className={'e3-consent' + (errs.consent ? ' has-err' : '')}>
                                                <label><input id="e3-consent" type="checkbox" checked={consent} onChange={(e) => { setConsent(e.target.checked); setErrs({ ...errs, consent: '' }); }} aria-invalid={!!errs.consent} /> <span>I agree to the <button type="button" className="linkish" onClick={() => setLegal('terms')}>Terms</button>, the <button type="button" className="linkish" onClick={() => setLegal('refund')}>Refund Policy</button> and the <button type="button" className="linkish" onClick={() => setLegal('privacy')}>Privacy Policy</button>, and to be contacted by Florian Hurel Hair Academy about my enrolment and future courses.</span></label>
                                                {errs.consent && <span className="e3-err" role="alert">{errs.consent}</span>}
                                            </div>
                                            {msg && <div className="enquire-fail" role="alert">{msg}</div>}
                                        </section>
                                    </>
                                )}
                            </div>

                            <aside className="e3-side" aria-label={step === 2 ? 'Order summary' : 'Your booking'}>
                                <div className="e3-sidecard">
                                    {step === 2 && holdNote}
                                    <h2 className="e3-sidet">{step === 2 ? 'Order summary' : 'Your booking'}</h2>
                                    {batch ? (<>
                                        {sum}
                                        <ul className="e3-dates" aria-label="Batch dates">{batch.dates.map((d) => <li key={d}>{D(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</li>)}</ul>
                                        <ul className="e3-incl" aria-label="Included">{INCLUDED.map((t) => <li key={t}><Tick /> {t}</li>)}</ul>
                                        {batch.gstInr > 0 && <dl className="e3-split"><div><dt>Course fee</dt><dd>{rupees(batch.priceInr)}</dd></div><div><dt>GST ({batch.gstPercent}%)</dt><dd>{rupees(batch.gstInr)}</dd></div></dl>}
                                        <div className="e3-total"><span>{step === 2 ? 'Total payable' : 'Total'}</span><strong>{rupees(batch.totalInr)}</strong></div>
                                    </>) : <p className="e3-note">Choose a course to see your dates and total.</p>}
                                    {step === 1
                                        ? <button type="submit" className="btn btn-solid e3-cta">Continue to review →</button>
                                        : <button type="submit" className="btn btn-solid e3-cta" disabled={busy}>{busy ? 'Taking you to payment…' : <><Lock /> Pay {batch ? rupees(batch.totalInr) : ''} securely</>}</button>}
                                    <p className="e3-fine">{step === 1 ? 'You will not be charged yet.' : 'Secured by CCAvenue.'}</p>
                                </div>
                            </aside>

                            <div className="e3-bar">
                                {step === 1 ? (<>
                                    <div className="e3-bar-t">{batch ? <><small>{batch.courseName} · {span(batch.dates)}{batch.gstInr > 0 ? ` · incl. GST` : ''}</small><strong>{rupees(batch.totalInr)}</strong></> : <small>Choose a course to continue</small>}</div>
                                    <button type="submit" className="btn btn-solid e3-cta" disabled={mobile && sub === 'pick' && !batch}>Continue →</button>
                                </>) : (<>
                                    {holdNote}
                                    {batch && batch.gstInr > 0 && <div className="e3-bar-t"><small>Course fee {rupees(batch.priceInr)} + GST {batch.gstPercent}% {rupees(batch.gstInr)}</small></div>}
                                    <button type="submit" className="btn btn-solid e3-cta" disabled={busy}>{busy ? 'Taking you to payment…' : <><Lock /> Pay {batch ? rupees(batch.totalInr) : ''}</>}</button>
                                    <small className="e3-bar-fine">Secured by CCAvenue</small>
                                </>)}
                            </div>
                        </form>
                    )}
                </div>
            </main>
            <div className="e3-sitefoot"><Footer /></div>
            <LegalModal open={legal} onChange={setLegal} onClose={closeLegal} />
        </>
    );
}

export function PaymentResultPage() {
    useSeo({ title: 'Payment status | Florian Hurel Hair Academy', description: 'Status of your Academy enrolment payment.', path: '/payment/result' });
    useLayoutEffect(() => { scrollToTopNow(); }, []);
    const navigate = useNavigate();
    const order = new URLSearchParams(location.search).get('order') || '';
    const [info, setInfo] = useState<OrderInfo | null>(null);
    const [missing, setMissing] = useState(!order);
    const [gaveUp, setGaveUp] = useState(false);
    useEffect(() => {
        if (!order) return;
        let n = 0; let stop = false;
        // CCAvenue can take up to ~15 minutes to confirm an order as Shipped. Poll every 3 s for
        // the first minute, then every 15 s for about 14 more minutes; the server keeps
        // re-checking with CCAvenue in the background and the page updates as soon as it answers.
        const delay = () => (n < 20 ? 3000 : 15000);
        const tick = async () => {
            try {
                const r = await getOrder(order);
                if (stop) return;
                if (!r.ok) { setMissing(true); return; }
                setInfo(r.data);
                if (r.data.status === 'pending') { if (++n < 76) setTimeout(tick, delay()); else setGaveUp(true); }
            } catch { if (!stop && ++n < 76) setTimeout(tick, delay()); }
        };
        tick();
        return () => { stop = true; };
    }, [order]);
    return (
        <>
            <div className="e3-sitenav"><Navbar minimal /></div>
            <main className="e3 enrol3 e3-result">
                <div className="wrap e3-wrap">
                    <MobileTop step={3} onBack={() => navigate('/')} />
                    <div className="e3-head"><div /><Stepper step={info && info.status === 'paid' ? 3 : 2} /></div>
                    <div className="e3-resultbox">
                                        {missing ? (<><h1 className="h-display">We could not find <em>that order</em></h1><p>If money was deducted, email us with your payment receipt and we will check.</p></>)
                        : !info ? <h1 className="h-display">Checking your <em>payment…</em></h1>
                        : info.status === 'paid' ? (<>
                            <div className="e3-okring" aria-hidden="true"><Tick /></div>
                            <h1 className="e3-title">You are <em>in.</em></h1>
                            <p className="e3-sub">Your confirmation is on its way to your email{'.'}</p>
                            <dl className="e3-ticket">
                                <div><dt>Booking ID</dt><dd>{info.orderId}</dd></div>
                                <div><dt>Course</dt><dd>{info.courseName}</dd></div>
                                <div><dt>Dates</dt><dd>{info.dates.length ? span(info.dates) + ' ' + D(info.dates[0]).getFullYear() : 'To be announced'}</dd></div>
                                <div><dt>Timing</dt><dd>10:00–17:00 each day</dd></div>
                                <div className="e3-ticket-total"><dt>Amount paid</dt><dd>{rupees(info.amountInr)}</dd></div>
                            </dl>
                            {info.isTest && <p className="e3-note">This was a test payment.</p>}
                            <Link className="btn btn-ghost e3-cta" to="/">Back to the Academy</Link></>)
                        : info.status === 'pending' ? (<><h1 className="h-display">Confirming your <em>payment…</em></h1>
                            {gaveUp
                                ? <p>The bank is still confirming. You can close this page: <strong>do not pay again</strong>. As soon as your payment is confirmed we will send your enrolment by email and WhatsApp. Order number: <strong>{info.orderId}</strong>.</p>
                                : <p>This can take a few minutes. Please do not pay again. As soon as the bank confirms, this page updates and your confirmation arrives by email and WhatsApp. Order number: <strong>{info.orderId}</strong>.</p>}</>)
                        : info.status === 'cancelled' ? (<><h1 className="h-display">Payment <em>cancelled</em></h1><p><strong>You are not enrolled.</strong> You cancelled before paying, so nothing was charged. <Link to="/enrol">Try again</Link>.</p></>)
                        : info.status === 'refund_due' ? (<><h1 className="h-display">We could not <em>confirm your seat</em></h1><p><strong>You are not enrolled.</strong> Your payment reached us, but we could not book the seat for this order. We are arranging a refund and the academy will contact you. Order number: <strong>{info.orderId}</strong>.</p></>)
                        : info.status === 'expired' ? (<><h1 className="h-display">Payment not <em>confirmed</em></h1><p><strong>You are not enrolled yet.</strong> We did not receive a confirmation from the bank in time. If money was deducted, do not pay again: if it is confirmed later we will message you, otherwise your bank returns it automatically. You can also email us with order number <strong>{info.orderId}</strong>. <Link to="/enrol">Try again</Link>.</p></>)
                        : (<><h1 className="h-display">Payment <em>failed</em></h1><p><strong>You are not enrolled.</strong> Your payment did not go through. If money was deducted, your bank normally returns it automatically; otherwise email us with order number <strong>{info.orderId}</strong>. <Link to="/enrol">Try again</Link>.</p></>)}
                    {!(info && info.status === 'paid') && <p><Link to="/">Back to the Academy</Link></p>}
                    </div>
                </div>
            </main>
            <div className="e3-sitefoot"><Footer /></div>
        </>
    );
}
