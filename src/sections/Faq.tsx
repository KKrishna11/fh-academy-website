import React from 'react';
import { COURSES } from '../data/courses';

export const FAQ_ITEMS: { q: string; a: string }[] = [
    { q: 'How long are the courses?', a: 'Every course runs three days, hands-on, with daily model work.' },
    { q: 'When are the 2027 dates?', a: 'Dates for the 2027 collection are confirmed by the Academy at enrolment.' },
    { q: 'Do I need experience?', a: 'It depends on the course. Salon Intensive Cut & Colour is for qualified or experienced hairdressers. Barbering is open to all experience levels. The Self Grooming Class is open to everyone and needs no experience. Entry requirements for the other courses are confirmed by the Academy at enrolment.' },
    { q: 'How much do the courses cost?', a: `Prices run from ${COURSES.find((c) => c.number === 7)?.price} for the Self Grooming Class to ${COURSES.find((c) => c.number === 4)?.price} for Photographic / Editorial with Florian Hurel. Each course price is listed in the courses section.` },
    { q: 'Which course is right for me?', a: 'Read the seven course descriptions in the courses section, then send an enquiry. The Academy team replies with dates and recommends the right course for your experience and goals.' },
    { q: 'How do I enquire?', a: 'Use the enquiry form below. It is sent to the Florian Hurel Hair Couture & Spa team, who reply with dates and next steps.' },
];

export function Faq() {
    return (
        <section className="section faq" id="faq">
            <div className="wrap">
                <div className="section-head">
                    <div className="sh-copy">
                        <p className="eyebrow rv">07 · Questions</p>
                        <h2 className="h-display rv">Good to <em>know</em></h2>
                    </div>
                </div>
                <div className="faq-list rv">
                    {FAQ_ITEMS.map((f) => (
                        <details key={f.q} className="faq-item">
                            <summary>{f.q}<span className="acc-icon" aria-hidden="true" /></summary>
                            <p>{f.a}</p>
                        </details>
                    ))}
                </div>
            </div>
        </section>
    );
}
