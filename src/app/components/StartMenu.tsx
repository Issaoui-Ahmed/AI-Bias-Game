'use client';

import React from 'react';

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
        { icon: '📁', label: 'Programs' },
        { icon: '📄', label: 'Documents' },
        { icon: '⚙️', label: 'Settings' },
        { icon: '🔍', label: 'Find' },
        { icon: '❓', label: 'Help' },
        { icon: '▶️', label: 'Run...' },
        { divider: true, icon: '', label: '' },
        { icon: '🔌', label: 'Shut Down...', onClick: onShutdown },
    ];

    return (
        <div className="start-menu border-raised" onClick={(e) => e.stopPropagation()}>
            {/* Sidebar with Windows text */}
            <div className="start-menu-sidebar">
                <span>Windows 95</span>
            </div>

            {/* Menu content */}
            <div className="start-menu-content">
                {menuItems.map((item, index) =>
                    item.divider ? (
                        <div key={index} className="menu-divider" />
                    ) : (
                        <div
                            key={index}
                            className="menu-item"
                            onClick={() => {
                                item.onClick?.();
                                if (!item.onClick) onClose();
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
