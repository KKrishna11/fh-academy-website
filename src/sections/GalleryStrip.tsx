import React, { useState } from 'react';
import { Link } from '../lib/router';
import { GALLERY, HOME_GALLERY } from '../data/gallery';
import { Lightbox } from './Lightbox';
import '../gallery.css';

export function GalleryStrip() {
    const [open, setOpen] = useState<number | null>(null);
    return (
        <section className="section" id="gallery">
            <div className="wrap">
                <div className="gal-head">
                    <div>
                        <p className="eyebrow rv">The Academy</p>
                        <h2 className="h-display rv">A look <em>inside</em></h2>
                    </div>
                </div>
                <div className="gal-strip">
                    {HOME_GALLERY.map((g, i) => (
                        <button type="button" key={g.src} className="gal-tile" aria-label={'Open photo ' + (i + 1) + ': ' + g.alt} onClick={() => setOpen(i)}>
                            <img src={g.src} alt="" width={g.w} height={g.h} loading="lazy" />
                        </button>
                    ))}
                </div>
                <div className="gal-more">
                    <Link className="btn btn-solid" to="/gallery">View gallery</Link>
                </div>
            </div>
            {open !== null && <Lightbox items={GALLERY} index={open} onClose={() => setOpen(null)} onIndex={setOpen} />}
        </section>
    );
}
