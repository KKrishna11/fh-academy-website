import React, { useEffect, useRef } from 'react';
import type { GalleryItem } from '../data/gallery';

/** Full-screen photo viewer. Arrow keys, Escape and the buttons all work; focus returns to the tile on close. */
export function Lightbox({ items, index, onClose, onIndex }: { items: GalleryItem[]; index: number; onClose: () => void; onIndex: (i: number) => void }) {
    const closeRef = useRef<HTMLButtonElement>(null);
    const n = items.length;
    useEffect(() => {
        const prevFocus = document.activeElement as HTMLElement | null;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        closeRef.current?.focus();
        return () => { document.body.style.overflow = prevOverflow; prevFocus?.focus?.(); };
    }, []);
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
            else if (e.key === 'ArrowLeft') onIndex((index - 1 + n) % n);
            else if (e.key === 'ArrowRight') onIndex((index + 1) % n);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [index, n, onClose, onIndex]);
    const it = items[index];
    return (
        <div className="lb" role="dialog" aria-modal="true" aria-label="Photo viewer" onClick={onClose}>
            <img src={it.src} alt={it.alt} onClick={(e) => e.stopPropagation()} />
            <button type="button" ref={closeRef} className="lb-x" aria-label="Close" onClick={(e) => { e.stopPropagation(); onClose(); }}>&times;</button>
            <button type="button" className="lb-p" aria-label="Previous photo" onClick={(e) => { e.stopPropagation(); onIndex((index - 1 + n) % n); }}>&#8249;</button>
            <button type="button" className="lb-n" aria-label="Next photo" onClick={(e) => { e.stopPropagation(); onIndex((index + 1) % n); }}>&#8250;</button>
            <div className="lb-c">{index + 1} / {n}</div>
        </div>
    );
}
