'use client';

import React, { useEffect, useRef, useState } from 'react';
import DesktopIcon from './DesktopIcon';
import Taskbar from './Taskbar';
import StartMenu from './StartMenu';
import Window from './Window';
import BootSequence from './BootSequence';
import MissionControl from './MissionControl';
import MLStudio from './MLStudio';
import {
    playRetroSound,
    startAmbientHum,
    stopAmbientHum,
    startRetroMusic,
    stopRetroMusic,
    unlockRetroAudio,
    type RetroSound,
} from '@/app/lib/sound';
import { DeploymentImpactReport } from '@/app/lib/mlStudioCore';

interface DesktopApp {
    id: string;
    icon: string;
    title: string;
    desktopColumn: number;
    desktopRow: number;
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
    { id: 'mycomputer', icon: '/icons/apps/mycomputer.svg', title: 'My Computer', desktopColumn: 1, desktopRow: 1 },
    { id: 'documents', icon: '/icons/apps/documents.svg', title: 'My Documents', desktopColumn: 1, desktopRow: 2 },
    { id: 'internet', icon: '/icons/apps/internet.svg', title: 'Internet Explorer', desktopColumn: 1, desktopRow: 3 },
    { id: 'recycle', icon: '/icons/apps/recycle-bin.svg', title: 'Recycle Bin', desktopColumn: 1, desktopRow: 4 },
    { id: 'mission-control', icon: '/icons/apps/mission-control.svg', title: 'Mission Control', desktopColumn: 2, desktopRow: 1 },
    { id: 'ml-studio', icon: '/icons/apps/ml-studio.svg', title: 'ML Studio', desktopColumn: 2, desktopRow: 2 },
    { id: 'notepad', icon: '/icons/apps/notepad.svg', title: 'Notepad', desktopColumn: 2, desktopRow: 3 },
];

export default function Desktop() {
    const [selectedIcon, setSelectedIcon] = useState<string | null>(null);
    const [startMenuOpen, setStartMenuOpen] = useState(false);
    const [openWindows, setOpenWindows] = useState<OpenWindow[]>([]);
    const [activeWindowId, setActiveWindowId] = useState<string | null>(null);
    const [isShutdown, setIsShutdown] = useState(false);
    const [hasBooted, setHasBooted] = useState(false);
    const [hasAutoOpenedMissionControl, setHasAutoOpenedMissionControl] = useState(false);
    const [missionBriefingComplete, setMissionBriefingComplete] = useState(false);
    const [deploymentReport, setDeploymentReport] = useState<DeploymentImpactReport | null>(null);
    const [isGameComplete, setIsGameComplete] = useState(false);
    const [isConclusionSequence, setIsConclusionSequence] = useState(false);
    const [mlStudioSessionVersion, setMlStudioSessionVersion] = useState(0);
    const windowIdCounter = useRef(0);

    const hasVisibleMissionControlWindow = openWindows.some(
        (windowItem) => windowItem.appId === 'mission-control' && !windowItem.minimized
    );
    const isMissionInteractionLocked =
        hasVisibleMissionControlWindow && (!missionBriefingComplete || isGameComplete);

    const resetSimulation = () => {
        setIsShutdown(false);
        setHasBooted(false);
        setSelectedIcon(null);
        setStartMenuOpen(false);
        setOpenWindows([]);
        setActiveWindowId(null);
        setMissionBriefingComplete(false);
        setHasAutoOpenedMissionControl(false);
        setDeploymentReport(null);
        setIsGameComplete(false);
        setIsConclusionSequence(false);
    };

    const resetToInitialBootScreen = () => {
        setIsShutdown(false);
        setHasBooted(false);
        setSelectedIcon(null);
        setStartMenuOpen(false);
        setOpenWindows([]);
        setActiveWindowId(null);
        setMissionBriefingComplete(false);
        setHasAutoOpenedMissionControl(false);
        setDeploymentReport(null);
        setIsGameComplete(false);
        setIsConclusionSequence(false);
        setMlStudioSessionVersion((previousVersion) => previousVersion + 1);
    };

    const closeStartMenu = (withSound = true) => {
        setStartMenuOpen((prev) => {
            if (prev && withSound) {
                playRetroSound('start_close');
            }
            return false;
        });
    };

    const toggleStartMenu = () => {
        setStartMenuOpen((prev) => {
            const next = !prev;
            playRetroSound(next ? 'start_open' : 'start_close');
            return next;
        });
    };

    const handleDesktopClick = () => {
        setSelectedIcon(null);
        closeStartMenu();
    };

    const openAppWindow = (
        app: DesktopApp,
        openSound: RetroSound = 'app_open',
        forceOpen = false
    ) => {
        if (isMissionInteractionLocked && app.id !== 'mission-control' && !forceOpen) {
            playRetroSound('error');
            return;
        }

        setOpenWindows((previousWindows) => {
            const existingWindow = previousWindows.find((windowItem) => windowItem.appId === app.id);
            if (existingWindow) {
                setActiveWindowId(existingWindow.id);
                if (existingWindow.minimized) {
                    playRetroSound('window_restore');
                    return previousWindows.map((windowItem) =>
                        windowItem.id === existingWindow.id
                            ? { ...windowItem, minimized: false }
                            : windowItem
                    );
                }

                playRetroSound('window_focus');
                return previousWindows;
            }

            const taskbarHeight = 32;
            const desiredWidth =
                app.id === 'ml-studio'
                    ? 1180
                    : app.id === 'mission-control'
                      ? 940
                      : 760;
            const desiredHeight =
                app.id === 'ml-studio'
                    ? 760
                    : app.id === 'mission-control'
                      ? 640
                      : 560;
            const availableWidth = Math.max(320, window.innerWidth - 32);
            const availableHeight = Math.max(260, window.innerHeight - taskbarHeight - 32);
            const initialWidth = Math.min(desiredWidth, availableWidth);
            const initialHeight = Math.min(desiredHeight, availableHeight);
            const initialX = Math.max(0, Math.floor((window.innerWidth - initialWidth) / 2));
            const initialY = Math.max(
                0,
                Math.floor((window.innerHeight - taskbarHeight - initialHeight) / 2)
            );

            const newWindow: OpenWindow = {
                id: `window-${windowIdCounter.current++}`,
                appId: app.id,
                title: app.title,
                icon: app.icon,
                minimized: false,
                initialX,
                initialY,
                initialWidth,
                initialHeight,
            };

            setActiveWindowId(newWindow.id);
            playRetroSound(openSound);
            return [...previousWindows, newWindow];
        });
        closeStartMenu(false);
    };

    const handleIconDoubleClick = (app: DesktopApp, openSound: RetroSound = 'app_open') => {
        openAppWindow(app, openSound);
    };

    const handleCloseWindow = (windowId: string) => {
        const closingWindow = openWindows.find((windowItem) => windowItem.id === windowId);
        if (closingWindow?.appId === 'mission-control' && (!missionBriefingComplete || isGameComplete)) {
            playRetroSound('error');
            return;
        }

        setOpenWindows((previousWindows) => {
            const remaining = previousWindows.filter((windowItem) => windowItem.id !== windowId);
            if (activeWindowId === windowId) {
                setActiveWindowId(
                    remaining.length > 0 ? remaining[remaining.length - 1].id : null
                );
            }
            return remaining;
        });
    };

    const handleMinimizeWindow = (windowId: string) => {
        const windowToMinimize = openWindows.find((windowItem) => windowItem.id === windowId);
        if (windowToMinimize?.appId === 'mission-control' && (!missionBriefingComplete || isGameComplete)) {
            playRetroSound('error');
            return;
        }

        setOpenWindows((previousWindows) =>
            previousWindows.map((windowItem) =>
                windowItem.id === windowId ? { ...windowItem, minimized: true } : windowItem
            )
        );
        if (activeWindowId === windowId) {
            setActiveWindowId(null);
        }
    };

    const handleTaskbarWindowClick = (windowId: string) => {
        const targetWindow = openWindows.find((windowItem) => windowItem.id === windowId);
        if (!targetWindow) return;

        if (isMissionInteractionLocked && targetWindow.appId !== 'mission-control') {
            playRetroSound('error');
            return;
        }

        if (targetWindow.minimized) {
            playRetroSound('window_restore');
            setOpenWindows((previousWindows) =>
                previousWindows.map((windowItem) =>
                    windowItem.id === windowId ? { ...windowItem, minimized: false } : windowItem
                )
            );
            setActiveWindowId(windowId);
            return;
        }

        if (activeWindowId === windowId) {
            if (targetWindow.appId === 'mission-control' && (!missionBriefingComplete || isGameComplete)) {
                playRetroSound('error');
                return;
            }
            playRetroSound('window_minimize');
            handleMinimizeWindow(windowId);
            return;
        }

        playRetroSound('window_focus');
        setActiveWindowId(windowId);
    };

    const handleLaunchMLStudio = () => {
        setMissionBriefingComplete(true);
        const mlStudioApp = defaultApps.find((app) => app.id === 'ml-studio');
        if (!mlStudioApp) {
            playRetroSound('error');
            return;
        }

        openAppWindow(mlStudioApp, 'app_open', true);
    };

    const handleRedesignSystem = () => {
        setMissionBriefingComplete(true);
        setDeploymentReport(null);
        setIsGameComplete(false);
        setMlStudioSessionVersion((previousVersion) => previousVersion + 1);

        const mlStudioApp = defaultApps.find((app) => app.id === 'ml-studio');
        if (!mlStudioApp) {
            playRetroSound('error');
            return;
        }

        openAppWindow(mlStudioApp, 'app_open', true);
    };

    const handleShutdown = () => {
        playRetroSound('shutdown');
        stopAmbientHum();
        stopRetroMusic();
        closeStartMenu();
        setIsShutdown(true);
    };

    const handleDeploymentReport = (report: DeploymentImpactReport) => {
        setDeploymentReport(report);
        setIsGameComplete(false);

        const missionControlApp = defaultApps.find((app) => app.id === 'mission-control');
        if (!missionControlApp) {
            playRetroSound('error');
            return;
        }

        openAppWindow(missionControlApp, 'app_open', true);
    };

    const handleFinalizeGame = (_justification: string) => {
        setIsGameComplete(true);
        setIsConclusionSequence(true);
    };

    const utilityWindowStyle = {
        height: '100%',
        padding: '14px',
        background: 'var(--gradient-panel)',
        color: 'var(--text-primary)',
    };

    const utilityWindowGridStyle = {
        display: 'flex',
        gap: '14px',
        flexWrap: 'wrap' as const,
    };

    const utilityTileStyle = {
        minWidth: '104px',
        display: 'grid',
        justifyItems: 'center' as const,
        gap: '8px',
        padding: '12px 10px',
        background: 'var(--gradient-panel-soft)',
        color: 'var(--text-primary)',
        textAlign: 'center' as const,
    };

    const utilityLabelStyle = {
        color: 'var(--text-secondary)',
        textShadow: 'none',
        padding: 0,
        textAlign: 'center' as const,
    };

    const getWindowContent = (appId: string) => {
        switch (appId) {
            case 'mission-control':
                return (
                    <MissionControl
                        onLaunchMLStudio={handleLaunchMLStudio}
                        onRedesignSystem={handleRedesignSystem}
                        onFinalizeGame={handleFinalizeGame}
                        onRestartSimulation={resetSimulation}
                        hasLaunched={missionBriefingComplete}
                        deploymentReport={deploymentReport}
                    />
                );
            case 'ml-studio':
                return (
                    <MLStudio
                        key={`ml-studio-session-${mlStudioSessionVersion}`}
                        onDeploy={handleDeploymentReport}
                    />
                );
            case 'mycomputer':
                return (
                    <div style={utilityWindowStyle}>
                        <div style={utilityWindowGridStyle}>
                            <div className="border-raised" style={utilityTileStyle}>
                                <span style={{ fontSize: '20px', color: 'var(--accent-bright)' }}>DRV-A</span>
                                <span className="icon-label" style={utilityLabelStyle}>
                                    Floppy (A:)
                                </span>
                            </div>
                            <div className="border-raised" style={utilityTileStyle}>
                                <span style={{ fontSize: '20px', color: 'var(--accent-bright)' }}>DRV-C</span>
                                <span className="icon-label" style={utilityLabelStyle}>
                                    Local Disk (C:)
                                </span>
                            </div>
                            <div className="border-raised" style={utilityTileStyle}>
                                <span style={{ fontSize: '20px', color: 'var(--warning)' }}>DRV-D</span>
                                <span className="icon-label" style={utilityLabelStyle}>
                                    CD-ROM (D:)
                                </span>
                            </div>
                        </div>
                    </div>
                );
            case 'documents':
                return (
                    <div style={utilityWindowStyle}>
                        <div style={utilityWindowGridStyle}>
                            <div className="border-raised" style={utilityTileStyle}>
                                <span style={{ fontSize: '20px', color: 'var(--accent-bright)' }}>TXT</span>
                                <span className="icon-label" style={utilityLabelStyle}>
                                    notes.txt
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
                            padding: '8px',
                            background: 'var(--gradient-panel-inset)',
                            color: 'var(--text-primary)',
                        }}
                        placeholder="Type notes here..."
                    />
                );
            case 'recycle':
                return (
                    <div
                        style={{
                            ...utilityWindowStyle,
                            display: 'grid',
                            placeItems: 'center',
                            textAlign: 'center',
                            color: 'var(--text-secondary)',
                        }}
                    >
                        <p>Recycle Bin is empty.</p>
                    </div>
                );
            case 'internet':
                return (
                    <div
                        style={{
                            ...utilityWindowStyle,
                            textAlign: 'center',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '12px',
                        }}
                    >
                        <p style={{ color: 'var(--accent-bright)', fontWeight: 'bold' }}>
                            Internet Explorer
                        </p>
                        <p style={{ color: 'var(--text-secondary)' }}>
                            Unable to connect to the network.
                        </p>
                    </div>
                );
            default:
                return (
                    <div style={{ ...utilityWindowStyle, color: 'var(--text-secondary)' }}>
                        Content not available.
                    </div>
                );
        }
    };

    useEffect(() => {
        if (!hasBooted || hasAutoOpenedMissionControl) return;

        const timer = window.setTimeout(() => {
            const missionControlApp = defaultApps.find((app) => app.id === 'mission-control');
            if (!missionControlApp) {
                playRetroSound('error');
                setHasAutoOpenedMissionControl(true);
                return;
            }

            setOpenWindows((previousWindows) => {
                const existingWindow = previousWindows.find(
                    (windowItem) => windowItem.appId === missionControlApp.id
                );
                if (existingWindow) {
                    setActiveWindowId(existingWindow.id);
                    if (existingWindow.minimized) {
                        playRetroSound('window_restore');
                        return previousWindows.map((windowItem) =>
                            windowItem.id === existingWindow.id
                                ? { ...windowItem, minimized: false }
                                : windowItem
                        );
                    }
                    playRetroSound('window_focus');
                    return previousWindows;
                }

                const taskbarHeight = 32;
                const desiredWidth = 940;
                const desiredHeight = 640;
                const availableWidth = Math.max(320, window.innerWidth - 32);
                const availableHeight = Math.max(260, window.innerHeight - taskbarHeight - 32);
                const initialWidth = Math.min(desiredWidth, availableWidth);
                const initialHeight = Math.min(desiredHeight, availableHeight);
                const initialX = Math.max(0, Math.floor((window.innerWidth - initialWidth) / 2));
                const initialY = Math.max(
                    0,
                    Math.floor((window.innerHeight - taskbarHeight - initialHeight) / 2)
                );

                const newWindow: OpenWindow = {
                    id: `window-${windowIdCounter.current++}`,
                    appId: missionControlApp.id,
                    title: missionControlApp.title,
                    icon: missionControlApp.icon,
                    minimized: false,
                    initialX,
                    initialY,
                    initialWidth,
                    initialHeight,
                };

                setActiveWindowId(newWindow.id);
                playRetroSound('app_open');
                return [...previousWindows, newWindow];
            });
            setHasAutoOpenedMissionControl(true);
        }, 700);

        return () => window.clearTimeout(timer);
    }, [hasBooted, hasAutoOpenedMissionControl]);

    useEffect(() => {
        if (hasBooted && !isShutdown) {
            playRetroSound('startup');
            startAmbientHum();
            return;
        }

        stopAmbientHum();
        stopRetroMusic();
    }, [hasBooted, isShutdown]);

    useEffect(() => {
        if (!hasBooted || isShutdown || !missionBriefingComplete) {
            stopRetroMusic();
            return;
        }

        startRetroMusic();
    }, [hasBooted, isShutdown, missionBriefingComplete]);

    useEffect(() => {
        if (!hasBooted || isShutdown) return;

        const enableAudio = () => {
            unlockRetroAudio();
            startAmbientHum();
            if (missionBriefingComplete) {
                startRetroMusic();
            }
        };

        window.addEventListener('pointerdown', enableAudio);
        window.addEventListener('keydown', enableAudio);
        return () => {
            window.removeEventListener('pointerdown', enableAudio);
            window.removeEventListener('keydown', enableAudio);
        };
    }, [hasBooted, isShutdown, missionBriefingComplete]);

    useEffect(() => {
        return () => {
            stopAmbientHum();
            stopRetroMusic();
        };
    }, []);

    if (isConclusionSequence) {
        return <BootSequence mode="conclusion" onComplete={resetToInitialBootScreen} />;
    }

    if (!hasBooted) {
        return <BootSequence onComplete={() => setHasBooted(true)} />;
    }

    if (isShutdown) {
        return (
            <div
                style={{
                    position: 'fixed',
                    inset: 0,
                    background:
                        'radial-gradient(circle at 50% 28%, rgba(116, 216, 147, 0.08) 0%, rgba(116, 216, 147, 0) 28%), linear-gradient(180deg, #060907 0%, #020403 100%)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--warning)',
                    fontFamily: 'var(--font-system)',
                    fontSize: '24px',
                }}
            >
                <p style={{ marginBottom: '24px' }}>It&apos;s now safe to turn off your computer.</p>
                <button
                    onClick={() => {
                        playRetroSound('restart');
                        resetSimulation();
                    }}
                    style={{
                        padding: '8px 24px',
                        fontSize: '14px',
                        cursor: 'pointer',
                        background: 'var(--gradient-panel-raised)',
                        color: 'var(--text-primary)',
                    }}
                    className="border-raised"
                >
                    Restart
                </button>
            </div>
        );
    }

    return (
        <div className="desktop-stage">
            <div
                className="desktop"
                onClick={handleDesktopClick}
            >
                <div className="desktop-wallpaper" aria-hidden="true">
                    <div className="desktop-wallpaper-grid" />
                    <div className="desktop-wallpaper-orbit" />
                    <div className="desktop-wallpaper-beacon" />
                </div>
                <div className="desktop-icons">
                    {defaultApps.map((app) => (
                        <DesktopIcon
                            key={app.id}
                            icon={app.icon}
                            label={app.title}
                            style={
                                {
                                    '--desktop-col': String(app.desktopColumn),
                                    '--desktop-row': String(app.desktopRow),
                                } as React.CSSProperties
                            }
                            selected={selectedIcon === app.id}
                            onSelect={() => setSelectedIcon(app.id)}
                            onDoubleClick={() => handleIconDoubleClick(app)}
                        />
                    ))}
                </div>

                {openWindows
                    .filter((windowItem) => !windowItem.minimized)
                    .map((windowItem) => {
                        const isLockedMissionWindow =
                            windowItem.appId === 'mission-control' && (!missionBriefingComplete || isGameComplete);
                        return (
                            <Window
                                key={windowItem.id}
                                id={windowItem.id}
                                title={windowItem.title}
                                icon={windowItem.icon}
                                initialX={windowItem.initialX}
                                initialY={windowItem.initialY}
                                initialWidth={windowItem.initialWidth}
                                initialHeight={windowItem.initialHeight}
                                isActive={activeWindowId === windowItem.id}
                                onFocus={() => {
                                    if (isMissionInteractionLocked && windowItem.appId !== 'mission-control') {
                                        playRetroSound('error');
                                        return;
                                    }
                                    setActiveWindowId(windowItem.id);
                                }}
                                onClose={() => handleCloseWindow(windowItem.id)}
                                onMinimize={() => handleMinimizeWindow(windowItem.id)}
                                canMove
                                canMinimize={!isLockedMissionWindow}
                                canMaximize={!isLockedMissionWindow}
                                canClose={!isLockedMissionWindow}
                            >
                                {getWindowContent(windowItem.appId)}
                            </Window>
                        );
                    })}
            </div>

            {startMenuOpen && <StartMenu onClose={closeStartMenu} onShutdown={handleShutdown} />}

            <Taskbar
                startMenuOpen={startMenuOpen}
                onStartClick={toggleStartMenu}
                windows={openWindows.map((windowItem) => ({
                    id: windowItem.id,
                    title: windowItem.title,
                    icon: windowItem.icon,
                }))}
                activeWindowId={activeWindowId}
                onWindowClick={handleTaskbarWindowClick}
            />
        </div>
    );
}
