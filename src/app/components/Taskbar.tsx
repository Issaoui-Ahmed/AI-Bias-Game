'use client';

import React from 'react';
import Image from 'next/image';
import StartButton from './StartButton';
import SystemTray from './SystemTray';

interface TaskbarWindow {
    id: string;
    title: string;
    icon: string;
}

interface TaskbarProps {
    startMenuOpen: boolean;
    onStartClick: () => void;
    windows: TaskbarWindow[];
    activeWindowId: string | null;
    onWindowClick: (id: string) => void;
}

export default function Taskbar({
    startMenuOpen,
    onStartClick,
    windows,
    activeWindowId,
    onWindowClick,
}: TaskbarProps) {
    return (
        <div className="taskbar">
            {/* Start Button */}
            <StartButton active={startMenuOpen} onClick={onStartClick} />

            {/* Divider */}
            <div
                style={{
                    width: '2px',
                    height: '24px',
                    borderLeft: '1px solid var(--win-black)',
                    borderRight: '1px solid var(--shell-divider-strong)',
                }}
            />

            {/* Open Windows */}
            <div className="taskbar-items">
                {windows.map((win) => (
                    <div
                        key={win.id}
                        className={`taskbar-item border-raised ${activeWindowId === win.id ? 'active' : ''}`}
                        onClick={() => onWindowClick(win.id)}
                    >
                        <span className="icon">
                            {win.icon.startsWith('/') ? (
                                <Image
                                    src={win.icon}
                                    alt=""
                                    width={16}
                                    height={16}
                                    draggable={false}
                                    style={{ objectFit: 'contain', display: 'block' }}
                                />
                            ) : (
                                win.icon
                            )}
                        </span>
                        <span>{win.title}</span>
                    </div>
                ))}
            </div>

            {/* System Tray */}
            <SystemTray />
        </div>
    );
}
