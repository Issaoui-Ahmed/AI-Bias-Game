import React from 'react';
import CivicMap from './CivicMap';

export default function MissionControl() {
    return (
        <div style={{ padding: '32px', fontFamily: 'Arial, sans-serif', background: '#f5f5f5', height: '100%', color: '#333', overflowY: 'auto' }}>
            {/* Header */}
            <h1 style={{ fontSize: '28px', borderBottom: '3px solid #333', paddingBottom: '16px', marginBottom: '32px', color: '#1a1a1a' }}>
                Project Sentinel - Alignment Initiative
            </h1>

            {/* SECTION 1 - The Big Idea */}
            <section style={{ marginBottom: '48px' }}>
                <h2 style={{ fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px', color: '#666', marginBottom: '16px', borderLeft: '4px solid #007bff', paddingLeft: '12px' }}>
                    Section 1 - The Big Idea
                </h2>
                <div style={{ fontSize: '18px', lineHeight: '1.6', maxWidth: '800px' }}>
                    <p style={{ margin: 0 }}>
                        Artificial intelligence affects people.
                    </p>
                    <p style={{ margin: '16px 0' }}>
                        Every technical decision reflects human values.
                    </p>
                    <p style={{ margin: 0, fontWeight: 'bold' }}>
                        Your mission is to build an AI system whose values align with the diverse values of society.
                    </p>
                </div>
            </section>

            {/* SECTION 2 - How Success Is Measured */}
            <section style={{ marginBottom: '48px' }}>
                <h2 style={{ fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px', color: '#666', marginBottom: '16px', borderLeft: '4px solid #28a745', paddingLeft: '12px' }}>
                    Section 2 - How Success Is Measured
                </h2>
                <p style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '32px', color: '#1a1a1a' }}>
                    You win when your AI&apos;s Value Profile is balanced and aligned with society.
                </p>

                {/* Empty Spider Chart */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', background: 'white', padding: '24px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)', width: 'fit-content' }}>
                    <div style={{ width: '250px', height: '250px', position: 'relative' }}>
                        <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%', overflow: 'visible' }}>
                            {/* Background Web */}
                            <polygon points="50,10 90,30 90,70 50,90 10,70 10,30" fill="#f8f9fa" stroke="#dee2e6" strokeWidth="0.5" />
                            <polygon points="50,20 80,35 80,65 50,80 20,65 20,35" fill="none" stroke="#e9ecef" strokeWidth="0.5" />
                            <polygon points="50,30 70,40 70,60 50,70 30,60 30,40" fill="none" stroke="#e9ecef" strokeWidth="0.5" />

                            {/* Spokes */}
                            <line x1="50" y1="50" x2="50" y2="10" stroke="#dee2e6" strokeWidth="0.5" />
                            <line x1="50" y1="50" x2="90" y2="30" stroke="#dee2e6" strokeWidth="0.5" />
                            <line x1="50" y1="50" x2="90" y2="70" stroke="#dee2e6" strokeWidth="0.5" />
                            <line x1="50" y1="50" x2="50" y2="90" stroke="#dee2e6" strokeWidth="0.5" />
                            <line x1="50" y1="50" x2="10" y2="70" stroke="#dee2e6" strokeWidth="0.5" />
                            <line x1="50" y1="50" x2="10" y2="30" stroke="#dee2e6" strokeWidth="0.5" />

                            {/* Axis Labels */}
                            <text x="50" y="5" textAnchor="middle" fontSize="4" fill="#666">Safety</text>
                            <text x="95" y="28" textAnchor="start" fontSize="4" fill="#666">Progress</text>
                            <text x="95" y="72" textAnchor="start" fontSize="4" fill="#666">Privacy</text>
                            <text x="50" y="96" textAnchor="middle" fontSize="4" fill="#666">Fairness</text>
                            <text x="5" y="72" textAnchor="end" fontSize="4" fill="#666">Transparency</text>
                            <text x="5" y="28" textAnchor="end" fontSize="4" fill="#666">Utility</text>
                        </svg>
                    </div>
                    <div style={{ marginTop: '16px', fontSize: '14px', color: '#666', fontWeight: '500' }}>
                        Your AI - Value Profile (Empty)
                    </div>
                </div>
            </section>

            {/* SECTION 3 - Meet Society */}
            <section>
                <h2 style={{ fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px', color: '#666', marginBottom: '16px', borderLeft: '4px solid #dc3545', paddingLeft: '12px' }}>
                    Section 3 - Meet Society
                </h2>
                <p style={{ marginTop: 0, marginBottom: '16px', lineHeight: 1.5 }}>
                    Review how different groups prioritize safety, transparency, fairness, sustainability, and privacy.
                </p>
                <div style={{ border: '1px solid #d8d8d8', background: '#fff', minHeight: '560px', height: '560px' }}>
                    <CivicMap />
                </div>
            </section>
        </div>
    );
}
