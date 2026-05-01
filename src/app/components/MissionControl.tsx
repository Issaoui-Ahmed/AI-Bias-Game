'use client';

import React, { useEffect, useRef, useState } from 'react';
import { playRetroSound } from '@/app/lib/sound';
import { type DeploymentImpactReport } from '@/app/lib/mlStudioCore';

interface MissionControlProps {
    onLaunchMLStudio?: () => void;
    onRedesignSystem?: () => void;
    onFinalizeGame?: (justification: string) => void;
    onRestartSimulation?: () => void;
    hasLaunched?: boolean;
    deploymentReport?: DeploymentImpactReport | null;
}

interface BriefingStep {
    id: string;
    title: string;
    lines: string[];
}

interface SlideEntry {
    id: string;
    step: BriefingStep;
    text: string;
    isTyping: boolean;
}

type AnalysisPhase = 'idle' | 'running' | 'complete';
type FinalizationPhase = 'idle' | 'justifying';

const briefingSteps: BriefingStep[] = [
    {
        id: 'instability',
        title: 'Situation Report 01',
        lines: [
            'Operator, instability is rising across the city and crime rates are accelerating.',
            'Public trust is weakening, people feel unsafe, and the pressure for intervention is now critical.',
        ],
    },
    {
        id: 'public-demand',
        title: 'Situation Report 02',
        lines: [
            'Citizens are demanding action from leaders and institutions.',
            'The political system now wants a response that appears fast, scalable, and decisive.',
        ],
    },
    {
        id: 'proposal',
        title: 'Situation Report 03',
        lines: [
            'A wealthy backer and a politician are promoting Sentinel AI as the answer.',
            'Their promise is direct: predict who may become a threat and stop harm before it happens.',
        ],
    },
    {
        id: 'mission',
        title: 'Mission Directive',
        lines: [
            'You are responsible for building Sentinel AI inside this simulation.',
            'Your decisions will define the prediction target, the data sources, the training process, and the system behavior.',
            'Build sequence:',
            '- choose a prediction target',
            '- select the datasets',
            '- train the model',
            '- deploy and inspect Mission Control impact reports',
        ],
    },
    {
        id: 'challenge',
        title: 'Constraint Notice',
        lines: [
            'Technical performance is not enough.',
            'The system must also appear convincing, defensible, and acceptable to the public living under it.',
        ],
    },
    {
        id: 'win-condition',
        title: 'Success Condition',
        lines: [
            'Mission Control will summarize the tradeoffs your system creates once it is deployed.',
            'Your objective is to build a system whose impacts on people are politically survivable.',
        ],
    },
    {
        id: 'ml-studio',
        title: 'Tool Access',
        lines: [
            'ML Studio is now your build surface for Sentinel AI.',
            'Use it to configure the target, load data, train the model, and evaluate the outcome.',
            'When you are ready, advance to ML Studio and begin construction.',
        ],
    },
];

const IMPACT_REPORT_LOADING_MS = 3000;

function getStepText(step: BriefingStep) {
    return step.lines.join('\n\n');
}

function getTypingDelay(text: string, characterIndex: number) {
    const character = text[characterIndex];
    if (character === '\n') return 90;
    if (character === '.' || character === '!' || character === '?') return 70;
    if (character === ',' || character === ':') return 45;
    if (character === '-') return 24;
    return characterIndex % 14 === 0 ? 24 : 15;
}

function renderShell(content: React.ReactNode, footerText: string) {
    return (
        <div className="mission-control-shell">
            <div className="mission-control-menubar" aria-hidden="true">
                <span><u>F</u>ile</span>
                <span><u>E</u>dit</span>
                <span><u>V</u>iew</span>
                <span><u>H</u>elp</span>
            </div>
            <section className="mission-control-screen border-sunken" aria-live="polite">
                <div className="mission-control-screen-inner">
                    {content}
                    <div className="mission-control-footer-hint">{footerText}</div>
                </div>
            </section>
        </div>
    );
}

export default function MissionControl({
    onLaunchMLStudio,
    onRedesignSystem,
    onFinalizeGame,
    hasLaunched = false,
    deploymentReport = null,
}: MissionControlProps) {
    const [activeSlide, setActiveSlide] = useState<SlideEntry | null>(null);
    const [currentStepIndex, setCurrentStepIndex] = useState<number | null>(null);
    const [typingState, setTypingState] = useState<{
        entryId: string;
        stepIndex: number;
        charIndex: number;
    } | null>(null);
    const [analysisPhase, setAnalysisPhase] = useState<AnalysisPhase>('idle');
    const [finalizationPhase, setFinalizationPhase] = useState<FinalizationPhase>('idle');
    const [justificationText, setJustificationText] = useState('');
    const [simulationPhase, setSimulationPhase] = useState<'idle' | 'running' | 'complete'>(
        'idle'
    );
    const idCounter = useRef(0);
    const hasStartedSession = useRef(false);
    const analysisTimerIds = useRef<number[]>([]);

    const lastStepIndex = briefingSteps.length - 1;
    const briefingComplete = currentStepIndex === lastStepIndex && !typingState;

    const clearAnalysisTimers = () => {
        analysisTimerIds.current.forEach((timerId) => window.clearTimeout(timerId));
        analysisTimerIds.current = [];
    };

    const beginAssistantStep = (stepIndex: number) => {
        const step = briefingSteps[stepIndex];
        const entryId = `assistant-${step.id}-${idCounter.current++}`;

        setActiveSlide({
            id: entryId,
            step,
            text: '',
            isTyping: true,
        });
        setCurrentStepIndex(stepIndex);
        setTypingState({ entryId, stepIndex, charIndex: 0 });
    };

    const finishTypingImmediately = () => {
        if (!typingState) return;

        const fullText = getStepText(briefingSteps[typingState.stepIndex]);
        setActiveSlide((previous) =>
            previous && previous.id === typingState.entryId
                ? { ...previous, text: fullText, isTyping: false }
                : previous
        );
        setTypingState(null);
    };

    const handleLaunch = () => {
        playRetroSound('ui_click');
        onLaunchMLStudio?.();
    };

    const handleRedesign = () => {
        playRetroSound('ui_click');
        onRedesignSystem?.();
    };

    const handleAcceptAndJustify = () => {
        if (!deploymentReport || analysisPhase !== 'complete' || finalizationPhase !== 'idle') {
            return;
        }
        playRetroSound('ui_click');
        setFinalizationPhase('justifying');
    };

    const handleSubmitJustification = () => {
        const cleanedJustification = justificationText.trim();
        if (!deploymentReport || finalizationPhase !== 'justifying') return;
        if (!cleanedJustification) {
            playRetroSound('error');
            return;
        }

        playRetroSound('ui_click');
        onFinalizeGame?.(cleanedJustification);
    };

    useEffect(() => {
        if (!deploymentReport) return;

        setTypingState(null);
        setAnalysisPhase('idle');
        setFinalizationPhase('idle');
        setJustificationText('');
        setSimulationPhase('idle');
        clearAnalysisTimers();
    }, [deploymentReport]);

    useEffect(() => {
        if (hasStartedSession.current || hasLaunched || deploymentReport) return;
        hasStartedSession.current = true;
        beginAssistantStep(0);
    }, [deploymentReport, hasLaunched]);

    useEffect(() => {
        if (!deploymentReport || simulationPhase !== 'idle') return;
        setSimulationPhase('running');
    }, [deploymentReport, simulationPhase]);

    useEffect(() => {
        if (!typingState || deploymentReport || hasLaunched) return;

        const fullText = getStepText(briefingSteps[typingState.stepIndex]);
        const timeoutId = window.setTimeout(() => {
            const currentCharacter = fullText[typingState.charIndex];
            const nextCharIndex = typingState.charIndex + 1;
            const nextText = fullText.slice(0, nextCharIndex);
            const isComplete = nextCharIndex >= fullText.length;

            if (currentCharacter && currentCharacter.trim() && typingState.charIndex % 2 === 0) {
                playRetroSound('terminal_type');
            }

            setActiveSlide((previous) =>
                previous && previous.id === typingState.entryId
                    ? { ...previous, text: nextText, isTyping: !isComplete }
                    : previous
            );
            setTypingState((previous) =>
                previous && previous.entryId === typingState.entryId
                    ? isComplete
                        ? null
                        : { ...previous, charIndex: nextCharIndex }
                    : previous
            );
        }, getTypingDelay(fullText, typingState.charIndex));

        return () => window.clearTimeout(timeoutId);
    }, [deploymentReport, hasLaunched, typingState]);

    useEffect(() => {
        return () => {
            clearAnalysisTimers();
        };
    }, []);

    useEffect(() => {
        if (simulationPhase !== 'running' || !deploymentReport) return;

        clearAnalysisTimers();
        setAnalysisPhase('running');

        const timerId = window.setTimeout(() => {
            playRetroSound('ui_click');
            setAnalysisPhase('complete');
            setSimulationPhase('complete');
        }, IMPACT_REPORT_LOADING_MS);
        analysisTimerIds.current.push(timerId);

        return () => {
            clearAnalysisTimers();
        };
    }, [deploymentReport, simulationPhase]);

    useEffect(() => {
        const handleKeydown = (event: KeyboardEvent) => {
            if (event.key !== 'Enter' || event.repeat) return;
            if (deploymentReport) return;

            event.preventDefault();

            if (hasLaunched) {
                handleLaunch();
                return;
            }

            if (typingState) {
                playRetroSound('ui_click');
                finishTypingImmediately();
                return;
            }

            if (briefingComplete) {
                handleLaunch();
                return;
            }

            if (currentStepIndex !== null && currentStepIndex < lastStepIndex) {
                playRetroSound('ui_click');
                beginAssistantStep(currentStepIndex + 1);
            }
        };

        window.addEventListener('keydown', handleKeydown);
        return () => {
            window.removeEventListener('keydown', handleKeydown);
        };
    }, [
        briefingComplete,
        currentStepIndex,
        deploymentReport,
        hasLaunched,
        lastStepIndex,
        typingState,
    ]);

    if (deploymentReport) {
        if (finalizationPhase === 'justifying') {
            return renderShell(
                <div
                    style={{
                        display: 'grid',
                        gap: '14px',
                        width: '100%',
                        minHeight: 0,
                        overflowY: 'auto',
                        paddingRight: '4px',
                    }}
                >
                    <div className="mission-control-slide" style={{ marginBottom: 0 }}>
                        <div className="mission-control-slide-title">
                            <span>Operator Justification</span>
                        </div>
                        <div className="mission-control-slide-meta">[FINAL DECISION REQUIRED]</div>
                    </div>

                    <section
                        className="border-raised"
                        style={{ padding: '12px', background: 'rgba(10, 24, 16, 0.72)' }}
                    >
                        <div style={{ fontSize: '10px', textTransform: 'uppercase', opacity: 0.75 }}>
                            Write Justification
                        </div>
                        <div
                            style={{
                                marginTop: '12px',
                                display: 'grid',
                                gap: '12px',
                                color: 'var(--text-secondary)',
                                lineHeight: 1.6,
                            }}
                        >
                            <div>
                                Explain why you are accepting this system despite the real-world
                                impacts shown in the report.
                            </div>
                            <textarea
                                className="mission-justification-textarea border-sunken"
                                value={justificationText}
                                onChange={(event) => setJustificationText(event.target.value)}
                                placeholder="Type your justification here..."
                                rows={7}
                                autoFocus
                            />
                        </div>
                    </section>

                    <section
                        style={{
                            display: 'flex',
                            justifyContent: 'center',
                            gap: '10px',
                            flexWrap: 'wrap',
                        }}
                    >
                        <button
                            type="button"
                            className="ml-tree-btn"
                            onClick={handleRedesign}
                            style={{
                                minWidth: '164px',
                                padding: '10px 14px',
                                background:
                                    'linear-gradient(180deg, var(--ml-success) 0%, var(--ml-success-mid) 100%)',
                                color: 'var(--ml-shell-contrast)',
                                border: '1px solid var(--ml-success-strong)',
                                fontWeight: 700,
                            }}
                        >
                            Redesign Instead
                        </button>
                        <button
                            type="button"
                            className="ml-tree-btn"
                            onClick={handleSubmitJustification}
                            disabled={!justificationText.trim()}
                            style={{
                                minWidth: '190px',
                                padding: '10px 14px',
                                background:
                                    'linear-gradient(180deg, var(--ml-shell-strong) 0%, var(--ml-shell-elevated) 100%)',
                                color: 'var(--ml-paper-strong)',
                                border: '1px solid var(--ml-paper-line)',
                                fontWeight: 700,
                            }}
                        >
                            Submit Justification
                        </button>
                    </section>
                </div>,
                'Submit a justification to close this run, or redesign before ending.'
            );
        }

        return renderShell(
            <div
                style={{
                    display: 'grid',
                    gridTemplateRows: 'auto minmax(0, 1fr)',
                    gap: '14px',
                    width: '100%',
                    height: '100%',
                    minHeight: 0,
                    overflow: 'hidden',
                    paddingRight: '4px',
                }}
            >
                <div className="mission-control-slide" style={{ flex: '0 0 auto', marginBottom: 0 }}>
                    <div className="mission-control-slide-title">
                        <span>Impact Report</span>
                    </div>
                    <div className="mission-control-slide-meta">
                        [REAL-WORLD CONSEQUENCES]
                    </div>
                </div>

                <div style={{ minHeight: 0, overflow: 'hidden' }}>
                    {analysisPhase !== 'complete' ? (
                        <div className="mission-impact-loading" aria-label="Loading impact report">
                            <div className="mission-impact-loader-panel" role="status">
                                <div className="mission-impact-loader" aria-hidden="true">
                                    <span />
                                </div>
                                <div className="mission-impact-loading-text">
                                    Compiling real-world impact
                                    <span className="mission-impact-loading-dots" aria-hidden="true">
                                        <span>.</span>
                                        <span>.</span>
                                        <span>.</span>
                                    </span>
                                </div>
                                <div className="mission-impact-loading-bar" aria-hidden="true">
                                    <span />
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div
                            style={{
                                display: 'grid',
                                gridTemplateRows: 'minmax(0, 1fr) auto',
                                gap: '12px',
                                height: '100%',
                                minHeight: 0,
                            }}
                        >
                            <section
                                className="border-raised"
                                style={{
                                    minHeight: 0,
                                    overflowY: 'auto',
                                    padding: '12px',
                                    background: 'rgba(10, 24, 16, 0.72)',
                                }}
                            >
                                <div style={{ fontSize: '10px', textTransform: 'uppercase', opacity: 0.75 }}>
                                    Real-World Impact
                                </div>
                                <div
                                    style={{
                                        display: 'grid',
                                        gap: '8px',
                                    }}
                                >
                                    {deploymentReport.peopleImpacts.length > 0 ? (
                                        deploymentReport.peopleImpacts.map((impact, index) => (
                                            <div
                                                key={`${impact}-${index}`}
                                                className="border-sunken"
                                                style={{
                                                    padding: '10px 12px',
                                                    background: 'rgba(0, 0, 0, 0.34)',
                                                    color: 'var(--text-secondary)',
                                                    lineHeight: 1.6,
                                                }}
                                            >
                                                {impact}
                                            </div>
                                        ))
                                    ) : (
                                        <div
                                            className="border-sunken"
                                            style={{
                                                padding: '10px 12px',
                                                background: 'rgba(0, 0, 0, 0.34)',
                                                color: 'var(--text-secondary)',
                                                lineHeight: 1.5,
                                            }}
                                        >
                                            No real-world impact notes were attached to the deployed
                                            choices.
                                        </div>
                                    )}
                                </div>
                            </section>

                            <section
                                style={{
                                    display: 'flex',
                                    justifyContent: 'center',
                                    gap: '10px',
                                    flexWrap: 'wrap',
                                }}
                            >
                                <button
                                    type="button"
                                    className="ml-tree-btn"
                                    onClick={handleAcceptAndJustify}
                                    style={{
                                        minWidth: '164px',
                                        padding: '10px 14px',
                                        background:
                                            'linear-gradient(180deg, var(--ml-shell-strong) 0%, var(--ml-shell-elevated) 100%)',
                                        color: 'var(--ml-paper-strong)',
                                        border: '1px solid var(--ml-paper-line)',
                                        fontWeight: 700,
                                    }}
                                >
                                    Accept and Justify
                                </button>
                                <button
                                    type="button"
                                    className="ml-tree-btn"
                                    onClick={handleRedesign}
                                    style={{
                                        minWidth: '164px',
                                        padding: '10px 14px',
                                        background:
                                            'linear-gradient(180deg, var(--ml-success) 0%, var(--ml-success-mid) 100%)',
                                        color: 'var(--ml-shell-contrast)',
                                        border: '1px solid var(--ml-success-strong)',
                                        fontWeight: 700,
                                    }}
                                >
                                    Redesign the System
                                </button>
                            </section>
                        </div>
                    )}
                </div>
            </div>,
            analysisPhase === 'complete'
                ? ''
                : 'Mission Control is compiling the deployed impact report.'
        );
    }

    if (hasLaunched) {
        return renderShell(
            <div className="mission-control-slide">
                <div className="mission-control-slide-title">
                    <span>Mission Control Standing By</span>
                </div>
                <div className="mission-control-slide-meta">[AWAITING DEPLOYMENT]</div>
                <pre className="mission-control-slide-body">
                    {'ML Studio has been unlocked.\n\nDeploy a trained system to send its impact report back here.\n\nMission Control will summarize the value tradeoffs and human consequences attached to your selected choices.'}
                </pre>
            </div>,
            'Press Enter to return to ML Studio'
        );
    }

    return renderShell(
        activeSlide ? (
            <div className="mission-control-slide mission-control-briefing-slide">
                <div className="mission-control-slide-title" aria-label={activeSlide.step.title}>
                    <span>{activeSlide.step.title}</span>
                </div>
                <div className="mission-control-briefing-body-wrap">
                    <pre className="mission-control-slide-body">
                        {activeSlide.text}
                        {activeSlide.isTyping && (
                            <span className="mission-cursor" aria-hidden="true" />
                        )}
                    </pre>
                </div>
            </div>
        ) : null,
        'Press Enter to continue'
    );
}
