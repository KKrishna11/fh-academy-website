import React from 'react';
import { FlipBook } from '../components/FlipBook';
import { Link } from '../lib/router';

export function BrochureSection() {
    return (
        <section className="section brochure" id="brochure">
            <div className="wrap">
                <div className="brochure-grid">
                    <div className="brochure-copy">
                        <p className="eyebrow rv">06 · The Brochure</p>
                        <h2 className="h-display rv">Read it <em>page by page</em></h2>
                        <p className="lede rv">
                            The full 2027 course reference as a flipbook: every course, every detail,
                            exactly as the Academy published it. Tap the page edges, swipe, or use the arrows.
                        </p>
                        <div className="rv">
                            <Link className="btn btn-solid" to="/brochure">Open the full brochure</Link>
                            {" "}<a className="btn btn-ghost" href="/FH-Academy-2027-Brochure.pdf" download="FH-Academy-2027-Brochure.pdf">Download brochure (PDF)</a>
                        </div>
                    </div>
                    <div className="brochure-stage rv">
                        <FlipBook compact />
                    </div>
                </div>
            </div>
        </section>
    );
}
