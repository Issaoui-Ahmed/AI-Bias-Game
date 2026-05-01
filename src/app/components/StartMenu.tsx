'use client';

import React from 'react';
import { playRetroSound } from '@/app/lib/sound';

interface MenuItem {
    icon: string;
    label: string;
    onClick?: () => void;
    divider?: boolean;
}

interface StartMenuProps {
    onClose: () => void;
    onShutdown: () => void;
}

export default function StartMenu({ onClose, onShutdown }: StartMenuProps) {
    const menuItems: MenuItem[] = [
        { icon: '[PRG]', label: 'Programs' },
        { icon: '[DOC]', label: 'Documents' },
        { icon: '[CFG]', label: 'Settings' },
        { icon: '[FND]', label: 'Find' },
        { icon: '[HLP]', label: 'Help' },
        { icon: '[RUN]', label: 'Run...' },
        { divider: true, icon: '', label: '' },
        { icon: '[OFF]', label: 'Shut Down...', onClick: onShutdown },
    ];

    return (
        <div className="start-menu border-raised" onClick={(event) => event.stopPropagation()}>
            <div className="start-menu-sidebar">
                <span>CRAiEDL OS</span>
            </div>

            <div className="start-menu-content">
                {menuItems.map((item, index) =>
                    item.divider ? (
                        <div key={index} className="menu-divider" />
                    ) : (
                        <div
                            key={index}
                            className="menu-item"
                            onClick={() => {
                                playRetroSound('menu_select');
                                if (item.onClick) {
                                    item.onClick();
                                    return;
                                }
                                playRetroSound('error');
                                onClose();
                            }}
                        >
                            <span className="icon">{item.icon}</span>
                            <span>{item.label}</span>
                        </div>
                    )
                )}
            </div>
        </div>
    );
}
