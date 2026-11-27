import React, { useEffect, useState } from 'react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { GALLERY } from '../data/gallery';
import { Lightbox } from '../sections/Lightbox';
import { useSeo } from '../lib/seo';
import { useReveal } from '../lib/useReveal';
import { scrollToTopNow } from '../lib/scroll';
import '../gallery.css';

export function GalleryPage() {
    useSeo({
        title: 'Gallery | Florian Hurel Academy',
        description: 'Photos of the Florian Hurel Academy: classroom, styling floor, reception and courtyard.',
        path: '/gallery',
    });
    useReveal();
    useEffect(() => { scrollToTopNow(); }, []);
    const [open, setOpen] = useState<number | null>(null);
    return (
        <>
            <Navbar minimal />
            <main className="section gal-page">
                <div className="wrap">
                    <div className="gal-head">
                        <div>
                            <p className="eyebrow rv">Gallery</p>
                            <h1 className="h-display rv">Inside the <em>Academy</em></h1>
                        </div>
                    </div>
                    <div className="gal-grid">
                        {GALLERY.map((g, i) => (
                            <button type="button" key={g.src} className={'gal-tile'} aria-label={'Open photo ' + (i + 1) + ': ' + g.alt} onClick={() => setOpen(i)}>
                                <img src={g.src} alt="" width={g.w} height={g.h} loading={i < 3 ? 'eager' : 'lazy'} />
                            </button>
                        ))}
                    </div>
                </div>
            </main>
            <Footer />
            {open !== null && <Lightbox items={GALLERY} index={open} onClose={() => setOpen(null)} onIndex={setOpen} />}
        </>
    );
}
