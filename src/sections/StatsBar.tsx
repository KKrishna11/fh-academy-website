import React from 'react';

export function StatsBar() {
    const stats = [
        { value: '2027', label: 'Courses to be announced' },
        { value: '3', label: 'Days, every course' },
        { value: 'Daily', label: 'Hands-on model work' },
        { value: 'FH', label: 'Led by Florian & team' },
    ];
    return (
        <div className="stats-bar">
            <div className="wrap">
                {stats.map((s) => (
                    <div className="stat" key={s.label}><b>{s.value}</b><span>{s.label}</span></div>
                ))}
            </div>
        </div>
    );
}
