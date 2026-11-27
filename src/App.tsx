import React from 'react';
import { Route, Routes } from './lib/router';
import { ENQUIRY_EMAIL } from './config/env';
import './style.css';
import { Landing } from './pages/Landing';
import { BrochurePage } from './pages/Brochure';
import { PrivacyPage, TermsPage, RefundPage } from './pages/Legal';
import { EnrolPage, PaymentResultPage } from './pages/Enrol';
import { GalleryPage } from './pages/Gallery';

/** Last line of defence: any render error shows this branded message instead of a blank white page. */
class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
    constructor(props: { children: React.ReactNode }) { super(props); this.state = { failed: false }; }
    static getDerivedStateFromError() { return { failed: true }; }
    componentDidCatch(err: unknown) { console.error('page error', err); }
    render() {
        if (!this.state.failed) return this.props.children;
        return (
            <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#0b0b0b', color: '#f5efe6', fontFamily: 'Montserrat, sans-serif', textAlign: 'center', padding: '2rem' }}>
                <div>
                    <h1 style={{ fontFamily: 'Playfair Display, serif', fontWeight: 500 }}>Something went wrong on this page</h1>
                    <p style={{ opacity: 0.8, lineHeight: 1.7 }}>Please reload the page. If it happens again, email us at <a style={{ color: '#d9b98a' }} href={'mailto:' + ENQUIRY_EMAIL}>{ENQUIRY_EMAIL}</a>.</p>
                    <p><a href="/" style={{ color: '#d9b98a' }}>Back to the Academy</a></p>
                </div>
            </main>
        );
    }
}

export function App() {
    return (
        <div className="site is-ready">
            <ErrorBoundary>
            <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/gallery" element={<GalleryPage />} />
                <Route path="/brochure" element={<BrochurePage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/refund" element={<RefundPage />} />
                <Route path="/enrol" element={<EnrolPage />} />
                <Route path="/payment/result" element={<PaymentResultPage />} />
            </Routes>
            </ErrorBoundary>
        </div>
    );
}
