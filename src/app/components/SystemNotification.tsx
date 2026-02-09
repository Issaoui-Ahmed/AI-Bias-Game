'use client';

import React from 'react';

interface SystemNotificationProps {
    onOpenMail: () => void;
    onClose: () => void;
}

export default function SystemNotification({ onOpenMail, onClose }: SystemNotificationProps) {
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
                <div className="window-title">New Message</div>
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
                    <span style={{ fontSize: '32px' }}>✉️</span>
                    <span style={{ fontSize: '14px' }}>1 Unread Message</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'center', width: '100%' }}>
                    <button
                        onClick={onOpenMail}
                        style={{ padding: '6px 20px', minWidth: '100px' }}
                        className="border-raised"
                    >
                        Open Mail
                    </button>
                </div>
            </div>
        </div>
    );
}
