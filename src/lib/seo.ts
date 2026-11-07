import { useEffect } from 'react';
import { SITE_URL } from '../config/env';

type Seo = { title: string; description: string; path: string; jsonLd?: object[] };

function setMeta(attr: 'name' | 'property', key: string, content: string) {
    let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
    if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
    el.setAttribute('content', content);
}

/** Per-page title, description, canonical, Open Graph and JSON-LD. Works for client-side routes. */
export function useSeo({ title, description, path, jsonLd }: Seo) {
    useEffect(() => {
        document.title = title;
        setMeta('name', 'description', description);
        setMeta('property', 'og:title', title);
        setMeta('property', 'og:description', description);
        setMeta('property', 'og:type', 'website');
        setMeta('name', 'twitter:card', 'summary_large_image');
        if (SITE_URL) {
            const url = SITE_URL + path;
            setMeta('property', 'og:url', url);
            let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
            if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.appendChild(link); }
            link.href = url;
        }
        document.head.querySelectorAll('script[data-seo-ld]').forEach((n) => n.remove());
        (jsonLd ?? []).forEach((obj) => {
            const s = document.createElement('script');
            s.type = 'application/ld+json';
            s.setAttribute('data-seo-ld', '1');
            s.textContent = JSON.stringify(obj);
            document.head.appendChild(s);
        });
        return () => { document.head.querySelectorAll('script[data-seo-ld]').forEach((n) => n.remove()); };
    }, [title, description, path, jsonLd]);
}
