import type React from 'react';

/**
 * Reliable in-page jumps, including inside the hosted auto-height frame on phones.
 * Strategy: jump with scrollIntoView, then CHECK with an IntersectionObserver (which sees the real,
 * outer viewport even inside a frame) that the top of the target is actually visible. If it is not,
 * retry with other methods. Layout can still be settling (images, reveal animations), so the check
 * runs a few times. Stops as soon as the visitor touches or scrolls the page.
 */
function topVisible(el: Element): Promise<boolean> {
    return new Promise((resolve) => {
        if (!('IntersectionObserver' in window)) { resolve(true); return; }
        const io = new IntersectionObserver((entries) => {
            io.disconnect();
            const e = entries[entries.length - 1];
            resolve(e.isIntersecting && e.intersectionRect.top - e.boundingClientRect.top < 12);
        });
        io.observe(el);
    });
}

const METHODS: ((el: HTMLElement) => void)[] = [
    (el) => el.scrollIntoView({ block: 'start', behavior: 'auto' }),
    (el) => { window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY, behavior: 'auto' }); },
    (el) => el.scrollIntoView({ block: 'center', behavior: 'auto' }),
    (el) => el.scrollIntoView({ block: 'start', behavior: 'auto' }),
];

let token = 0;
export function jumpToId(id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    const mine = ++token;
    let interrupted = false;
    const stop = () => { interrupted = true; };
    window.addEventListener('touchstart', stop, { once: true, passive: true });
    window.addEventListener('wheel', stop, { once: true, passive: true });
    const touch = window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(max-width: 900px)').matches;
    // Mouse users on a normal page get the smooth glide. Phones get an instant, verified jump.
    if (!touch && window.self === window.top) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    // In the hosted auto-height frame the iframe viewport is as tall as the whole
    // document, so the IntersectionObserver check passes even when the outer page
    // never scrolled (seen on real phones). Detect that case and always run the
    // full set of jump attempts instead of trusting the visibility check.
    const autoHeightFrame = window.self !== window.top
        && window.innerHeight >= document.documentElement.scrollHeight - 2;
    let attempt = 0;
    const run = () => {
        if (interrupted || mine !== token) return;
        METHODS[Math.min(attempt, METHODS.length - 1)](el);
        window.setTimeout(async () => {
            if (interrupted || mine !== token) return;
            if (!autoHeightFrame && attempt >= 1 && await topVisible(el)) return;
            attempt += 1;
            if (attempt < 6) run();
        }, 160);
    };
    run();
}

export function scrollToId(id: string) {
    return (e: React.MouseEvent<HTMLAnchorElement>) => {
        e.preventDefault();
        jumpToId(id);
    };
}

function jumpTop() {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    document.body.scrollIntoView({ block: 'start', behavior: 'instant' as ScrollBehavior });
}

let booted = false;
/** Go to the top after a page change; repeated briefly because the hosting frame can resize late. */
export function scrollToTopNow() {
    if (!booted) { booted = true; return; }
    jumpTop();
    let stop = false;
    const cancel = () => { stop = true; };
    window.addEventListener('touchstart', cancel, { once: true, passive: true });
    window.addEventListener('wheel', cancel, { once: true, passive: true });
    [60, 200, 450, 900].forEach((ms) => setTimeout(() => { if (!stop) jumpTop(); }, ms));
}
