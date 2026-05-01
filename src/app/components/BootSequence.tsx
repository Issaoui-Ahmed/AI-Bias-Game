'use client';

import React, { useEffect, useState } from 'react';
import { playRetroSound, unlockRetroAudio } from '@/app/lib/sound';

interface BootSequenceProps {
    onComplete: () => void;
    mode?: 'start' | 'conclusion';
}

export default function BootSequence({ onComplete, mode = 'start' }: BootSequenceProps) {
    const [isStarting, setIsStarting] = useState(false);
    const isConclusion = mode === 'conclusion';

    useEffect(() => {
        if (isConclusion) return;

        const handleStart = (event: KeyboardEvent) => {
            if (event.key !== 'Enter' || event.repeat || isStarting) return;

            event.preventDefault();
            unlockRetroAudio();
            playRetroSound('login_click');
            playRetroSound('login_progress');
            setIsStarting(true);

            window.setTimeout(() => {
                onComplete();
            }, 420);
        };

        window.addEventListener('keydown', handleStart);
        return () => {
            window.removeEventListener('keydown', handleStart);
        };
    }, [isConclusion, isStarting, onComplete]);

    useEffect(() => {
        if (!isConclusion) return;

        playRetroSound('login_progress');
        const timerId = window.setTimeout(() => {
            onComplete();
        }, 4300);

        return () => window.clearTimeout(timerId);
    }, [isConclusion, onComplete]);

    return (
        <div className={`boot-splash${isConclusion ? ' conclusion' : ''}`}>
            <div className="boot-splash-grid" aria-hidden="true" />
            <div className="boot-splash-stars" aria-hidden="true" />

            <div className="boot-splash-center">
                {isConclusion ? (
                    <>
                        <div className="boot-splash-title conclusion-title" aria-label="Decision Filed">
                            <span>Decision</span>
                            <span>Filed</span>
                        </div>
                        <div className="boot-splash-message">
                            The system was deployed. Your justification is now part of the record.
                        </div>
                    </>
                ) : (
                    <div className="boot-splash-title" aria-label="Save Tomorrow">
                        <span>Save</span>
                        <span>Tomorrow</span>
                    </div>
                )}
                <div className="boot-splash-cta">
                    {isConclusion ? 'RETURNING TO START' : isStarting ? 'SYSTEM STARTING' : 'PRESS ENTER'}
                </div>
            </div>

            <div className="boot-splash-credit">Developed by CRAiEDL</div>
        </div>
    );
}
