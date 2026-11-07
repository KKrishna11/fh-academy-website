import React from 'react';
import { florianAtWork, florianPortrait } from '../assets/images';

export function Founder() {
    return (
        <section className="section founder" id="founder">
            <div className="wrap">
                <div className="founder-grid">
                    <div className="founder-media">
                        <div className="main-img mask">
                            <img src={florianAtWork} alt="Florian Hurel styling a client's hair in the salon" loading="lazy" decoding="async" />
                        </div>
                        <div className="small-img rv">
                            <img src={florianPortrait} alt="Portrait of Florian Hurel, Founder and Creative Director" loading="lazy" decoding="async" />
                        </div>
                    </div>
                    <div className="founder-copy">
                        <p className="eyebrow rv">02 · The Founder</p>
                        <h2 className="h-display rv">Florian <em>Hurel</em></h2>
                        <p className="founder-role rv">Founder &amp; Creative Director</p>
                        <p className="lede rv">
                            Celebrity hairstylist and founder of Florian Hurel Hair Couture &amp; Spa,
                            with ateliers across Mumbai, Pune, Ahmedabad and Hyderabad. The Academy is
                            where his session, salon and editorial practice is passed on, course by course,
                            to the next generation of hair professionals.
                        </p>
                        <blockquote className="founder-quote rv">
                            “Beauty is not a transaction, but a transformation, composed one visit at a time.”
                            <footer>Florian Hurel</footer>
                        </blockquote>
                    </div>
                </div>
            </div>
        </section>
    );
}
