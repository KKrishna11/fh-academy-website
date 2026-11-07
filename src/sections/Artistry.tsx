import React from 'react';
import { artistryCollage, artistryDuo } from '../assets/images';

export function Artistry() {
    return (
        <section className="section" id="artistry">
            <div className="wrap">
                <div className="artistry-grid">
                    <div className="artistry-copy">
                        <p className="eyebrow rv">05 · Artistry</p>
                        <h2 className="h-display rv">Hair composed for the <em>camera,</em> finished for the floor</h2>
                        <p className="lede rv">
                            The Academy's work moves between the salon and the set. These frames are from
                            the same collection the courses are built on, so what you see is what you learn.
                        </p>
                    </div>
                    <div className="artistry-imgs">
                        <figure className="rv">
                            <img src={artistryCollage} alt="Four editorial hair looks from the Florian Hurel collection" loading="lazy" decoding="async" />
                            <figcaption>The collection, in four frames</figcaption>
                        </figure>
                        <figure className="a1 rv">
                            <img src={artistryDuo} alt="Two models with windblown hair in an editorial outdoor portrait" loading="lazy" decoding="async" />
                            <figcaption>On location</figcaption>
                        </figure>
                    </div>
                </div>
            </div>
        </section>
    );
}
