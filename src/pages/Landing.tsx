import React, { useEffect } from 'react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { Hero } from '../sections/Hero';
import { StatsBar } from '../sections/StatsBar';
import { Marquee } from '../sections/Marquee';
import { About } from '../sections/About';
import { Founder } from '../sections/Founder';
import { Courses } from '../sections/Courses';
import { Experience } from '../sections/Experience';
import { Artistry } from '../sections/Artistry';
import { GalleryStrip } from '../sections/GalleryStrip';
// import { BrochureSection } from '../sections/BrochureSection'; // hidden at the Academy's request (2026-11-08); file kept
import { Faq, FAQ_ITEMS } from '../sections/Faq';
import { Enquire } from '../sections/Enquire';
import { BRAND_SITE, INSTAGRAM_URL } from '../data/site';
import { takePendingScroll } from '../lib/nav';
import { useReveal } from '../lib/useReveal';
import { useSeo } from '../lib/seo';
import { jumpToId, scrollToTopNow } from '../lib/scroll';

const LANDING_LD: object[] = [
    {
        '@context': 'https://schema.org', '@type': 'EducationalOrganization',
        name: 'Florian Hurel Academy',
        description: 'The education arm of Florian Hurel Hair Couture & Spa. Hands-on hair courses for 2027, to be announced.',
        parentOrganization: { '@type': 'Organization', name: 'Florian Hurel Hair Couture & Spa', url: BRAND_SITE },
        sameAs: [INSTAGRAM_URL, BRAND_SITE],
    },
    {
        '@context': 'https://schema.org', '@type': 'FAQPage',
        mainEntity: FAQ_ITEMS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    },
];

export function Landing() {
    useSeo({
        title: 'Florian Hurel Academy 2027 | Courses to be announced',
        description: 'Hands-on hair courses for 2027, taught in small groups by the creative team of Florian Hurel Hair Couture & Spa. Courses to be announced.',
        path: '/', jsonLd: LANDING_LD,
    });
    useReveal();
    useEffect(() => {
        const id = takePendingScroll();
        if (id) requestAnimationFrame(() => requestAnimationFrame(() => jumpToId(id)));
        else scrollToTopNow();
    }, []);
    return (
        <>
            <Navbar />
            <main>
                <Hero />
                <StatsBar />
                <Marquee />
                <About />
                <Founder />
                <Courses />
                <Experience />
                <Artistry />
                <GalleryStrip />
                {/* <BrochureSection /> hidden at the Academy's request (2026-11-08); section file kept */}
                <Faq />
                <Enquire />
            </main>
            <Footer home />
        </>
    );
}
