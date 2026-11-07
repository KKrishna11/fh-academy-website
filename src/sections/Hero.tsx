import React from 'react';
import { hero } from '../assets/images';
import { Course } from '../data/courses';
import { scrollToId } from '../lib/scroll';

export function Hero() {
    return (
        <section className="hero" id="top">
            <div className="wrap">
                <div className="hero-top">
                    <span>Florian Hurel Hair Couture &amp; Spa</span>
                    <span>Academy · 2027 Course Collection</span>
                </div>
                <div className="hero-grid">
                    <div className="hero-year" aria-hidden="true">27</div>
                    <div className="hero-copy">
                        <p className="eyebrow a-fade">The Hair Academy</p>
                        <h1 className="hero-title">
                            <span className="line"><span>Where technique</span></span>
                            <span className="line"><span>becomes <em>artistry.</em></span></span>
                        </h1>
                        <p className="hero-sub a-fade">
                            Seven hands-on courses in cutting, colour, texture, editorial work and barbering,
                            taught in small groups by the creative team of Florian Hurel Hair Couture &amp; Spa.
                        </p>
                        <div className="hero-actions a-fade-2">
                            <a className="btn btn-solid" href="#courses" onClick={scrollToId('courses')}>Explore the courses</a>
                        </div>
                    </div>
                    <div className="hero-media a-fade">
                        <div className="frame">
                            <img
                                src={hero}
                                alt="Editorial portrait from the Florian Hurel collection: voluminous curly hair against an open sky"
                                {...({ fetchpriority: 'high' } as Record<string, string>)}
                            />
                        </div>
                        <span className="tag">The 2027 Collection</span>
                    </div>
                </div>
            </div>
            <a className="hero-scroll" href="#academy" onClick={scrollToId('academy')} aria-label="Scroll to the academy section">
                <span className="hero-scroll-line" aria-hidden="true" />
                <span>Scroll</span>
            </a>
        </section>
    );
}
