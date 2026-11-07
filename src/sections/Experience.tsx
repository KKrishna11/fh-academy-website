import React from 'react';
import { florianAtWork } from '../assets/images';

export function Experience() {
    const cols = [
        {
            n: 'Step 01',
            title: 'Demonstrations',
            text: 'Each topic opens with the educators working live on models: the thinking, the sectioning, the finish, explained as it happens.',
        },
        {
            n: 'Step 02',
            title: 'Daily model work',
            text: 'You practise on models every day of the course, repeating each technique until it is precise, repeatable and your own.',
        },
        {
            n: 'Step 03',
            title: 'Guidance throughout',
            text: 'Small groups and an open format mean direct time with the creative team, with questions welcome at every stage.',
        },
    ];
    return (
        <section className="section experience" id="experience">
            <div className="wrap">
                <div className="section-head">
                    <div className="sh-copy">
                        <p className="eyebrow rv">04 · The Experience</p>
                        <h2 className="h-display rv">Three days. Models daily. <em>Mastery by doing.</em></h2>
                    </div>
                    <div className="sh-note">
                        <p className="fine rv" style={{ color: 'rgba(240,231,214,.6)' }}>
                            The same format runs across the collection: watch it done, do it yourself, refine it with the team.
                        </p>
                    </div>
                </div>
                <div className="exp-cols">
                    {cols.map((c, i) => (
                        <div className="exp-col rv" style={{ transitionDelay: `${i * 0.1}s` }} key={c.n}>
                            <b>{c.n}</b>
                            <h3>{c.title}</h3>
                            <p>{c.text}</p>
                        </div>
                    ))}
                </div>
                <figure className="exp-media mask" style={{ margin: 0 }}>
                    <img src={florianAtWork} alt="Florian Hurel at work on a client's hair during a session" loading="lazy" decoding="async" />
                    <figcaption>In the atelier</figcaption>
                </figure>
            </div>
        </section>
    );
}
