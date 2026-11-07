import React from 'react';
import { glance } from '../assets/images';

export function About() {
    return (
        <section className="section" id="academy">
            <div className="wrap">
                <div className="about-grid">
                    <div className="about-copy">
                        <p className="eyebrow rv">01 · The Academy</p>
                        <h2 className="h-display rv">An education in <em>precision,</em> artistry and couture discipline</h2>
                        <p className="lede first rv">
                            The Florian Hurel Hair Academy distils years of session, salon and editorial
                            work into seven compact courses for 2027. Small groups, models every day,
                            and direct time with the creative team behind the collections.
                        </p>
                        <ul className="about-points rv">
                            <li><b>Hands-on</b> Demonstrations each morning, guided practice on models every day.</li>
                            <li><b>Small groups</b> Direct time with the educators, with room for questions throughout.</li>
                            <li><b>Salon-first</b> Techniques chosen to carry straight back to the salon floor.</li>
                        </ul>
                    </div>
                    <figure className="about-media rv">
                        <div className="frame mask">
                            <img src={glance} alt="Model from the Florian Hurel collection with long, sculpted waves" loading="lazy" decoding="async" />
                        </div>
                        <figcaption>From the Academy's 2027 course reference</figcaption>
                    </figure>
                </div>
            </div>
        </section>
    );
}
