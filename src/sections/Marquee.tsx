import React from 'react';

export function Marquee() {
    const words = 'Cutting — Colouring — Balayage — Texture & Updos — Editorial — Barbering — Grooming — ';
    return (
        <div className="marquee" aria-hidden="true">
            <div className="marquee-track">
                {[0, 1].map((n) => <span key={n} className="marquee-run">{words}{words}</span>)}
            </div>
        </div>
    );
}
