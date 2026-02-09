'use client';

import React from 'react';

interface StartButtonProps {
    active: boolean;
    onClick: () => void;
}

export default function StartButton({ active, onClick }: StartButtonProps) {
    return (
        <button
            className={`start-button border-raised ${active ? 'active' : ''}`}
            onClick={onClick}
        >
            {/* Windows logo using colored squares */}
            <div
                className="win-logo"
                style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '1px',
                    width: '16px',
                    height: '16px',
                }}
            >
                <div style={{ background: '#FF0000' }}></div>
                <div style={{ background: '#00FF00' }}></div>
                <div style={{ background: '#0000FF' }}></div>
                <div style={{ background: '#FFFF00' }}></div>
            </div>
            <span>Start</span>
        </button>
    );
}
