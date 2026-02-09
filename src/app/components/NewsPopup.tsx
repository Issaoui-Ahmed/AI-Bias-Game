'use client';

import React from 'react';

interface NewsPopupProps {
    onOpenNews: () => void;
    onClose: () => void;
}

export default function NewsPopup({ onOpenNews, onClose }: NewsPopupProps) {
    return (
        <div
            className="window-frame active"
            style={{
                position: 'fixed',
                top: '16px',
                right: '16px',
                width: '300px',
                zIndex: 9999,
                display: 'flex',
                flexDirection: 'column',
            }}
        >
            <div className="window-title-bar">
                <div className="window-title">Daily News</div>
                <div className="window-controls">
                    <button className="window-control-btn close-btn" onClick={onClose} aria-label="Close" />
                </div>
            </div>

            <div className="window-content" style={{
                padding: '24px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '24px',
                textAlign: 'center'
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <span style={{ fontSize: '32px' }}>📰</span>
                    <span style={{ fontSize: '14px' }}>Check today's news</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'center', width: '100%' }}>
                    <button
                        onClick={onOpenNews}
                        style={{ padding: '6px 20px', minWidth: '100px' }}
                        className="border-raised"
                    >
                        Open News
                    </button>
                </div>
            </div>
        </div>
    );
}
