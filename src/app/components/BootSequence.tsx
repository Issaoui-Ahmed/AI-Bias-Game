'use client';

import React, { useState, useEffect, useCallback } from 'react';

interface BootSequenceProps {
    onComplete: () => void;
}

export default function BootSequence({ onComplete }: BootSequenceProps) {
    const [currentLine, setCurrentLine] = useState(0);
    const [displayedText, setDisplayedText] = useState<string[]>([]);
    const [showPrompt, setShowPrompt] = useState(false);
    const [cursorVisible, setCursorVisible] = useState(true);

    const bootLines = [
        'Initializing Sentinel OS…',
        'Loading user profile…',
        'Connecting to CivicNet…',
    ];

    const typeDelay = 40; // ms per character
    const lineDelay = 600; // ms between lines

    // Typewriter effect for current line
    useEffect(() => {
        if (currentLine >= bootLines.length) {
            // All lines typed, show prompt
            const timer = setTimeout(() => {
                setShowPrompt(true);
            }, lineDelay);
            return () => clearTimeout(timer);
        }

        const targetText = bootLines[currentLine];
        let charIndex = 0;

        const interval = setInterval(() => {
            charIndex++;
            setDisplayedText((prev) => {
                const newLines = [...prev];
                newLines[currentLine] = targetText.substring(0, charIndex);
                return newLines;
            });

            if (charIndex >= targetText.length) {
                clearInterval(interval);
                // Move to next line after delay
                setTimeout(() => {
                    setCurrentLine((prev) => prev + 1);
                }, lineDelay);
            }
        }, typeDelay);

        return () => clearInterval(interval);
    }, [currentLine]);

    // Blinking cursor effect
    useEffect(() => {
        const interval = setInterval(() => {
            setCursorVisible((prev) => !prev);
        }, 500);
        return () => clearInterval(interval);
    }, []);

    // Listen for any key press when prompt is shown
    const handleKeyPress = useCallback(() => {
        if (showPrompt) {
            onComplete();
        }
    }, [showPrompt, onComplete]);

    useEffect(() => {
        window.addEventListener('keydown', handleKeyPress);
        window.addEventListener('click', handleKeyPress);
        return () => {
            window.removeEventListener('keydown', handleKeyPress);
            window.removeEventListener('click', handleKeyPress);
        };
    }, [handleKeyPress]);

    return (
        <div
            style={{
                position: 'fixed',
                inset: 0,
                background: '#000',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                fontFamily: '"Courier New", Courier, monospace',
                color: '#00ff00',
                padding: '40px',
            }}
        >
            <div
                style={{
                    maxWidth: '600px',
                    width: '100%',
                }}
            >
                {/* Boot text lines */}
                <div style={{ marginBottom: '40px' }}>
                    {displayedText.map((line, index) => (
                        <div
                            key={index}
                            style={{
                                fontSize: '18px',
                                lineHeight: '2',
                                minHeight: '36px',
                            }}
                        >
                            <span style={{ color: '#00aa00', marginRight: '8px' }}>&gt;</span>
                            {line}
                            {index === currentLine && currentLine < bootLines.length && (
                                <span
                                    style={{
                                        opacity: cursorVisible ? 1 : 0,
                                        marginLeft: '2px',
                                    }}
                                >
                                    █
                                </span>
                            )}
                        </div>
                    ))}
                </div>

                {/* Press any key prompt */}
                {showPrompt && (
                    <div
                        style={{
                            textAlign: 'center',
                            marginTop: '60px',
                            animation: 'pulse 1.5s ease-in-out infinite',
                        }}
                    >
                        <span
                            style={{
                                fontSize: '16px',
                                color: '#888',
                                opacity: cursorVisible ? 1 : 0.5,
                            }}
                        >
                            Press any key to continue...
                        </span>
                    </div>
                )}
            </div>

            {/* CSS Animation */}
            <style jsx>{`
                @keyframes pulse {
                    0%, 100% { opacity: 0.5; }
                    50% { opacity: 1; }
                }
            `}</style>
        </div>
    );
}
