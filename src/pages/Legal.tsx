import React, { useLayoutEffect } from 'react';
import { useSeo } from '../lib/seo';
import { scrollToTopNow } from '../lib/scroll';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { LEGAL as L } from '../data/legal-config';

export type LegalKey = 'terms' | 'refund' | 'privacy';
type BodyProps = { openLegal?: (k: LegalKey) => void };
/** Inside the Enrol modal a policy link opens another policy in the same modal; elsewhere it is a normal link. */
function LegalLink({ to, openLegal, children }: { to: LegalKey; openLegal?: (k: LegalKey) => void; children: React.ReactNode }) {
    if (!openLegal) return <a href={'/' + to}>{children}</a>;
    return <button type="button" className="linkish" onClick={() => openLegal(to)}>{children}</button>;
}
export const LEGAL_TITLES: Record<LegalKey, string> = { terms: 'Terms & Conditions', refund: 'Cancellation & Refund Policy', privacy: 'Privacy Policy' };
export const LEGAL_BODIES: Record<LegalKey, (p: BodyProps) => React.ReactElement> = { terms: TermsBody, refund: RefundBody, privacy: PrivacyBody };

function Shell({ title, path, desc, children }: { title: string; path: string; desc: string; children: React.ReactNode }) {
    useSeo({ title: `${title} | ${L.brand}`, description: desc, path });
    useLayoutEffect(() => { scrollToTopNow(); }, []);
    return (
        <>
            <Navbar minimal />
            <main className="legal-page">
                <div className="wrap legal-wrap">
                    <p className="eyebrow">{L.brand}</p>
                    <h1 className="h-display">{title}</h1>
                    <p className="fine">Last updated {L.updated}</p>
                    {children}
                </div>
            </main>
            <Footer />
        </>
    );
}

export function PrivacyBody({ openLegal }: BodyProps) {
    return (
        <>
            <p>This policy explains what {L.brand}, the education arm of {L.parent} ({L.legalEntity}), does with your personal information when you use this website, send an enquiry or enrol in a course.</p>
            <h2>What we collect</h2>
            <ul>
                <li>Details you give us: name, email, phone or WhatsApp number, city, the course you are interested in, your experience level and any message you write.</li>
                <li>Enrolment details: the course and batch you booked, the amount, and payment references (order number, payment ID and bank reference) from our payment gateway.</li>
                <li>How you found us: the page you landed on, the website that referred you and campaign tags in the link (for example utm_source), so we know which advertising and search work.</li>
            </ul>
            <p>We never see or store your card, UPI or bank login details. Payments are taken on the hosted page of our payment gateway, CCAvenue, which is responsible for that information.</p>
            <h2>Why we use it</h2>
            <ul>
                <li>To answer your enquiry and tell you about dates and next steps.</li>
                <li>To process your enrolment, take payment, confirm your seat and keep records of your registration.</li>
                <li>To contact you about courses and Academy news, because you agreed to this when you submitted the form. You can ask us to stop at any time.</li>
                <li>To understand which marketing works and to improve the website.</li>
            </ul>
            <h2>Who we share it with</h2>
            <ul>
                <li>CCAvenue, to process your payment.</li>
                <li>Zenoti, the software {L.parent} uses to manage bookings and customer records, so your registration is recorded.</li>
                <li>Our website hosting and email providers, who handle data only to run the service for us.</li>
                <li>Authorities, where the law requires it.</li>
            </ul>
            <p>We do not sell your personal information.</p>
            <h2>Cookies and analytics</h2>
            <p>This website may use analytics and advertising tools (such as Google Tag Manager and Meta Pixel) to measure visits and advertising results. They may set cookies. You can block cookies in your browser settings.</p>
            <h2>How long we keep it</h2>
            <p>We keep enquiry and enrolment records for as long as we need them for the purposes above, and for any period the law requires. {L.gstNote}</p>
            <h2>Your choices</h2>
            <p>You can ask to see, correct or delete the information we hold about you, or withdraw your consent to marketing, by writing to <a href={`mailto:${L.email}`}>{L.email}</a>. We will reply within a reasonable time.</p>
            <h2>Security</h2>
            <p>We use encrypted connections, restrict access to our records and keep payment secrets on the server only. No online system is perfectly secure, so we cannot promise absolute security.</p>
            <h2>Contact</h2>
            <p>{L.legalEntity}<br />{L.address}<br />Email: <a href={`mailto:${L.email}`}>{L.email}</a><br />Phone: {L.phone}<br />Complaints: {L.grievanceName}</p>
        </>
    );
}

export function PrivacyPage() {
    return (
        <Shell title="Privacy Policy" path="/privacy" desc="How Florian Hurel Hair Academy collects, uses and protects your personal information.">
            <PrivacyBody />
        </Shell>
    );
}

export function TermsBody({ openLegal }: BodyProps) {
    return (
        <>
            <p>These terms apply when you enrol in a course from {L.brand} ({L.legalEntity}, part of {L.parent}). By paying for a course you accept them.</p>
            <h2>Courses and batches</h2>
            <ul>
                <li>Each course runs as a batch of 3 consecutive days, from 10:00 AM to 5:00 PM each day. One payment books all 3 days of the batch.</li>
                <li>Course names, fees and dates are those shown on the enrolment page when you pay. Seats are limited and are confirmed only after payment succeeds.</li>
                <li>Fees are in Indian rupees. {L.gstNote}</li>
            </ul>
            <h2>Enrolling and paying</h2>
            <ul>
                <li>Payment is made online through CCAvenue. Your seat is held for a short time while you pay and released if payment is not completed.</li>
                <li>Your enrolment is confirmed when you see the confirmation page and receive our confirmation. If money was deducted but you did not get a confirmation, write to us with your order number.</li>
                <li>You must give correct details. We may cancel an enrolment made with false information.</li>
            </ul>
            <h2>Cancellation, refunds and changes</h2>
            <p>Please read our <LegalLink to="refund" openLegal={openLegal}>Cancellation &amp; Refund Policy</LegalLink>.</p>
            <h2>Attending the course</h2>
            <ul>
                <li>Please arrive on time and follow the instructions of the trainers and the salon rules.</li>
                <li>Some courses are meant for qualified or experienced hairdressers, as stated on the course page. It is your responsibility to check the course suits you.</li>
                <li>Course materials, techniques and photographs are the property of the Academy and its trainers and may not be copied or sold.</li>
                <li>We may take photographs or video during classes for the Academy&apos;s use. Tell us at enrolment if you do not want to appear.</li>
            </ul>
            <h2>Changes by the Academy</h2>
            <p>{L.academyCancelRule}</p>
            <h2>Liability</h2>
            <p>We do our best to run each course as described. To the extent the law allows, our liability for any claim about a course is limited to the fee you paid for it.</p>
            <h2>Governing law</h2>
            <p>These terms are governed by the laws of India. The courts at {L.jurisdiction} have jurisdiction.</p>
            <h2>Contact</h2>
            <p>{L.address}<br />Email: <a href={`mailto:${L.email}`}>{L.email}</a><br />Phone: {L.phone}</p>
        </>
    );
}

export function TermsPage() {
    return (
        <Shell title="Terms & Conditions" path="/terms" desc="Terms for enrolling in Florian Hurel Hair Academy courses.">
            <TermsBody />
        </Shell>
    );
}

export function RefundBody({ openLegal }: BodyProps) {
    return (
        <>
            <h2>Cancelling your enrolment</h2>
            <p>{L.refundRule}</p>
            <h2>Moving to another batch</h2>
            <p>{L.transferRule}</p>
            <h2>If the Academy cancels or reschedules</h2>
            <p>{L.academyCancelRule}</p>
            <h2>How refunds are paid</h2>
            <p>Approved refunds go back to the original payment method through CCAvenue. They are processed within {L.refundDays}, and your bank may take additional time to show the credit.</p>
            <h2>Payment failed or charged twice</h2>
            <p>If your payment failed but money left your account, it is normally returned automatically by your bank or the payment gateway. If you were charged but have no confirmation, or were charged twice, email <a href={`mailto:${L.email}`}>{L.email}</a> with your order number and we will check and correct it.</p>
            <h2>Contact</h2>
            <p>Email: <a href={`mailto:${L.email}`}>{L.email}</a><br />Phone: {L.phone}</p>
        </>
    );
}

export function RefundPage() {
    return (
        <Shell title="Cancellation & Refund Policy" path="/refund" desc="How cancellations, batch changes and refunds work at Florian Hurel Hair Academy.">
            <RefundBody />
        </Shell>
    );
}
