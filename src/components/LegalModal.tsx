import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { LEGAL_BODIES, LEGAL_TITLES, LegalKey } from '../pages/Legal';
import { LEGAL as L } from '../data/legal-config';

const KEYS: LegalKey[] = ['terms', 'refund', 'privacy'];
const FOCUSABLE = 'a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Policy pop-up for the booking flow: people read Terms, Refund or Privacy without leaving the page. */
export function LegalModal({ open, onChange, onClose }: { open: LegalKey | null; onChange: (k: LegalKey) => void; onClose: () => void }) {
    const box = useRef<HTMLDivElement | null>(null);
    const body = useRef<HTMLDivElement | null>(null);
    const opener = useRef<Element | null>(null);

    useEffect(() => {
        if (!open) return;
        opener.current = document.activeElement;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
            if (e.key !== 'Tab' || !box.current) return;
            const items = Array.from(box.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
            if (!items.length) return;
            const first = items[0], last = items[items.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        };
        document.addEventListener('keydown', onKey);
        box.current?.querySelector<HTMLElement>('.legal-modal-close')?.focus({ preventScroll: true });
        // Inside a tall embedded frame (hosted previews) a fixed dialog can sit far from the viewer's eyes: bring it into view.
        box.current?.scrollIntoView({ block: 'center', behavior: 'auto' });
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = prevOverflow;
            (opener.current as HTMLElement | null)?.focus?.();
        };
    }, [open, onClose]);

    useEffect(() => { body.current?.scrollTo({ top: 0 }); }, [open]);

    if (!open) return null;
    const Body = LEGAL_BODIES[open];
    return createPortal(
        <div className="site legal-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="legal-modal" ref={box} role="dialog" aria-modal="true" aria-labelledby="legal-modal-title">
                <div className="legal-modal-head">
                    <div>
                        <p className="eyebrow">{L.brand}</p>
                        <h2 id="legal-modal-title" className="legal-modal-title">{LEGAL_TITLES[open]}</h2>
                    </div>
                    <button type="button" className="legal-modal-close" onClick={onClose} aria-label="Close and go back to booking">
                        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
                    </button>
                </div>
                <div className="legal-modal-tabs" role="tablist" aria-label="Policies">
                    {KEYS.map((k) => (
                        <button key={k} type="button" role="tab" aria-selected={k === open} className={'legal-tab' + (k === open ? ' is-on' : '')} onClick={() => onChange(k)}>
                            {k === 'terms' ? 'Terms' : k === 'refund' ? 'Refund Policy' : 'Privacy'}
                        </button>
                    ))}
                </div>
                <div className="legal-modal-body legal-wrap" ref={body} tabIndex={0}>
                    <p className="fine">Last updated {L.updated}</p>
                    <Body openLegal={onChange} />
                </div>
                <div className="legal-modal-foot">
                    <button type="button" className="btn btn-solid" onClick={onClose}>Close and continue booking</button>
                </div>
            </div>
        </div>,
        document.body,
    );
}
