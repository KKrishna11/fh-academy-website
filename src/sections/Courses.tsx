import React, { useState } from 'react';
import { COURSES, Course } from '../data/courses';
import { scrollToId } from '../lib/scroll';
import { setPrefillCourse } from '../lib/nav';

function CourseCard({ course }: { course: Course }) {
    const [open, setOpen] = useState(false);
    return (
        <article className={'course' + (course.featured ? ' is-featured' : '')}>
            <div className="course-media">
                <img src={course.photo} alt={course.alt} loading="lazy" decoding="async" style={{ objectPosition: course.pos }} />
                <span className="course-num" aria-hidden="true">{String(course.number).padStart(2, '0')}</span>
                {course.featured && <span className="course-flag">The signature course</span>}
            </div>
            <div className="course-body">
                <h3 className="course-name">{course.name}</h3>
                <p className="course-desc">{course.about}</p>
                <div className="course-meta">
                    <span className="course-duration">{course.duration}</span>
                    <span className="course-price">{course.price}</span>
                </div>
                <a className="course-enquire" href="#enquire" onClick={(e) => { setPrefillCourse(course.name); window.dispatchEvent(new Event('prefill-course')); scrollToId('enquire')(e); }}>Enquire about this course</a>
                <div className={'acc' + (open ? ' is-open' : '')}>
                    <button
                        type="button"
                        className="acc-head"
                        aria-expanded={open}
                        onClick={() => setOpen((v) => !v)}
                    >
                        What&apos;s taught
                        <span className="acc-icon" aria-hidden="true" />
                    </button>
                    <div className="acc-panel">
                        <div className="acc-panel-in">
                            <ul>
                                {course.taught.map((t) => <li key={t}>{t}</li>)}
                            </ul>
                            {course.note && <p className="course-note">{course.note}</p>}
                        </div>
                    </div>
                </div>
            </div>
        </article>
    );
}

export function Courses() {
    return (
        <section className="section" id="courses">
            <div className="wrap">
                <div className="section-head">
                    <div className="sh-copy">
                        <p className="eyebrow rv">03 · The Collection</p>
                        <h2 className="h-display rv">Seven courses, <em>one standard</em></h2>
                    </div>
                    <div className="sh-note">
                        <p className="fine rv">
                            Every course runs three days, hands-on, with daily model work.
                            2027 dates and entry requirements are confirmed by the Academy at enrolment.
                        </p>
                    </div>
                </div>
                <div className="course-grid">
                    {COURSES.map((c, i) => (
                        <div key={c.number} className={'course-cell ' + c.span + ' rv'} style={{ transitionDelay: `${(i % 3) * 0.08}s` }}>
                            <CourseCard course={c} />
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
