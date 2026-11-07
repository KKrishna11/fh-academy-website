import { useEffect } from 'react';

/** One-shot scroll reveal. Uses IntersectionObserver and only animates opacity/transform (GPU friendly). */
export function useReveal(dep?: unknown) {
    useEffect(() => {
        const els = Array.from(document.querySelectorAll<HTMLElement>('.rv:not(.is-visible)'));
        if (!('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('is-visible')); return; }
        const io = new IntersectionObserver((entries) => {
            entries.forEach((en) => {
                if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); }
            });
        }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
        els.forEach((e) => io.observe(e));
        return () => io.disconnect();
    }, [dep]);
}
