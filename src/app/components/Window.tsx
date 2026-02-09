'use client';

import React, { useState, useRef, useEffect } from 'react';

interface WindowProps {
    id: string;
    title: string;
    icon: string;
    initialX?: number;
    initialY?: number;
    initialWidth?: number;
    initialHeight?: number;
    isActive: boolean;
    onFocus: () => void;
    onClose: () => void;
    onMinimize: () => void;
    children?: React.ReactNode;
}

export default function Window({
    id,
    title,
    icon,
    initialX = 100,
    initialY = 50,
    initialWidth = 400,
    initialHeight = 300,
    isActive,
    onFocus,
    onClose,
    onMinimize,
    children,
}: WindowProps) {
    const [position, setPosition] = useState({ x: initialX, y: initialY });
    const [size, setSize] = useState({ width: initialWidth, height: initialHeight });
    const [isMaximized, setIsMaximized] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const dragOffset = useRef({ x: 0, y: 0 });
    const prevState = useRef({ position, size });

    const handleMouseDown = (e: React.MouseEvent) => {
        if (isMaximized) return;
        setIsDragging(true);
        dragOffset.current = {
            x: e.clientX - position.x,
            y: e.clientY - position.y,
        };
        onFocus();
    };

    useEffect(() => {
        if (!isDragging) return;

        const handleMouseMove = (e: MouseEvent) => {
            setPosition({
                x: e.clientX - dragOffset.current.x,
                y: Math.max(0, e.clientY - dragOffset.current.y),
            });
        };

        const handleMouseUp = () => {
            setIsDragging(false);
        };

        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);
        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isDragging]);

    const handleMaximize = () => {
        if (isMaximized) {
            setPosition(prevState.current.position);
            setSize(prevState.current.size);
        } else {
            prevState.current = { position, size };
            setPosition({ x: 0, y: 0 });
            // Account for taskbar height
            setSize({
                width: window.innerWidth,
                height: window.innerHeight - 32,
            });
        }
        setIsMaximized(!isMaximized);
    };

    const style: React.CSSProperties = isMaximized
        ? { top: 0, left: 0, width: '100%', height: 'calc(100vh - 32px)' }
        : { top: position.y, left: position.x, width: size.width, height: size.height };

    return (
        <div
            className="window border-raised"
            style={{
                ...style,
                zIndex: isActive ? 100 : 10,
            }}
            onClick={onFocus}
        >
            {/* Title Bar */}
            <div
                className={`window-titlebar ${isActive ? '' : 'inactive'}`}
                onMouseDown={handleMouseDown}
            >
                <span className="icon">{icon}</span>
                <span className="window-title">{title}</span>
                <div className="window-controls">
                    <button className="window-btn border-raised" onClick={onMinimize}>
                        _
                    </button>
                    <button className="window-btn border-raised" onClick={handleMaximize}>
                        {isMaximized ? '❐' : '□'}
                    </button>
                    <button className="window-btn border-raised" onClick={onClose}>
                        ✕
                    </button>
                </div>
            </div>

            {/* Window Content */}
            <div className="window-content border-sunken">{children}</div>
        </div>
    );
}
