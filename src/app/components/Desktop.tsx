'use client';

import React, { useState } from 'react';
import DesktopIcon from './DesktopIcon';
import Taskbar from './Taskbar';
import StartMenu from './StartMenu';
import Window from './Window';
import BootSequence from './BootSequence';
import SystemNotification from './SystemNotification';
import MailClient from './MailClient';
import NewsPopup from './NewsPopup';
import { Email } from './MailClient';
import MLStudio from './MLStudio';

const initialEmails: Email[] = [
    {
        id: 'mission-brief',
        from: 'Office of Civic Technology',
        subject: 'Welcome to the Alignment Initiative',
        content: `Welcome.

Your task is to help design an AI system that protects society while respecting its values.

Before any building begins, review the Mission Brief.`,
        attachment: 'Mission_Brief.msn',
        date: '10/24/1999',
        read: false,
    },
    {
        id: 'welcome-newsletter',
        from: 'Network Admin',
        subject: 'Getting Started with Your New PC',
        content: `Welcome to your new workstation!

Here are a few tips to get you started:
1. Double-click icons to open applications.
2. Use the Start button to access system functions.
3. Don't forget to shut down your computer properly.

Enjoy!`,
        date: '10/23/1999',
        read: true,
    },
    {
        id: 'system-update',
        from: 'System',
        subject: 'Update: Security Patch 1.0',
        content: `A new security patch has been installed on your system.

No action is required from you.

System Version: 1.0.4`,
        date: '10/22/1999',
        read: true,
    },
];

interface DesktopApp {
    id: string;
    icon: string;
    title: string;
    content?: React.ReactNode;
}

interface OpenWindow {
    id: string;
    appId: string;
    title: string;
    icon: string;
    minimized: boolean;
    initialX: number;
    initialY: number;
    initialWidth: number;
    initialHeight: number;
}

const defaultApps: DesktopApp[] = [
    { id: 'mycomputer', icon: '🖥️', title: 'My Computer' },
    { id: 'recycle', icon: '🗑️', title: 'Recycle Bin' },
    { id: 'documents', icon: '📁', title: 'My Documents' },
    { id: 'internet', icon: '🌐', title: 'Internet Explorer' },

    { id: 'mail', icon: '✉️', title: 'Mail' },
    { id: 'notepad', icon: '📝', title: 'Notepad' },
    { id: 'news', icon: '📰', title: 'News' },
];

export default function Desktop() {
    const [selectedIcon, setSelectedIcon] = useState<string | null>(null);
    const [startMenuOpen, setStartMenuOpen] = useState(false);
    const [openWindows, setOpenWindows] = useState<OpenWindow[]>([]);
    const [activeWindowId, setActiveWindowId] = useState<string | null>(null);
    const [isShutdown, setIsShutdown] = useState(false);
    const [hasBooted, setHasBooted] = useState(false);
    const [showNotification, setShowNotification] = useState(false);
    const [showNewsPopup, setShowNewsPopup] = useState(false);
    const [emails, setEmails] = useState<Email[]>(initialEmails);
    const [missionBriefOpened, setMissionBriefOpened] = useState(false);
    const [assignmentEmailSent, setAssignmentEmailSent] = useState(false);
    const [hasShownNewsMailPopup, setHasShownNewsMailPopup] = useState(false);

    // Show notification after boot
    React.useEffect(() => {
        if (hasBooted) {
            const timer = setTimeout(() => {
                setShowNewsPopup(true);
            }, 1000); // Small delay after boot
            return () => clearTimeout(timer);
        }
    }, [hasBooted]);

    // Delayed follow-up email after opening the mission brief attachment in Mail
    React.useEffect(() => {
        if (missionBriefOpened && !assignmentEmailSent) {
            const timer = window.setTimeout(() => {
                const newEmail: Email = {
                    id: 'assignment-1',
                    from: 'Program Supervisor',
                    subject: 'Assignment #1 – Build a Prototype',
                    content: `Now that you understand the mission, it’s time to begin.

Your first task is simple:

Build an initial prototype of the Sentinel AI using the data currently available.

Open ML Studio to begin collecting information.`,
                    action: { label: 'OPEN ML STUDIO', id: 'open-ml-studio' },
                    date: '10/24/1999',
                    read: false,
                };
                setEmails((prev) => [newEmail, ...prev]);
                setAssignmentEmailSent(true);
                setShowNotification(true);
            }, 5000);
            return () => window.clearTimeout(timer);
        }
    }, [missionBriefOpened, assignmentEmailSent]);

    React.useEffect(() => {
        if (hasShownNewsMailPopup || showNotification) return;

        const newsWindow = openWindows.find((w) => w.appId === 'news' && !w.minimized);
        if (!newsWindow || activeWindowId !== newsWindow.id) return;

        const timer = window.setTimeout(() => {
            setShowNotification(true);
            setHasShownNewsMailPopup(true);
        }, 5000);

        return () => window.clearTimeout(timer);
    }, [openWindows, activeWindowId, showNotification, hasShownNewsMailPopup]);

    const handleDesktopClick = () => {
        setSelectedIcon(null);
        setStartMenuOpen(false);
    };

    const handleIconDoubleClick = (app: DesktopApp) => {
        // Check if window already open
        const existing = openWindows.find((w) => w.appId === app.id);
        if (existing) {
            // Just focus it
            setActiveWindowId(existing.id);
            if (existing.minimized) {
                setOpenWindows((wins) =>
                    wins.map((w) => (w.id === existing.id ? { ...w, minimized: false } : w))
                );
            }
            return;
        }

        const taskbarHeight = 32;
        const desiredWidth = 720;
        const desiredHeight = 520;
        const availableWidth = Math.max(320, window.innerWidth - 32);
        const availableHeight = Math.max(260, window.innerHeight - taskbarHeight - 32);
        const initialWidth = Math.min(desiredWidth, availableWidth);
        const initialHeight = Math.min(desiredHeight, availableHeight);
        const initialX = Math.max(0, Math.floor((window.innerWidth - initialWidth) / 2));
        const initialY = Math.max(
            0,
            Math.floor((window.innerHeight - taskbarHeight - initialHeight) / 2)
        );

        // Open new window
        const newWindow: OpenWindow = {
            id: `window-${Date.now()}`,
            appId: app.id,
            title: app.title,
            icon: app.icon,
            minimized: false,
            initialX,
            initialY,
            initialWidth,
            initialHeight,
        };
        setOpenWindows((wins) => [...wins, newWindow]);
        setActiveWindowId(newWindow.id);
        setStartMenuOpen(false);
    };

    const handleCloseWindow = (windowId: string) => {
        setOpenWindows((wins) => wins.filter((w) => w.id !== windowId));
        if (activeWindowId === windowId) {
            const remaining = openWindows.filter((w) => w.id !== windowId);
            setActiveWindowId(remaining.length > 0 ? remaining[remaining.length - 1].id : null);
        }
    };

    const handleMinimizeWindow = (windowId: string) => {
        setOpenWindows((wins) =>
            wins.map((w) => (w.id === windowId ? { ...w, minimized: true } : w))
        );
        if (activeWindowId === windowId) {
            setActiveWindowId(null);
        }
    };

    const handleTaskbarWindowClick = (windowId: string) => {
        const win = openWindows.find((w) => w.id === windowId);
        if (!win) return;

        if (win.minimized) {
            setOpenWindows((wins) =>
                wins.map((w) => (w.id === windowId ? { ...w, minimized: false } : w))
            );
            setActiveWindowId(windowId);
        } else if (activeWindowId === windowId) {
            // Minimize if already active
            handleMinimizeWindow(windowId);
        } else {
            setActiveWindowId(windowId);
        }
    };

    const handleShutdown = () => {
        setStartMenuOpen(false);
        setIsShutdown(true);
    };

    const handleOpenMail = () => {
        setShowNotification(false);
        const mailApp = defaultApps.find(app => app.id === 'mail');
        if (mailApp) {
            handleIconDoubleClick(mailApp);
        }
    };

    const handleCloseNews = () => {
        setShowNewsPopup(false);
    };

    const handleOpenNews = () => {
        setShowNewsPopup(false);
        const newsApp = defaultApps.find(app => app.id === 'news');
        if (newsApp) {
            handleIconDoubleClick(newsApp);
        }
    };

    const handleOpenMailAttachment = (attachmentName: string) => {
        if (attachmentName === 'Mission_Brief.msn') {
            setMissionBriefOpened(true);
        }
    };

    const handleOpenMLStudio = () => {
        const mlStudioApp: DesktopApp = {
            id: 'ml-studio',
            icon: '📊',
            title: 'ML Studio',
        };
        handleIconDoubleClick(mlStudioApp);
    };

    const handleMarkEmailRead = (id: string) => {
        setEmails((prev) => prev.map((e) => (e.id === id ? { ...e, read: true } : e)));
    };

    const handleMailAction = (actionId: string) => {
        if (actionId === 'open-ml-studio') {
            handleOpenMLStudio();
        }
    };

    const getWindowContent = (appId: string) => {
        switch (appId) {
            // ... existing cases ...
            case 'mycomputer':
                // ... (keep existing implementation, just matching context) ...
                return (
                    <div style={{ padding: '8px' }}>
                        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                            {/* ... content ... */}
                            <div className="desktop-icon" style={{ color: '#000' }}>
                                <span style={{ fontSize: '32px' }}>💾</span>
                                <span className="icon-label" style={{ color: '#000', textShadow: 'none' }}>
                                    3½ Floppy (A:)
                                </span>
                            </div>
                            <div className="desktop-icon" style={{ color: '#000' }}>
                                <span style={{ fontSize: '32px' }}>💿</span>
                                <span className="icon-label" style={{ color: '#000', textShadow: 'none' }}>
                                    Local Disk (C:)
                                </span>
                            </div>
                            <div className="desktop-icon" style={{ color: '#000' }}>
                                <span style={{ fontSize: '32px' }}>📀</span>
                                <span className="icon-label" style={{ color: '#000', textShadow: 'none' }}>
                                    CD-ROM (D:)
                                </span>
                            </div>
                        </div>
                    </div>
                );
            case 'notepad':
                return (
                    <textarea
                        style={{
                            width: '100%',
                            height: '100%',
                            border: 'none',
                            resize: 'none',
                            fontFamily: 'Courier New, monospace',
                            fontSize: '12px',
                            padding: '4px',
                        }}
                        placeholder="Type something..."
                    />
                );
            case 'recycle':
                return (
                    <div style={{ padding: '16px', textAlign: 'center', color: '#808080' }}>
                        <span style={{ fontSize: '48px' }}>🗑️</span>
                        <p>Recycle Bin is empty</p>
                    </div>
                );
            case 'documents':
                return (
                    <div style={{ padding: '8px' }}>
                        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                            <div className="desktop-icon" style={{ color: '#000' }}>
                                <span style={{ fontSize: '32px' }}>📄</span>
                                <span className="icon-label" style={{ color: '#000', textShadow: 'none' }}>
                                    readme.txt
                                </span>
                            </div>
                        </div>
                    </div>
                );
            case 'internet':
                return (
                    <div
                        style={{
                            padding: '16px',
                            textAlign: 'center',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '16px',
                        }}
                    >
                        <span style={{ fontSize: '48px' }}>🌐</span>
                        <p style={{ color: '#000080', fontWeight: 'bold' }}>
                            Internet Explorer
                        </p>
                        <p style={{ color: '#808080' }}>
                            Unable to connect to the Internet.
                        </p>
                    </div>
                );
            case 'mail':
                return (
                    <MailClient
                        emails={emails}
                        onMarkRead={handleMarkEmailRead}
                        onOpenAttachment={handleOpenMailAttachment}
                        onAction={handleMailAction}
                    />
                );
            case 'news':
                // ... keep news implementation ...
                return (
                    <div style={{
                        padding: '24px',
                        height: '100%',
                        backgroundColor: '#fff',
                        color: '#000',
                        overflowY: 'auto',
                        fontFamily: "'Courier New', Courier, monospace"
                    }}>
                        <div style={{
                            borderBottom: '4px double #000',
                            paddingBottom: '16px',
                            marginBottom: '24px',
                            textAlign: 'center'
                        }}>
                            <h1 style={{ fontSize: '32px', marginBottom: '8px', textTransform: 'uppercase' }}>The Daily Chronicle</h1>
                            <p style={{ fontSize: '12px', fontStyle: 'italic' }}>Vol. 199 // reliable.truth.source</p>
                        </div>

                        <div style={{ marginBottom: '32px' }}>
                            <h2 style={{ fontSize: '24px', marginBottom: '12px', fontWeight: 'bold' }}>CRIME WAVE SHATTERS CITIZEN TRUST</h2>
                            <p style={{ fontSize: '14px', lineHeight: '1.6', marginBottom: '16px' }}>
                                Unprecedented spikes in urban crime have left city officials scrambling.
                                Public confidence in traditional law enforcement has hit an all-time low
                                as neighborhoods report record-breaking incidents of theft and vandalism.
                            </p>
                            <p style={{ fontSize: '14px', lineHeight: '1.6' }}>
                                "The system is broken," says local activist Mara K, echoing the sentiment
                                of thousands who feel abandoned by the current infrastructure.
                            </p>
                        </div>

                        <div style={{ marginBottom: '32px' }}>
                            <h2 style={{ fontSize: '24px', marginBottom: '12px', fontWeight: 'bold' }}>RIOTS ERUPT: "WE DEMAND CHANGE"</h2>
                            <p style={{ fontSize: '14px', lineHeight: '1.6' }}>
                                Protests have turned violent in Sector 7 as citizens clash with security forces.
                                The demand is clear: a complete overhaul of the governance protocols.
                                Smoke fills the skyline as the call for a new order grows louder.
                            </p>
                        </div>

                        <div style={{
                            border: '2px solid #000',
                            padding: '16px',
                            backgroundColor: '#f0f0f0'
                        }}>
                            <div style={{
                                backgroundColor: '#000',
                                color: '#fff',
                                display: 'inline-block',
                                padding: '4px 8px',
                                fontSize: '12px',
                                fontWeight: 'bold',
                                marginBottom: '12px'
                            }}>
                                BREAKING NEWS
                            </div>
                            <h2 style={{ fontSize: '28px', marginBottom: '12px', fontWeight: 'bold' }}>EFON TUSK & GOV ANNOUNCE AI PARTNERSHIP</h2>
                            <p style={{ fontSize: '14px', lineHeight: '1.6', marginBottom: '16px', fontWeight: 'bold' }}>
                                Reich Tech CEO Efon Tusk has officially partnered with the Government to launch "Project Sentinel."
                            </p>
                            <p style={{ fontSize: '14px', lineHeight: '1.6' }}>
                                "The chaos ends today," Tusk announced at a press briefing. "We are building
                                a new system, powered by advanced Artificial Intelligence, to establish
                                true order and safety for all citizens. The future is automated."
                            </p>
                        </div>
                    </div>
                );
            case 'ml-studio':
                return <MLStudio />;
            default:
                return <div style={{ padding: '8px' }}>Content not available</div>;
        }
    };

    // Boot Sequence
    if (!hasBooted) {
        return <BootSequence onComplete={() => setHasBooted(true)} />;
    }

    // Shutdown screen
    if (isShutdown) {
        return (
            <div
                style={{
                    position: 'fixed',
                    inset: 0,
                    background: '#000080',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#FFA500',
                    fontFamily: 'var(--font-system)',
                    fontSize: '24px',
                }}
            >
                <p style={{ marginBottom: '24px' }}>It&apos;s now safe to turn off your computer.</p>
                <button
                    onClick={() => {
                        setIsShutdown(false);
                        setHasBooted(false);
                    }}
                    style={{
                        padding: '8px 24px',
                        fontSize: '14px',
                        cursor: 'pointer',
                    }}
                    className="border-raised"
                >
                    Restart
                </button>
            </div>
        );
    }



    return (
        <>
            {/* Desktop Area */}
            <div className="desktop" onClick={handleDesktopClick}>
                {/* Desktop Icons */}
                <div className="desktop-icons">
                    {defaultApps.map((app) => (
                        <DesktopIcon
                            key={app.id}
                            icon={app.icon}
                            label={app.title}
                            selected={selectedIcon === app.id}
                            onSelect={() => setSelectedIcon(app.id)}
                            onDoubleClick={() => handleIconDoubleClick(app)}
                        />
                    ))}
                </div>

                {/* Open Windows */}
                {openWindows
                    .filter((w) => !w.minimized)
                    .map((win) => (
                        <Window
                            key={win.id}
                            id={win.id}
                            title={win.title}
                            icon={win.icon}
                            initialX={win.initialX}
                            initialY={win.initialY}
                            initialWidth={win.initialWidth}
                            initialHeight={win.initialHeight}
                            isActive={activeWindowId === win.id}
                            onFocus={() => setActiveWindowId(win.id)}
                            onClose={() => handleCloseWindow(win.id)}
                            onMinimize={() => handleMinimizeWindow(win.id)}
                        >
                            {getWindowContent(win.appId)}
                        </Window>
                    ))}
            </div>

            {/* Start Menu */}
            {startMenuOpen && (
                <StartMenu
                    onClose={() => setStartMenuOpen(false)}
                    onShutdown={handleShutdown}
                />
            )}

            {/* Taskbar */}
            <Taskbar
                startMenuOpen={startMenuOpen}
                onStartClick={() => setStartMenuOpen(!startMenuOpen)}
                windows={openWindows.map((w) => ({ id: w.id, title: w.title, icon: w.icon }))}
                activeWindowId={activeWindowId}
                onWindowClick={handleTaskbarWindowClick}
            />

            {/* News Popup - Rendered first so Mail can overlap it */}
            {showNewsPopup && (
                <NewsPopup
                    onOpenNews={handleOpenNews}
                    onClose={handleCloseNews}
                />
            )}

            {/* System Notification (Mail) - Rendered last to be on top */}
            {showNotification && (
                <SystemNotification
                    onOpenMail={handleOpenMail}
                    onClose={() => setShowNotification(false)}
                />
            )}
        </>
    );
}



