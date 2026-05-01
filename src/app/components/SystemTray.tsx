'use client';

import React, { useState, useEffect } from 'react';
import { getRetroMasterVolume, setRetroMasterVolume } from '@/app/lib/sound';

export default function SystemTray() {
    const [time, setTime] = useState<string>('');
    const [masterVolume, setMasterVolume] = useState<number>(() =>
        Math.round(getRetroMasterVolume() * 100)
    );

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

    const applyVolumeChange = (value: string) => {
        const nextVolume = Number(value);
        setMasterVolume(nextVolume);
        setRetroMasterVolume(nextVolume / 100);
    };

    return (
        <div className="system-tray border-sunken">
            <div className="music-volume-control">
                <span className="music-volume-label">VOL</span>
                <input
                    type="range"
                    min={0}
                    max={100}
                    value={masterVolume}
                    onInput={(event) => applyVolumeChange(event.currentTarget.value)}
                    onChange={(event) => applyVolumeChange(event.currentTarget.value)}
                    className="music-slider"
                    aria-label="Volume"
                />
            </div>
            <span className="system-clock">{time}</span>
        </div>
    );
}
