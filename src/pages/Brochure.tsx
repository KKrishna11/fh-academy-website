import { useSeo } from '../lib/seo';
import { useReveal } from '../lib/useReveal';
import React, { useLayoutEffect } from 'react';
import { scrollToTopNow } from '../lib/scroll';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { FlipBook } from '../components/FlipBook';
import { Link } from '../lib/router';

export function BrochurePage() {
    useSeo({ title: 'The 2027 brochure | Florian Hurel Hair Academy', description: 'Read the Florian Hurel Hair Academy 2027 course reference page by page: all seven courses, durations and prices.', path: '/brochure' });
    useReveal();
    useLayoutEffect(() => { scrollToTopNow(); }, []);
    return (
        <>
            <Navbar minimal />
            <main className="brochure-page">
                <div className="wrap">
                    <div className="section-head">
                        <div className="sh-copy">
                            <p className="eyebrow rv">The 2027 brochure</p>
                            <h1 className="h-display rv">Ten pages, <em>cover to cover</em></h1>
                        </div>
                        <div className="sh-note">
                            <p className="fine rv">Use the arrows, tap the page edges, swipe, or use your keyboard to turn.</p>
                        </div>
                    </div>
                    <div className="brochure-full rv">
                        <FlipBook hotkeys />
                    </div>
                    <div className="brochure-actions">
                        <a className="btn btn-solid" href="/FH-Academy-2027-Brochure.pdf" download="FH-Academy-2027-Brochure.pdf">Download brochure (PDF)</a>
                        {" "}<Link className="btn btn-ghost" to="/">Back to the site</Link>
                    </div>
                </div>
            </main>
            <Footer />
        </>
    );
}
