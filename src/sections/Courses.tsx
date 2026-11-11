import React from 'react';
import { scrollToId } from '../lib/scroll';

export function Courses() {
    return (
        <section className="section" id="courses">
            <div className="wrap">
                <div className="section-head">
                    <div className="sh-copy">
                        <p className="eyebrow rv">03 · The Collection</p>
                        <h2 className="h-display rv">Courses to be <em>announced</em></h2>
                    </div>
                    <div className="sh-note">
                        <p className="fine rv">
                            The 2027 courses are being finalised by the Academy and will be announced here.
                            Send an enquiry and the Academy team will tell you first.
                        </p>
                    </div>
                </div>
                <div className="course-grid">
                    <div className="course-cell s7 rv">
                        <article className="course">
                            <div className="course-body">
                                <h3 className="course-name">Courses to be announced</h3>
                                <p className="course-desc">
                                    The 2027 course collection is being finalised. As soon as the Academy
                                    confirms the courses, they will be listed here with dates and details.
                                </p>
                                <a className="course-enquire" href="#enquire" onClick={scrollToId('enquire')}>Send an enquiry</a>
                            </div>
                        </article>
                    </div>
                </div>
            </div>
        </section>
    );
}
