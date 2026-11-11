import React, { useCallback, useEffect, useRef, useState } from 'react';
import { hero, glance, artistryDuo, logoDark } from '../assets/images';

// Courses were disapproved by the business on 2026-11-11: the flipbook shows
// no course names, durations or prices until the 2027 collection is announced.
type SpreadDef =
    | { kind: 'cover' }
    | { kind: 'glance' }
    | { kind: 'close' };

function buildSpreads(): SpreadDef[] {
    return [
        { kind: 'cover' },
        { kind: 'glance' },
        { kind: 'close' },
    ];
}

const SPREADS = buildSpreads();

function spreadLabel(s: SpreadDef) {
    if (s.kind === 'cover') return 'Cover';
    if (s.kind === 'glance') return 'At a glance';
    return 'Enrol';
}

function SpreadFace({ s }: { s: SpreadDef }) {
    if (s.kind === 'cover') {
        return (
            <div className="sp sp-cover">
                <div className="sp-text">
                    <img className="sp-logo" src={logoDark} alt="Florian Hurel Hair Couture & Spa Academy" />
                    <p className="sp-eyebrow">Course reference</p>
                    <h3 className="sp-title">Academy <em>2027</em></h3>
                    <p className="sp-small">Courses to be announced</p>
                </div>
                <div className="sp-image"><img src={hero} alt="Editorial portrait from the Academy collection" style={{ objectPosition: '50% 20%' }} /></div>
            </div>
        );
    }
    if (s.kind === 'glance') {
        return (
            <div className="sp sp-glance">
                <div className="sp-text">
                    <p className="sp-eyebrow">Find your course</p>
                    <h3 className="sp-title">Courses at a glance</h3>
                    <p className="sp-body">The 2027 courses are being finalised by the Academy and will be announced soon.</p>
                </div>
                <div className="sp-image"><img src={glance} alt="Editorial portrait from the Academy collection" style={{ objectPosition: '50% 25%' }} /></div>
            </div>
        );
    }
    if (s.kind === 'close') {
        return (
            <div className="sp sp-close">
                <div className="sp-text">
                    <p className="sp-eyebrow">Begin your 2027</p>
                    <h3 className="sp-title">Train with the <em>Academy</em></h3>
                    <p className="sp-body">Dates for the 2027 collection and entry requirements are confirmed by the Academy at enrolment.</p>
                    <p className="sp-small">Send an enquiry from the Academy website.</p>
                </div>
                <div className="sp-image"><img src={artistryDuo} alt="Two models in an editorial portrait" style={{ objectPosition: '50% 25%' }} /></div>
            </div>
        );
    }
    return null;
}

export function FlipBook({ hotkeys = false }: { compact?: boolean; hotkeys?: boolean }) {
    const N = SPREADS.length;
    const [turned, setTurned] = useState(0);
    const [hidden, setHidden] = useState<boolean[]>(() => SPREADS.map(() => false));
    const [width, setWidth] = useState(0);
    const turnedRef = useRef(0);
    const touchX = useRef<number | null>(null);
    const stageRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => { turnedRef.current = turned; }, [turned]);

    useEffect(() => {
        const el = stageRef.current;
        if (!el) return;
        const measure = () => setWidth(el.getBoundingClientRect().width);
        measure();
        const ro = new ResizeObserver(measure);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    const tall = width > 0 && width < 640;
    const cw = tall ? 420 : 1000;
    const ch = tall ? 700 : 560;
    const scale = width > 0 ? width / cw : 1;

    const goTo = useCallback((target: number) => {
        const t = Math.max(0, Math.min(N - 1, target));
        setHidden((h) => h.map((v, i) => (i >= t ? false : v)));
        requestAnimationFrame(() => requestAnimationFrame(() => setTurned(t)));
    }, [N]);

    const next = useCallback(() => { if (turnedRef.current < N - 1) goTo(turnedRef.current + 1); }, [N, goTo]);
    const prev = useCallback(() => { if (turnedRef.current > 0) goTo(turnedRef.current - 1); }, [goTo]);

    const onLeafTransitionEnd = (i: number) => (e: React.TransitionEvent) => {
        if (e.propertyName !== 'transform') return;
        if (i < turnedRef.current) {
            setHidden((h) => {
                if (h[i]) return h;
                const copy = [...h];
                copy[i] = true;
                return copy;
            });
        }
    };

    const onTouchStart = (e: React.TouchEvent) => { touchX.current = e.touches[0].clientX; };
    const onTouchEnd = (e: React.TouchEvent) => {
        if (touchX.current == null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) < 40) return;
        if (dx < 0) next(); else prev();
    };

    useEffect(() => {
        if (!hotkeys) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'ArrowRight') next();
            else if (e.key === 'ArrowLeft') prev();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [hotkeys, next, prev]);

    const onBookKey = (e: React.KeyboardEvent) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
    };

    return (
        <div className="flipbook">
            <div ref={stageRef} className="book-stage">
                <div
                    className="book"
                    style={{ height: ch * scale }}
                    role="group"
                    tabIndex={0}
                    aria-roledescription="carousel"
                    aria-label={`Academy brochure, page ${turned + 1} of ${N}: ${spreadLabel(SPREADS[turned])}`}
                    onKeyDown={onBookKey}
                    onTouchStart={onTouchStart}
                    onTouchEnd={onTouchEnd}
                >
                    {SPREADS.map((s, i) => (
                        <div
                            key={i}
                            className={'leaf' + (i < turned ? ' is-turned' : '') + (hidden[i] ? ' is-hidden' : '')}
                            style={{ zIndex: N - i }}
                            onTransitionEnd={onLeafTransitionEnd(i)}
                            aria-hidden={i !== turned}
                        >
                            <div className="face front">
                                <div className={'canvas' + (tall ? ' is-tall' : '')} style={{ width: cw, height: ch, transform: `scale(${scale})` }}>
                                    {Math.abs(i - turned) <= 1 ? <SpreadFace s={s} /> : null}
                                </div>
                            </div>
                            <div className="face back" aria-hidden="true"><span className="back-mark">Florian Hurel Academy</span></div>
                        </div>
                    ))}
                </div>
            </div>
            <div className="book-bar">
                <button type="button" className="book-arrow" onClick={prev} disabled={turned === 0} aria-label="Previous page">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M10 3L5 8l5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </button>
                <span className="book-count">{String(turned + 1).padStart(2, '0')} / {String(N).padStart(2, '0')} · {spreadLabel(SPREADS[turned])}</span>
                <button type="button" className="book-arrow" onClick={next} disabled={turned >= N - 1} aria-label="Next page">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3l5 5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </button>
            </div>
            <div className="book-dots" role="tablist" aria-label="Jump to page">
                {SPREADS.map((s, i) => (
                    <button key={i} type="button" role="tab" aria-selected={i === turned} aria-label={`Page ${i + 1}: ${spreadLabel(s)}`}
                        className={'book-dot' + (i === turned ? ' is-on' : '')} onClick={() => goTo(i)} />
                ))}
            </div>
        </div>
    );
}
