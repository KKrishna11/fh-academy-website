import React from 'react';
import { Link } from '../lib/router';
import { logoLight } from '../assets/images';
import { BRAND_SITE, INSTAGRAM_URL } from '../data/site';
import { COURSES } from '../data/courses';
import { scrollToId } from '../lib/scroll';
import { setPendingScroll } from '../lib/nav';

function FLink({ id, home, children }: { id: string; home: boolean; children: React.ReactNode }) {
    if (home) return <a href={'#' + id} onClick={scrollToId(id)}>{children}</a>;
    return <Link to="/" onClick={() => setPendingScroll(id)}>{children}</Link>;
}

export function Footer({ home = false }: { home?: boolean }) {
    return (
        <footer className="footer">
            <div className="footer-top">
                <div className="wrap">
                    <div className="footer-grid">
                        <div className="footer-brand">
                            <img src={logoLight} alt="Florian Hurel Hair Couture & Spa Academy" />
                            <p>
                                The education arm of Florian Hurel Hair Couture &amp; Spa.
                                Seven hands-on courses for 2027, taught in small groups,
                                with daily model work.
                            </p>
                        </div>
                        <nav className="footer-col" aria-label="Explore">
                            <p className="footer-head">Explore</p>
                            <FLink id="academy" home={home}>The Academy</FLink>
                            <FLink id="founder" home={home}>The Founder</FLink>
                            <FLink id="courses" home={home}>Courses</FLink>
                            <FLink id="experience" home={home}>Experience</FLink>
                            {/* Brochure link hidden at the Academy's request (2026-11-08); page kept at /brochure but unlinked */}
                            <FLink id="faq" home={home}>FAQ</FLink>
                        </nav>
                        <nav className="footer-col" aria-label="Courses">
                            <p className="footer-head">Courses</p>
                            {COURSES.map((c) => <FLink key={c.number} id="courses" home={home}>{c.name}</FLink>)}
                        </nav>
                        <div className="footer-col wide">
                            <p className="footer-head">Contact</p>
                            <p>
                                <FLink id="enquire" home={home}>Send an enquiry</FLink>
                            </p>
                            <p><Link to="/enrol">Enrol in a batch</Link></p>
                            <p>
                                <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" style={{ display: 'inline', padding: 0 }}>@florianhurelhaircoutureandspa</a>
                            </p>
                            <p>
                                <a href={BRAND_SITE} target="_blank" rel="noopener noreferrer" style={{ display: 'inline', padding: 0 }}>florianhurelhaircouture.com</a>
                            </p>
                        </div>
                    </div>
                </div>
            </div>
            <div className="footer-bar">
                <div className="wrap">
                    <span>© 2027 Florian Hurel Academy</span>
                    <span className="footer-legal"><Link to="/privacy">Privacy Policy</Link> · <Link to="/terms">Terms &amp; Conditions</Link> · <Link to="/refund">Refund Policy</Link></span>
                </div>
            </div>
        </footer>
    );
}
