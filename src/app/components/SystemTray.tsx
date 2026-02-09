'use client';

import React, { useState, useEffect } from 'react';

export default function SystemTray() {
    const [time, setTime] = useState<string>('');

    useEffect(() => {
        const updateTime = () => {
            const now = new Date();
            setTime(
                now.toLocaleTimeString('en-US', {
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true,
                })
            );
        };

        updateTime();
        const interval = setInterval(updateTime, 1000);
        return () => clearInterval(interval);
    }, []);

    return (
        <div className="system-tray border-sunken">
            {/* Volume icon */}
            <span style={{ fontSize: '14px' }}>🔊</span>
            {/* Clock */}
            <span className="system-clock">{time}</span>
        </div>
    );
}
