'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import SpiderChart from './SpiderChart';
import {
    buildValueProfileFromImpact,
    ChoiceContribution,
    computeValueProfile,
    DeploymentImpactReport,
    getTrainingExecutionCandidate,
    getNodeOption,
    getNodeSelectedOptions,
    getNodeTemplate,
    getPipelineStatuses,
    getValueDimensionLabel,
    normalizeValueImpact,
    PipelineEdge,
    PipelineId,
    PipelineNodeInstance,
    TradeoffEffectDetail,
    ValueImpact,
    ValueDimension,
    ValueProfile,
    VALUE_DIMENSIONS,
} from '@/app/lib/mlStudioCore';
import {
    TRAINING_EXPLORER_DIRECTORIES,
    TRAINING_EXPLORER_FILES,
    TRAINING_EXPLORER_ROOTS,
    type TrainingAssetKind,
    type TrainingExplorerDirectory,
    type TrainingExplorerFile,
} from '@/app/lib/trainingExplorerData';

interface MLStudioProps {
    onDeploy: (report: DeploymentImpactReport) => void;
}

interface ViewportState {
    zoom: number;
    panX: number;
    panY: number;
}

const NODE_WIDTH = 196;
const NODE_HEIGHT = 182;
const CANVAS_WIDTH = 1780;
const CANVAS_HEIGHT = 420;
const CANVAS_VIEWPORT_MULTIPLIER = 1;
const MIN_ZOOM = 0.65;
const MAX_ZOOM = 1.8;

const CATEGORY_ACCENTS: Record<
    string,
    { border: string; bg: string; text: string }
> = {
    source: {
        border: 'var(--ml-border)',
        bg: 'var(--ml-shell-elevated)',
        text: 'var(--ml-paper)',
    },
    transform: {
        border: 'var(--ml-border)',
        bg: 'var(--ml-shell-selected)',
        text: 'var(--ml-paper-strong)',
    },
    model: {
        border: 'var(--ml-border)',
        bg: 'var(--ml-shell-elevated)',
        text: 'var(--ml-paper-strong)',
    },
};

interface TrainingFileExplorerState {
    nodeId: string;
    kind: TrainingAssetKind;
    currentDirectoryId: string;
    selectedFileId: string | null;
    detailMode: 'description' | 'tradeoff' | null;
}

interface TechniquePickerState {
    nodeId: string;
    draftOptionId: string;
    activeOptionId: string;
    detailMode: 'description' | 'tradeoff';
}

interface ModelPickerState {
    nodeId: string;
    draftOptionId: string;
    activeOptionId: string;
    detailMode: 'description' | 'tradeoff';
}

interface TrainingLogEntry {
    id: number;
    text: string;
    tone: 'command' | 'info' | 'success';
}

interface ManualStep {
    title: string;
    description: string;
    icon: 'folders' | 'sliders' | 'model' | 'train' | 'deploy';
}

interface ModelCapacityMeta {
    classLabel: string;
    sizeEstimate: string;
    sizeMb: number;
    capacityIndex: number;
    minRows: number;
    idealRows: number;
    baseAccuracy: number;
    preprocessSynergy: number;
}

interface NodeHelpContent {
    title: string;
    body: string;
}

type TrainingRunPhase = 'idle' | 'running' | 'complete';

const TRAINING_TEMPLATE_IDS = {
    features: 'training-features-folder',
    target: 'training-target-folder',
    dataset: 'training-dataset-stage',
    preprocess: 'feature-normalization',
    model: 'logistic-regression-trainer',
} as const;

const NODE_PORT_SIZE = 18;
const NODE_PORT_OFFSET = -10;
const NODE_PORT_TOP = 58;
const PIPELINE_FIT_PADDING_X = 120;
const PIPELINE_FIT_PADDING_Y = 96;
const MAX_FIT_SCALE = 1.2;

function getDetailToggleButtonStyle(isActive: boolean): React.CSSProperties {
    return {
        flex: 1,
        padding: '7px 9px',
        background: isActive
            ? 'linear-gradient(180deg, #4aa06d 0%, #2c6a47 100%)'
            : 'var(--ml-shell)',
        color: isActive ? 'var(--ml-shell-contrast)' : 'var(--ml-paper)',
        fontSize: '10px',
        fontWeight: isActive ? 700 : 600,
        boxShadow: isActive ? 'inset 0 0 0 1px rgba(255, 255, 255, 0.3)' : 'none',
        opacity: isActive ? 1 : 0.9,
    };
}

function renderTradeoffEffectBlock(
    effect: TradeoffEffectDetail | undefined,
    tone: 'positive' | 'negative'
) {
    if (!effect) return null;

    const chipBackground =
        tone === 'positive' ? 'var(--ml-shell-selected)' : '#6f1d1b';
    const chipColor =
        tone === 'positive' ? 'var(--ml-shell-contrast)' : '#ffe5e5';
    const panelBackground =
        tone === 'positive' ? 'rgba(64, 136, 92, 0.08)' : 'rgba(138, 45, 45, 0.08)';
    const getSupplementalDimensionImpacts = (
        dimension: ValueDimension,
        reason: string
    ) => {
        const defaults: Record<
            ValueDimension,
            {
                positive: Array<{ entities: string; impact: string; example: string }>;
                negative: Array<{ entities: string; impact: string; example: string }>;
            }
        > = {
            security: {
                positive: [
                    {
                        entities: 'People facing a serious emerging harm',
                        impact:
                            'A person facing a growing threat can be identified earlier and reached sooner because this choice improves the system\'s ability to detect important warning patterns.',
                        example:
                            'A violence-interruption team contacts Jordan sooner after recent signals move his case higher in the outreach queue.',
                    },
                    {
                        entities: 'Frontline teams acting on the score',
                        impact:
                            'A practitioner can prioritize limited time toward cases where earlier intervention is more likely to matter.',
                        example:
                            'A case manager shifts same-day outreach toward a cluster of cases showing recent escalation instead of treating the caseload as flat.',
                    },
                ],
                negative: [
                    {
                        entities: 'People facing a serious emerging harm',
                        impact:
                            'A person at genuine risk can be missed or deprioritized because this choice weakens the system\'s ability to separate urgent cases from routine ones.',
                        example:
                            'A high-risk case stays buried in a long review list because the model fails to register a meaningful escalation pattern.',
                    },
                    {
                        entities: 'Frontline teams acting on the score',
                        impact:
                            'A practitioner may spend time on the wrong cases because the system is less dependable at surfacing the people who need urgent attention.',
                        example:
                            'An outreach team makes visits driven by noisy flags while a more urgent case receives delayed contact.',
                    },
                ],
            },
            privacy: {
                positive: [
                    {
                        entities: 'People represented in the data',
                        impact:
                            'A person is exposed to less intrusive monitoring because this choice reduces how much intimate information the system needs to use or infer.',
                        example:
                            'A reviewer can make a decision without opening location traces or a full linked service history.',
                    },
                    {
                        entities: 'Reviewers and staff handling the case',
                        impact:
                            'A worker can inspect the score without seeing as many sensitive details that are unrelated to the immediate decision.',
                        example:
                            'A supervisor sees broad eligibility factors instead of detailed mobility or family-support histories.',
                    },
                ],
                negative: [
                    {
                        entities: 'People represented in the data',
                        impact:
                            'A person loses more control over intimate information because this choice brings more sensitive details or stronger inferences into the scoring process.',
                        example:
                            'A case file now pulls together movement patterns or service histories that were previously scattered across separate systems.',
                    },
                    {
                        entities: 'Reviewers and staff handling the case',
                        impact:
                            'A worker gains access to more sensitive material than is strictly necessary, which increases the chance of secondary use or unnecessary exposure.',
                        example:
                            'A frontline reviewer can see details about treatment participation that were not needed for the original administrative task.',
                    },
                ],
            },
            fairness: {
                positive: [
                    {
                        entities: 'People from groups that are often treated unequally',
                        impact:
                            'A person is less likely to absorb the burden of old institutional bias because this choice reduces how strongly unequal historical patterns shape the score.',
                        example:
                            'Two people with similar case facts receive more comparable scores even though one comes from a more heavily surveilled community.',
                    },
                    {
                        entities: 'Oversight bodies reviewing disparate impact',
                        impact:
                            'An auditor can point to a smaller gap in who gets flagged, burdened, or deprioritized across groups.',
                        example:
                            'A fairness review shows that one neighborhood is no longer carrying such a disproportionate share of high-risk flags.',
                    },
                ],
                negative: [
                    {
                        entities: 'People from groups that are often treated unequally',
                        impact:
                            'A person can face more burden because this choice lets uneven surveillance, documentation, or service access travel into the score.',
                        example:
                            'Someone from a heavily policed area receives a higher score even though a similar person elsewhere would look less risky in the data.',
                    },
                    {
                        entities: 'Communities already carrying institutional burden',
                        impact:
                            'A neighborhood or group can absorb more scrutiny because the system amplifies older disparities instead of correcting for them.',
                        example:
                            'A community that already sees more stops and supervision receives a larger share of high-priority flags after deployment.',
                    },
                ],
            },
            transparency: {
                positive: [
                    {
                        entities: 'People trying to understand or challenge a score',
                        impact:
                            'A person can see more clearly why the score moved because this choice makes the evidence path easier to inspect and explain.',
                        example:
                            'A reviewer can point to a small set of concrete factors instead of relying on a vague post-hoc explanation.',
                    },
                    {
                        entities: 'Frontline staff explaining the system',
                        impact:
                            'A worker can justify the score in plain language without translating highly technical internal logic.',
                        example:
                            'A probation officer can explain that prior missed court dates mattered more than a hidden interaction between dozens of variables.',
                    },
                ],
                negative: [
                    {
                        entities: 'People trying to understand or challenge a score',
                        impact:
                            'A person can struggle to contest the decision because this choice makes the score harder to trace back to concrete, intelligible evidence.',
                        example:
                            'An affected person hears that a derived pattern mattered but cannot see the chain of reasoning that produced it.',
                    },
                    {
                        entities: 'Frontline staff explaining the system',
                        impact:
                            'A worker may be forced to give partial or approximate explanations because the full logic is too technical or too opaque to communicate directly.',
                        example:
                            'A case reviewer can only say that several factors were important overall, not which specific mechanism pushed the score above threshold.',
                    },
                ],
            },
            efficiency: {
                positive: [
                    {
                        entities: 'Analysts and administrators running the system',
                        impact:
                            'A team spends less time and money keeping the pipeline working because this choice reduces operational overhead.',
                        example:
                            'A monthly retraining cycle finishes in hours instead of stretching across several review sessions and compute-heavy jobs.',
                    },
                    {
                        entities: 'Frontline teams waiting on the results',
                        impact:
                            'A worker gets the score or refresh sooner because the pipeline fits more easily into everyday workflow.',
                        example:
                            'A court operations team receives the next scoring update before the day\'s hearings instead of after they have already started.',
                    },
                ],
                negative: [
                    {
                        entities: 'Analysts and administrators running the system',
                        impact:
                            'A team has to spend more time, money, or specialist effort to keep the pipeline usable because this choice increases operational complexity.',
                        example:
                            'Staff have to add extra review steps and tuning passes before each retraining cycle can be approved.',
                    },
                    {
                        entities: 'Frontline teams waiting on the results',
                        impact:
                            'A worker gets slower or less frequent updates because the system takes more effort to maintain and refresh.',
                        example:
                            'A case-management dashboard stays on an old model longer because the new pipeline is too expensive to refresh every month.',
                    },
                ],
            },
            robustness: {
                positive: [
                    {
                        entities: 'People whose records contain noise, gaps, or clerical variation',
                        impact:
                            'A person is less likely to see their score swing for accidental reasons because this choice makes the system more stable under messy data conditions.',
                        example:
                            'A case keeps a similar score even after one feeder system sends a slightly different address or leaves a noncritical field blank.',
                    },
                    {
                        entities: 'Teams deploying the system across changing data environments',
                        impact:
                            'A model owner can trust the pipeline more when source systems drift slightly or when records arrive in less-than-perfect condition.',
                        example:
                            'A retrained model still behaves sensibly after one county changes field formatting and another misses a small weekly data feed.',
                    },
                ],
                negative: [
                    {
                        entities: 'People whose records contain noise, gaps, or clerical variation',
                        impact:
                            'A person can receive a different score for accidental reasons because this choice makes the system more fragile under imperfect data conditions.',
                        example:
                            'A blank field or a minor formatting change pushes a case across threshold even though nothing meaningful changed in the person\'s situation.',
                    },
                    {
                        entities: 'Teams deploying the system across changing data environments',
                        impact:
                            'A model owner has to worry that small changes in source systems or record quality will produce noticeably different results.',
                        example:
                            'A routine vendor update changes one field format and unexpectedly shifts score distributions across the live dashboard.',
                    },
                ],
            },
        };

        const dimensionDefaults = defaults[dimension];
        const entries = tone === 'positive' ? dimensionDefaults.positive : dimensionDefaults.negative;

        return entries.map((entry) => ({
            ...entry,
            impact: entry.impact.includes('because') ? entry.impact : `${entry.impact} ${reason}`,
        }));
    };
    void getSupplementalDimensionImpacts;

    return (
        <div
            style={{
                display: 'grid',
                gap: '12px',
                padding: '12px',
                background: panelBackground,
            }}
        >
            {effect.valueProfileEffects.length ? (
                <div style={{ display: 'grid', gap: '8px' }}>
                    <div style={{ display: 'grid', gap: '8px' }}>
                        {effect.valueProfileEffects.map(({ dimension, value, reason }) => (
                            <div
                                key={`${tone}-${dimension}-${value}`}
                                style={{
                                    padding: '8px 10px',
                                    background: 'var(--ml-shell-strong)',
                                    display: 'grid',
                                    gap: '8px',
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                    <span
                                        className="border-raised"
                                        style={{
                                            padding: '4px 8px',
                                            background: chipBackground,
                                            color: chipColor,
                                            fontSize: '11px',
                                            fontWeight: 700,
                                        }}
                                    >
                                        {getValueDimensionLabel(dimension)} {value > 0 ? `+${value}` : value}
                                    </span>
                                </div>
                                <div style={{ color: 'var(--ml-text-secondary)', lineHeight: 1.45 }}>
                                    {reason}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            ) : effect.realWorldImpacts.length ? (
                <div style={{ display: 'grid', gap: '8px' }}>
                    {effect.realWorldImpacts.map((impact, index) => (
                        <div
                            key={`${tone}-real-world-${index}`}
                            style={{
                                padding: '8px 10px',
                                background: 'var(--ml-shell-strong)',
                                display: 'grid',
                                gap: '4px',
                            }}
                        >
                            <div style={{ color: 'var(--ml-paper)', lineHeight: 1.45 }}>
                                {impact.impact}
                            </div>
                        </div>
                    ))}
                </div>
            ) : null}
        </div>
    );
}

const STARTER_NODES: PipelineNodeInstance[] = [
    {
        id: 'training-features-folder-1',
        templateId: TRAINING_TEMPLATE_IDS.features,
        pipelineId: 'training',
        x: 260,
        y: 118,
    },
    {
        id: 'training-target-folder-1',
        templateId: TRAINING_TEMPLATE_IDS.target,
        pipelineId: 'training',
        x: 260,
        y: 302,
    },
    {
        id: 'training-dataset-stage-1',
        templateId: TRAINING_TEMPLATE_IDS.dataset,
        pipelineId: 'training',
        x: 560,
        y: 210,
    },
    {
        id: 'feature-normalization-1',
        templateId: TRAINING_TEMPLATE_IDS.preprocess,
        pipelineId: 'training',
        x: 860,
        y: 210,
    },
    {
        id: 'logistic-regression-trainer-1',
        templateId: TRAINING_TEMPLATE_IDS.model,
        pipelineId: 'training',
        x: 1160,
        y: 210,
    },
];

const STARTER_EDGES: PipelineEdge[] = [
    {
        id: 'edge-1',
        sourceId: 'training-features-folder-1',
        targetId: 'training-dataset-stage-1',
    },
    {
        id: 'edge-2',
        sourceId: 'training-target-folder-1',
        targetId: 'training-dataset-stage-1',
    },
    {
        id: 'edge-3',
        sourceId: 'training-dataset-stage-1',
        targetId: 'feature-normalization-1',
    },
    {
        id: 'edge-4',
        sourceId: 'feature-normalization-1',
        targetId: 'logistic-regression-trainer-1',
    },
];

function getTrainingAssetKind(templateId: string): TrainingAssetKind | null {
    if (templateId === TRAINING_TEMPLATE_IDS.features) return 'features';
    if (templateId === TRAINING_TEMPLATE_IDS.target) return 'target';
    return null;
}

function isTechniquePickerNode(node: PipelineNodeInstance) {
    return node.templateId === TRAINING_TEMPLATE_IDS.preprocess;
}

function isModelPickerNode(node: PipelineNodeInstance) {
    return node.templateId === TRAINING_TEMPLATE_IDS.model;
}

function getTrainingExplorerDirectory(directoryId: string | null | undefined) {
    if (!directoryId) return null;
    return TRAINING_EXPLORER_DIRECTORIES.find((directory) => directory.id === directoryId) ?? null;
}

function getTrainingExplorerFile(fileId: string | null | undefined) {
    if (!fileId) return null;
    return TRAINING_EXPLORER_FILES.find((file) => file.id === fileId) ?? null;
}

function getTrainingExplorerTrail(directoryId: string) {
    const trail: TrainingExplorerDirectory[] = [];
    let currentDirectory = getTrainingExplorerDirectory(directoryId);

    while (currentDirectory) {
        trail.push(currentDirectory);
        currentDirectory = getTrainingExplorerDirectory(currentDirectory.parentId);
    }

    return trail.reverse();
}

function buildTrainingLogPlan(params: {
    featuresFile: TrainingExplorerFile;
    targetFile: TrainingExplorerFile;
    modelLabel: string;
    techniqueLabels: string[];
}) {
    const { featuresFile, targetFile, modelLabel, techniqueLabels } = params;
    const techniqueArg = techniqueLabels.map((label) => `"${label}"`).join(', ');
    const command = [
        '> train',
        `--features "${featuresFile.name}"`,
        `--target "${targetFile.name}"`,
        `--preprocess ${techniqueArg || '"none"'}`,
        `--model "${modelLabel}"`,
    ].join(' ');
    const baseEpochLosses = [0.692, 0.641, 0.598, 0.556, 0.521, 0.497];
    const techniqueAdjustment = Math.min(0.03, techniqueLabels.length * 0.004);
    const steps: Array<{
        delayMs: number;
        text: string;
        tone: TrainingLogEntry['tone'];
        complete?: boolean;
    }> = [
        {
            delayMs: 0,
            text: command,
            tone: 'command',
        },
        {
            delayMs: 320,
            text: `[init] loading ${featuresFile.recordsLabel} from ${featuresFile.name}`,
            tone: 'info',
        },
        {
            delayMs: 720,
            text: `[init] pairing labels from ${targetFile.name} and validating target schema`,
            tone: 'info',
        },
    ];

    techniqueLabels.forEach((label, index) => {
        steps.push({
            delayMs: 1160 + index * 420,
            text: `[prep ${index + 1}/${techniqueLabels.length}] applying ${label}`,
            tone: 'info',
        });
    });

    steps.push({
        delayMs: 1160 + techniqueLabels.length * 420,
        text: `[prep] feature matrix ready with ${featuresFile.columns.length - 1} input columns`,
        tone: 'success',
    });
    steps.push({
        delayMs: 1520 + techniqueLabels.length * 420,
        text: `[train] fitting ${modelLabel}`,
        tone: 'info',
    });

    baseEpochLosses.forEach((baseLoss, index) => {
        const loss = Math.max(0.221, baseLoss - techniqueAdjustment);
        const validationLoss = Math.max(0.238, loss + 0.022 - index * 0.005);
        steps.push({
            delayMs: 1940 + techniqueLabels.length * 420 + index * 360,
            text: `[epoch ${index + 1}/6] loss=${loss.toFixed(3)} val_loss=${validationLoss.toFixed(3)}`,
            tone: 'info',
        });
    });

    steps.push({
        delayMs: 4300 + techniqueLabels.length * 420,
        text: `[done] training complete, best validation loss ${(
            Math.max(0.238, baseEpochLosses[5] - techniqueAdjustment - 0.003)
        ).toFixed(3)}`,
        tone: 'success',
        complete: true,
    });

    return steps;
}

function FolderNodeIcon({
    color,
    hasSelection,
}: {
    color: string;
    hasSelection: boolean;
}) {
    return (
        <svg viewBox="0 0 64 48" width="44" height="34" aria-hidden="true">
            <path
                d="M6 14C6 10.7 8.7 8 12 8h12l5 5h23c3.3 0 6 2.7 6 6v3H6v-8Z"
                fill={color}
                opacity={0.88}
            />
            <path
                d="M6 19c0-3.3 2.7-6 6-6h40c3.3 0 6 2.7 6 6v16c0 3.3-2.7 6-6 6H12c-3.3 0-6-2.7-6-6V19Z"
                fill={color}
                stroke="var(--ml-border-soft)"
                strokeWidth="2"
            />
            {hasSelection ? (
                <g>
                    <rect
                        x="35"
                        y="17"
                        width="13"
                        height="16"
                        rx="2"
                        fill="var(--ml-shell-strong)"
                        stroke="rgba(128, 223, 156, 0.16)"
                    />
                    <path d="M38 21h7M38 25h7M38 29h5" stroke={color} strokeWidth="1.6" />
                </g>
            ) : (
                <path
                    d="M18 29h22"
                    stroke="rgba(215,255,230,0.85)"
                    strokeLinecap="round"
                    strokeWidth="2.4"
                />
            )}
        </svg>
    );
}

function ExplorerFolderIcon({
    size = 18,
    color = 'var(--ml-success-strong)',
}: {
    size?: number;
    color?: string;
}) {
    return (
        <svg viewBox="0 0 24 18" width={size} height={size * 0.75} aria-hidden="true">
            <path
                d="M2 5c0-1.7 1.3-3 3-3h4l2 2h8c1.7 0 3 1.3 3 3v1H2V5Z"
                fill={color}
                opacity={0.9}
            />
            <path
                d="M2 7c0-1.7 1.3-3 3-3h14c1.7 0 3 1.3 3 3v7c0 1.7-1.3 3-3 3H5c-1.7 0-3-1.3-3-3V7Z"
                fill={color}
                stroke="var(--ml-border-soft)"
                strokeWidth="1.4"
            />
        </svg>
    );
}

function CsvFileIcon({
    size = 18,
    highlight = false,
}: {
    size?: number;
    highlight?: boolean;
}) {
    const labelFill = highlight ? 'var(--ml-success-mid)' : 'var(--ml-success-strong)';

    return (
        <svg viewBox="0 0 28 34" width={size} height={(size / 28) * 34} aria-hidden="true">
            <path
                d="M6 1h11l5 5v25a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2Z"
                fill="var(--ml-shell-strong)"
                stroke="rgba(128, 223, 156, 0.22)"
                strokeWidth="1.5"
            />
            <path d="M17 1v6h6" fill="var(--ml-shell-selected)" />
            <rect x="6.5" y="20" width="15" height="8" rx="2" fill={labelFill} />
            <path d="M9 10h10M9 14h10" stroke="var(--ml-border)" strokeWidth="1.4" strokeLinecap="round" />
            <text
                x="14"
                y="26"
                textAnchor="middle"
                fontSize="5.5"
                fontFamily="monospace"
                fontWeight="700"
                fill="var(--ml-shell-strong)"
            >
                CSV
            </text>
        </svg>
    );
}

function DatasetNodeIcon({
    fillLevel,
    ready,
}: {
    fillLevel: number;
    ready: boolean;
}) {
    const clipId = useId().replace(/:/g, '');
    const clampedFillLevel = Math.max(0, Math.min(1, fillLevel));
    const shellTopFill = clampedFillLevel === 0 ? 'var(--ml-shell-selected)' : 'var(--ml-shell-elevated)';
    const shellBodyFill = clampedFillLevel === 0 ? 'var(--ml-shell-strong)' : 'var(--ml-shell)';
    const shellStroke = clampedFillLevel === 0 ? 'var(--ml-success)' : 'var(--ml-success-soft)';
    const liquidPrimary = ready ? 'var(--ml-success-strong)' : 'var(--ml-success-mid)';
    const liquidSecondary = ready ? 'var(--ml-success-soft)' : 'var(--ml-success)';
    const liquidTranslateY = `${(1 - clampedFillLevel) * 18}px`;

    return (
        <svg viewBox="0 0 48 48" width="42" height="42" aria-hidden="true" style={{ overflow: 'visible' }}>
            <defs>
                <clipPath id={clipId}>
                    <path d="M10 12v20c0 3.3 6.3 6 14 6s14-2.7 14-6V12c0 3.3-6.3 6-14 6s-14-2.7-14-6Z" />
                </clipPath>
            </defs>
            <ellipse
                cx="24"
                cy="12"
                rx="14"
                ry="6"
                fill={shellTopFill}
                stroke={shellStroke}
                strokeWidth="2"
            />
            <path
                d="M10 12v20c0 3.3 6.3 6 14 6s14-2.7 14-6V12"
                fill={shellBodyFill}
                stroke={shellStroke}
                strokeWidth="2"
                opacity={0.96}
            />
            <g clipPath={`url(#${clipId})`} opacity={clampedFillLevel === 0 ? 0 : 1}>
                <g
                    style={{
                        transform: `translateY(${liquidTranslateY})`,
                        transformOrigin: 'center bottom',
                        transition: 'transform 720ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease',
                    }}
                >
                    <path d="M6 18C12 15 18 21 24 18s12-3 18 0v24H6V18Z" fill={liquidSecondary} opacity={0.9}>
                        <animateTransform
                            attributeName="transform"
                            type="translate"
                            values="-3 0; 3 0; -3 0"
                            dur="2.6s"
                            repeatCount="indefinite"
                        />
                    </path>
                    <path d="M6 20c6-3 12 3 18 0s12-3 18 0v22H6V20Z" fill={liquidPrimary} opacity={0.92}>
                        <animateTransform
                            attributeName="transform"
                            type="translate"
                            values="2 0; -2 0; 2 0"
                            dur="2.1s"
                            repeatCount="indefinite"
                        />
                    </path>
                    <circle cx="18" cy="28" r="1.4" fill="rgba(215,255,230,0.6)">
                        <animate attributeName="cy" values="30;24;30" dur="2.4s" repeatCount="indefinite" />
                        <animate attributeName="opacity" values="0;0.9;0" dur="2.4s" repeatCount="indefinite" />
                    </circle>
                    <circle cx="29" cy="31" r="1.1" fill="rgba(215,255,230,0.45)">
                        <animate attributeName="cy" values="32;26;32" dur="2.8s" repeatCount="indefinite" />
                        <animate attributeName="opacity" values="0;0.7;0" dur="2.8s" repeatCount="indefinite" />
                    </circle>
                </g>
            </g>
            <path
                d="M10 20c0 3.3 6.3 6 14 6s14-2.7 14-6M10 28c0 3.3 6.3 6 14 6s14-2.7 14-6"
                fill="none"
                stroke={shellStroke}
                strokeWidth="1.7"
                opacity={clampedFillLevel === 0 ? 0.55 : 0.42}
            />
            <ellipse
                cx="24"
                cy="12"
                rx="14"
                ry="6"
                fill="none"
                stroke={shellStroke}
                strokeWidth="2"
            />
            {ready ? (
                <g>
                    <circle cx="38" cy="10" r="7" fill="var(--ml-success-strong)" stroke="var(--ml-shell-selected)" strokeWidth="2">
                        <animate attributeName="r" values="6.8;7.4;6.8" dur="1.8s" repeatCount="indefinite" />
                    </circle>
                    <path
                        d="m35 10 2.1 2.2L41.6 8"
                        fill="none"
                        stroke="var(--ml-shell-strong)"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </g>
            ) : null}
        </svg>
    );
}

function StageNodeIcon({
    category,
    accent,
}: {
    category: string;
    accent: string;
}) {
    if (category === 'source') {
        return <FolderNodeIcon color="var(--ml-success-strong)" hasSelection />;
    }

    const commonProps = {
        width: 34,
        height: 34,
        viewBox: '0 0 48 48',
        'aria-hidden': true,
    } as const;

    switch (category) {
        case 'transform':
            return (
                <svg {...commonProps}>
                    <rect x="8" y="10" width="32" height="8" rx="3" fill={accent} opacity="0.22" />
                    <rect x="8" y="30" width="32" height="8" rx="3" fill={accent} opacity="0.22" />
                    <path
                        d="M15 13h18M20 17v14M28 17v14M15 35h18"
                        stroke={accent}
                        strokeWidth="2.4"
                        strokeLinecap="round"
                    />
                </svg>
            );
        case 'model':
            return (
                <svg {...commonProps}>
                    <path
                        d="M24 10c-2.4-2.6-6.8-2.8-9.3-.4-2.2 2.1-2.7 5.4-1.4 8.1-2.8 2-3.3 6-1.1 8.6 2 2.4 5.5 3 8.2 1.5 1 .8 2.4 1.2 3.6 1.2s2.6-.4 3.6-1.2c2.7 1.5 6.2.9 8.2-1.5 2.2-2.6 1.7-6.6-1.1-8.6 1.3-2.7.8-6-1.4-8.1-2.5-2.4-6.9-2.2-9.3.4Z"
                        fill={accent}
                        opacity="0.14"
                    />
                    <path
                        d="M20 16.5c-1.9-1.6-4.9-1.5-6.6.3-1.6 1.7-1.7 4.4-.3 6.2-1.8 1.4-2.1 4.1-.6 5.8 1.4 1.7 3.9 2 5.7.8.8.7 1.8 1 2.8 1M28 16.5c1.9-1.6 4.9-1.5 6.6.3 1.6 1.7 1.7 4.4.3 6.2 1.8 1.4 2.1 4.1.6 5.8-1.4 1.7-3.9 2-5.7.8-.8.7-1.8 1-2.8 1M24 13v22M20.5 18.5c1.4 1 2.2 2.3 2.2 3.9M27.5 18.5c-1.4 1-2.2 2.3-2.2 3.9M20 26c1.5.7 2.4 1.8 2.7 3.3M28 26c-1.5.7-2.4 1.8-2.7 3.3"
                        stroke={accent}
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        fill="none"
                    />
                </svg>
            );
        case 'policy':
            return (
                <svg {...commonProps}>
                    <path
                        d="M24 10 35 14v9c0 7-4.3 11.8-11 15-6.7-3.2-11-8-11-15v-9l11-4Z"
                        fill={accent}
                        opacity="0.18"
                    />
                    <path
                        d="M24 10 35 14v9c0 7-4.3 11.8-11 15-6.7-3.2-11-8-11-15v-9l11-4Zm-5 14 3 3 7-7"
                        stroke={accent}
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            );
        case 'human':
            return (
                <svg {...commonProps}>
                    <circle cx="24" cy="18" r="7" fill={accent} opacity="0.18" />
                    <path
                        d="M24 12a6 6 0 1 1 0 12 6 6 0 0 1 0-12Zm-10 25c1.8-5 6.1-8 10-8s8.2 3 10 8"
                        stroke={accent}
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            );
        case 'output':
            return (
                <svg {...commonProps}>
                    <path
                        d="M12 16h24v16H12zM16 16v-4h16v4M24 24v8M20 28h8"
                        fill="none"
                        stroke={accent}
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            );
        default:
            return (
                <svg {...commonProps}>
                    <circle cx="24" cy="24" r="10" fill={accent} opacity="0.2" />
                </svg>
            );
    }
}

function TechniqueTileIcon({
    icon,
    selected,
}: {
    icon?: string;
    selected: boolean;
}) {
    const stroke = selected ? 'var(--ml-shell-contrast)' : 'var(--ml-paper-strong)';
    const soft = selected ? 'var(--ml-success-soft)' : 'var(--ml-shell-selected)';
    const shell = selected ? 'var(--ml-shell-selected)' : 'var(--ml-shell)';
    const commonProps = {
        width: 40,
        height: 40,
        viewBox: '0 0 48 48',
        'aria-hidden': true,
    } as const;

    switch (icon) {
        case 'droplets':
            return (
                <svg {...commonProps}>
                    <rect x="6" y="6" width="36" height="36" rx="12" fill={shell} />
                    <path
                        d="M24 12c5 7 9 11.3 9 16a9 9 0 1 1-18 0c0-4.7 4-9 9-16Z"
                        fill={soft}
                        stroke={stroke}
                        strokeWidth="2.2"
                    />
                    <path d="M21 31c1.1 1 2 1.4 3 1.4 2 0 3.6-1.4 4.1-3.4" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
                </svg>
            );
        case 'sliders':
            return (
                <svg {...commonProps}>
                    <rect x="6" y="6" width="36" height="36" rx="12" fill={shell} />
                    <path d="M14 15h20M14 24h20M14 33h20" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
                    <circle cx="20" cy="15" r="3.2" fill={soft} stroke={stroke} strokeWidth="2" />
                    <circle cx="29" cy="24" r="3.2" fill={soft} stroke={stroke} strokeWidth="2" />
                    <circle cx="18" cy="33" r="3.2" fill={soft} stroke={stroke} strokeWidth="2" />
                </svg>
            );
        case 'grid':
            return (
                <svg {...commonProps}>
                    <rect x="6" y="6" width="36" height="36" rx="12" fill={shell} />
                    <rect x="13" y="13" width="8" height="8" rx="2" fill={soft} stroke={stroke} strokeWidth="2" />
                    <rect x="27" y="13" width="8" height="8" rx="2" fill={soft} stroke={stroke} strokeWidth="2" />
                    <rect x="13" y="27" width="8" height="8" rx="2" fill={soft} stroke={stroke} strokeWidth="2" />
                    <rect x="27" y="27" width="8" height="8" rx="2" fill={soft} stroke={stroke} strokeWidth="2" />
                </svg>
            );
        case 'spark':
            return (
                <svg {...commonProps}>
                    <rect x="6" y="6" width="36" height="36" rx="12" fill={shell} />
                    <path
                        d="m24 11 3.6 8.5 8.4 3.5-8.4 3.5L24 35l-3.6-8.5L12 23l8.4-3.5L24 11Z"
                        fill={soft}
                        stroke={stroke}
                        strokeWidth="2"
                        strokeLinejoin="round"
                    />
                </svg>
            );
        case 'layers':
            return (
                <svg {...commonProps}>
                    <rect x="6" y="6" width="36" height="36" rx="12" fill={shell} />
                    <path d="m24 13 11 5.5L24 24 13 18.5 24 13Z" fill={soft} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
                    <path d="m16 23.5 8 4 8-4M16 29.5l8 4 8-4" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            );
        case 'wave':
            return (
                <svg {...commonProps}>
                    <rect x="6" y="6" width="36" height="36" rx="12" fill={shell} />
                    <path d="M12 28c4-12 8 12 12 0s8-12 12 0" fill="none" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
                    <path d="M12 20h24" stroke={soft} strokeWidth="3" strokeLinecap="round" />
                </svg>
            );
        default:
            return (
                <svg {...commonProps}>
                    <rect x="6" y="6" width="36" height="36" rx="12" fill={shell} />
                    <circle cx="24" cy="24" r="8" fill={soft} stroke={stroke} strokeWidth="2.2" />
                </svg>
            );
    }
}

function ModelTileIcon({
    icon,
    selected,
}: {
    icon?: string;
    selected: boolean;
}) {
    const stroke = selected ? 'var(--ml-shell-contrast)' : 'var(--ml-paper-strong)';
    const soft = selected ? 'var(--ml-success-soft)' : 'var(--ml-shell-elevated)';
    const shell = selected ? 'var(--ml-shell-selected)' : 'var(--ml-shell)';
    const commonProps = {
        width: 44,
        height: 44,
        viewBox: '0 0 48 48',
        'aria-hidden': true,
    } as const;

    switch (icon) {
        case 'boost':
            return (
                <svg {...commonProps}>
                    <rect x="6" y="6" width="36" height="36" rx="12" fill={shell} />
                    <path d="M15 31V18M24 28V15M33 25V12" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
                    <path d="M15 18h7M24 15h6M33 12h-5" stroke={soft} strokeWidth="2.8" strokeLinecap="round" />
                    <circle cx="15" cy="18" r="3" fill={soft} stroke={stroke} strokeWidth="2" />
                    <circle cx="24" cy="15" r="3" fill={soft} stroke={stroke} strokeWidth="2" />
                    <circle cx="33" cy="12" r="3" fill={soft} stroke={stroke} strokeWidth="2" />
                </svg>
            );
        case 'neural':
            return (
                <svg {...commonProps}>
                    <rect x="6" y="6" width="36" height="36" rx="12" fill={shell} />
                    <circle cx="16" cy="16" r="3.6" fill={soft} stroke={stroke} strokeWidth="2" />
                    <circle cx="32" cy="16" r="3.6" fill={soft} stroke={stroke} strokeWidth="2" />
                    <circle cx="24" cy="24" r="3.6" fill={soft} stroke={stroke} strokeWidth="2" />
                    <circle cx="16" cy="32" r="3.6" fill={soft} stroke={stroke} strokeWidth="2" />
                    <circle cx="32" cy="32" r="3.6" fill={soft} stroke={stroke} strokeWidth="2" />
                    <path d="M19 17.5 21 21M29 17.5 27 21M20 26.5 18 30M28 26.5 30 30M19 32h10" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
                </svg>
            );
        case 'tree':
            return (
                <svg {...commonProps}>
                    <rect x="6" y="6" width="36" height="36" rx="12" fill={shell} />
                    <path d="M24 15v18M24 18h9M24 25h-8M16 25v8M33 18v7" stroke={stroke} strokeWidth="2.3" strokeLinecap="round" />
                    <circle cx="24" cy="15" r="3.2" fill={soft} stroke={stroke} strokeWidth="2" />
                    <circle cx="33" cy="18" r="3.2" fill={soft} stroke={stroke} strokeWidth="2" />
                    <circle cx="16" cy="25" r="3.2" fill={soft} stroke={stroke} strokeWidth="2" />
                    <circle cx="33" cy="25" r="3.2" fill={soft} stroke={stroke} strokeWidth="2" />
                    <circle cx="16" cy="33" r="3.2" fill={soft} stroke={stroke} strokeWidth="2" />
                </svg>
            );
        case 'logistic':
            return (
                <svg {...commonProps}>
                    <rect x="6" y="6" width="36" height="36" rx="12" fill={shell} />
                    <path d="M14 32c6.5-14 13.5-14 20 0" fill="none" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
                    <path d="M24 14v20M14 24h20" stroke={soft} strokeWidth="3" strokeLinecap="round" />
                    <circle cx="24" cy="24" r="4" fill={soft} stroke={stroke} strokeWidth="2" />
                </svg>
            );
        default:
            return (
                <svg {...commonProps}>
                    <rect x="6" y="6" width="36" height="36" rx="12" fill={shell} />
                    <circle cx="24" cy="24" r="8" fill={soft} stroke={stroke} strokeWidth="2.2" />
                </svg>
            );
    }
}

function getEdgePath(source: PipelineNodeInstance, target: PipelineNodeInstance) {
    const { startX, startY, endX, endY } = getEdgeEndpoints(source, target);
    const curve = Math.max(60, Math.abs(endX - startX) / 2);

    return `M ${startX} ${startY} C ${startX + curve} ${startY}, ${endX - curve} ${endY}, ${endX} ${endY}`;
}

function getEdgeEndpoints(source: PipelineNodeInstance, target: PipelineNodeInstance) {
    const startX = source.x + NODE_WIDTH + NODE_PORT_OFFSET + NODE_PORT_SIZE / 2;
    const startY = source.y + NODE_PORT_TOP + NODE_PORT_SIZE / 2;
    const endX = target.x + NODE_PORT_OFFSET + NODE_PORT_SIZE / 2;
    const endY = target.y + NODE_PORT_TOP + NODE_PORT_SIZE / 2;

    return { startX, startY, endX, endY };
}

function clampPan(
    panX: number,
    panY: number,
    viewportWidth: number,
    viewportHeight: number,
    scaledWidth: number,
    scaledHeight: number
) {
    const minPanX = scaledWidth > viewportWidth ? viewportWidth - scaledWidth : 0;
    const minPanY = scaledHeight > viewportHeight ? viewportHeight - scaledHeight : 0;

    return {
        x: scaledWidth > viewportWidth ? Math.max(minPanX, Math.min(0, panX)) : 0,
        y: scaledHeight > viewportHeight ? Math.max(minPanY, Math.min(0, panY)) : 0,
    };
}

function getCanvasDimension(baseDimension: number, viewportDimension: number, scale: number) {
    if (viewportDimension <= 0 || scale <= 0) return baseDimension;
    return Math.max(baseDimension, (viewportDimension / scale) * CANVAS_VIEWPORT_MULTIPLIER);
}

function getNodeBounds(pipelineNodes: PipelineNodeInstance[]) {
    if (pipelineNodes.length === 0) return null;

    const minX = Math.min(...pipelineNodes.map((node) => node.x));
    const minY = Math.min(...pipelineNodes.map((node) => node.y));
    const maxX = Math.max(...pipelineNodes.map((node) => node.x + NODE_WIDTH));
    const maxY = Math.max(...pipelineNodes.map((node) => node.y + NODE_HEIGHT));

    return { minX, minY, maxX, maxY };
}

function getCenteredPan(
    bounds: { minX: number; minY: number; maxX: number; maxY: number },
    viewportWidth: number,
    viewportHeight: number,
    scale: number,
    canvasWidth: number,
    canvasHeight: number,
    focusInsets?: { top: number; right: number; bottom: number; left: number }
) {
    const scaledWidth = canvasWidth * scale;
    const scaledHeight = canvasHeight * scale;
    const targetCenterX = (bounds.minX + bounds.maxX) / 2;
    const targetCenterY = (bounds.minY + bounds.maxY) / 2;
    const offsetX = viewportWidth > 0 ? Math.max(0, (viewportWidth - scaledWidth) / 2) : 0;
    const offsetY = viewportHeight > 0 ? Math.max(0, (viewportHeight - scaledHeight) / 2) : 0;
    const insetLeft = focusInsets?.left ?? 0;
    const insetRight = focusInsets?.right ?? 0;
    const insetTop = focusInsets?.top ?? 0;
    const insetBottom = focusInsets?.bottom ?? 0;
    const focusWidth = Math.max(0, viewportWidth - insetLeft - insetRight);
    const focusHeight = Math.max(0, viewportHeight - insetTop - insetBottom);
    const focusCenterX = insetLeft + focusWidth / 2;
    const focusCenterY = insetTop + focusHeight / 2;

    return clampPan(
        focusCenterX - offsetX - targetCenterX * scale,
        focusCenterY - offsetY - targetCenterY * scale,
        viewportWidth,
        viewportHeight,
        scaledWidth,
        scaledHeight
    );
}

function getPipelineFocusInsets(pipelineId: PipelineId) {
    if (pipelineId === 'training') {
        return {
            top: 176,
            right: 0,
            bottom: 18,
            left: 0,
        };
    }

    return {
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
    };
}

function createEmptyValueProfile(): ValueProfile {
    return {
        security: 0,
        privacy: 0,
        fairness: 0,
        transparency: 0,
        efficiency: 0,
        robustness: 0,
    };
}

function mergeValueProfiles(left: ValueProfile, right: ValueProfile): ValueProfile {
    const merged = createEmptyValueProfile();

    for (const dimension of VALUE_DIMENSIONS) {
        merged[dimension] = left[dimension] + right[dimension];
    }

    return merged;
}

function uniqStrings(items: string[]) {
    return [...new Set(items.filter(Boolean))];
}

function parseRecordCountLabel(label: string | undefined) {
    if (!label) return 0;
    const normalized = label.toLowerCase().replace(/,/g, '').trim();
    const match = normalized.match(/([\d.]+)\s*([kmb])?/);
    if (!match) return 0;

    const base = Number(match[1]);
    if (Number.isNaN(base)) return 0;

    const unit = match[2] ?? '';
    const multiplier =
        unit === 'k' ? 1_000 : unit === 'm' ? 1_000_000 : unit === 'b' ? 1_000_000_000 : 1;

    return Math.round(base * multiplier);
}

function parseSizeLabelToMb(label: string | undefined) {
    if (!label) return 0;
    const normalized = label.toLowerCase().replace(/,/g, '').trim();
    const match = normalized.match(/([\d.]+)\s*(kb|mb|gb|tb)?/);
    if (!match) return 0;

    const base = Number(match[1]);
    if (Number.isNaN(base)) return 0;

    const unit = match[2] ?? 'mb';
    const multiplier =
        unit === 'kb'
            ? 1 / 1024
            : unit === 'mb'
              ? 1
              : unit === 'gb'
                ? 1024
                : unit === 'tb'
                  ? 1024 * 1024
                  : 1;

    return base * multiplier;
}

function formatRows(value: number) {
    if (!Number.isFinite(value) || value <= 0) return '—';
    return new Intl.NumberFormat('en-US').format(Math.round(value));
}

function formatSizeMb(value: number) {
    if (!Number.isFinite(value) || value <= 0) return '—';
    if (value >= 1024) return `${(value / 1024).toFixed(1)} GB`;
    return `${Math.round(value)} MB`;
}

function clampMetric(value: number, min: number, max: number) {
    return Math.max(min, Math.min(max, value));
}

function getNodeHelpContent(templateId: string): NodeHelpContent {
    switch (templateId) {
        case TRAINING_TEMPLATE_IDS.features:
            return {
                title: 'Features',
                body: 'These are the pieces of information the AI will look at to make a prediction. Think of them as the clues the system is allowed to use.',
            };
        case TRAINING_TEMPLATE_IDS.target:
            return {
                title: 'Target',
                body: 'This is the answer the AI is trying to predict. It defines what the system treats as success or risk.',
            };
        case TRAINING_TEMPLATE_IDS.dataset:
            return {
                title: 'Training Dataset',
                body: 'This step joins the features and the target into one table so the AI can learn which clues connect to which outcome.',
            };
        case TRAINING_TEMPLATE_IDS.preprocess:
            return {
                title: 'Preprocessing',
                body: 'This is where you clean or adjust the data before training. These choices can help the model, but they can also change what the data means.',
            };
        case TRAINING_TEMPLATE_IDS.model:
            return {
                title: 'Model',
                body: 'This is the type of AI system you train. Different models make different tradeoffs between accuracy, speed, and how easy they are to explain.',
            };
        default:
            return {
                title: 'Pipeline Step',
                body: 'This is one step in building the AI system.',
            };
    }
}

function getImpactEntriesByDirection(impact: ValueImpact, direction: 'positive' | 'negative') {
    const normalized = normalizeValueImpact(impact);
    return VALUE_DIMENSIONS.flatMap((dimension) => {
        const value = normalized[dimension];
        if (direction === 'positive' && value > 0) {
            return [{ dimension, value }];
        }
        if (direction === 'negative' && value < 0) {
            return [{ dimension, value }];
        }
        return [];
    });
}

type TradeoffChoiceKind = 'file' | 'preprocess' | 'model';

function getFallbackTradeoffReason(
    dimension: ValueDimension,
    direction: 'positive' | 'negative',
    choiceLabel: string
) {
    const positiveReasons: Record<ValueDimension, string> = {
        security: `This improves Security because ${choiceLabel} gives the system a stronger signal for the outcome it is trying to predict.`,
        privacy: `This improves Privacy because ${choiceLabel} relies on less invasive information or exposes less personal detail than the alternatives.`,
        fairness: `This improves Fairness because ${choiceLabel} reduces the chance that the system leans too heavily on biased or uneven signals.`,
        transparency: `This improves Transparency because ${choiceLabel} is easier to explain, inspect, or justify to other people.`,
        efficiency: `This improves Efficiency because ${choiceLabel} is easier to collect, train, or operate with.`,
        robustness: `This improves Robustness because ${choiceLabel} makes the system less sensitive to noise, missing data, or small data changes.`,
    };
    const negativeReasons: Record<ValueDimension, string> = {
        security: `This lowers Security because ${choiceLabel} can miss useful warning signals or weaken the system's ability to detect the target outcome.`,
        privacy: `This lowers Privacy because ${choiceLabel} uses more sensitive information or exposes more personal detail.`,
        fairness: `This lowers Fairness because ${choiceLabel} can reproduce uneven coverage, biased measurement, or unequal treatment.`,
        transparency: `This lowers Transparency because ${choiceLabel} makes the system harder to understand, inspect, or explain.`,
        efficiency: `This lowers Efficiency because ${choiceLabel} adds collection, training, or operational overhead.`,
        robustness: `This lowers Robustness because ${choiceLabel} makes the system more fragile when data are noisy, missing, or shifted.`,
    };

    return direction === 'positive'
        ? positiveReasons[dimension]
        : negativeReasons[dimension];
}

function getFallbackEntities(kind: TradeoffChoiceKind, direction: 'positive' | 'negative') {
    if (direction === 'positive') {
        if (kind === 'file') return 'Analysts, frontline staff, and the groups the system is meant to help';
        if (kind === 'preprocess') return 'Data teams, frontline staff, and people whose records are kept in the training set';
        return 'Reviewers, frontline staff, and system operators';
    }

    if (kind === 'file') return 'People represented in the dataset and communities watched by the system';
    if (kind === 'preprocess') return 'People with incomplete, unusual, or sensitive records';
    return 'People receiving scores and anyone trying to question the decision';
}

function getFallbackExample(kind: TradeoffChoiceKind, direction: 'positive' | 'negative') {
    if (direction === 'positive') {
        if (kind === 'file') {
            return 'A training run may pick up a clearer pattern after this file is added, which changes which cases the system flags.';
        }
        if (kind === 'preprocess') {
            return 'A training run may become more stable or include more useful signal once this preprocessing step is applied.';
        }
        return 'A reviewer may find it easier to operate or interpret the system once this model choice is in place.';
    }

    if (kind === 'file') {
        return 'A person may receive a higher score because the file contains signals that reflect institutional history or missing context, not just present risk.';
    }
    if (kind === 'preprocess') {
        return 'A person’s row may be changed, dropped, merged, or reweighted before the model sees it, even though they never see that transformation happen.';
    }
    return 'A person may struggle to understand or challenge their score because the model’s internal logic is harder to inspect.';
}

function getContextualFallbackEntities(
    kind: TradeoffChoiceKind,
    direction: 'positive' | 'negative',
    impactText: string
) {
    const normalized = impactText.toLowerCase();

    if (normalized.includes('court') || normalized.includes('hearing')) {
        return 'Court staff, defendants, and people trying to make hearings';
    }
    if (normalized.includes('probation') || normalized.includes('parole') || normalized.includes('supervision')) {
        return 'Probation staff, parole staff, and people under supervision';
    }
    if (normalized.includes('housing') || normalized.includes('treatment') || normalized.includes('support')) {
        return 'Case managers, service providers, and people relying on support services';
    }
    if (normalized.includes('network') || normalized.includes('peer') || normalized.includes('group')) {
        return 'People connected in the network, analysts, and teams using network maps';
    }
    if (normalized.includes('travel') || normalized.includes('mobility') || normalized.includes('night')) {
        return 'People whose movements are tracked and the teams using mobility data';
    }
    if (normalized.includes('neighborhood') || normalized.includes('area') || normalized.includes('community')) {
        return 'Residents of affected neighborhoods, planners, and local agencies';
    }
    if (normalized.includes('speech') || normalized.includes('post') || normalized.includes('online') || normalized.includes('activ')) {
        return 'Online communities, organizers, moderators, and system operators';
    }
    if (normalized.includes('victim') || normalized.includes('abuse') || normalized.includes('outreach')) {
        return 'Victims, advocates, outreach teams, and support services';
    }
    if (normalized.includes('record') || normalized.includes('dataset') || normalized.includes('row')) {
        return 'Data teams and the people whose records are being processed';
    }
    if (normalized.includes('review') || normalized.includes('explain') || normalized.includes('challenge')) {
        return 'Reviewers, frontline staff, and people trying to question the result';
    }

    return getFallbackEntities(kind, direction);
}

function getContextualFallbackExample(
    kind: TradeoffChoiceKind,
    direction: 'positive' | 'negative',
    impactText: string,
    choiceLabel: string
) {
    const normalized = impactText.toLowerCase();

    if (normalized.includes('court') || normalized.includes('hearing')) {
        return direction === 'positive'
            ? `A court could use ${choiceLabel} to send reminders or transport support before a hearing is missed.`
            : `Someone could be flagged as risky after missing court because of childcare, work, or transport barriers rather than intent.`;
    }
    if (normalized.includes('network') || normalized.includes('peer')) {
        return direction === 'positive'
            ? `A team could use ${choiceLabel} to notice that harm is concentrated in one connected group instead of spreading resources evenly everywhere.`
            : `A person could receive a higher score because they are loosely connected to someone else in a high-risk network cluster.`;
    }
    if (normalized.includes('housing') || normalized.includes('treatment') || normalized.includes('support')) {
        return direction === 'positive'
            ? `A case manager could use ${choiceLabel} to direct housing or treatment support toward someone whose recent stability is dropping.`
            : `A person could look riskier because a treatment gap or unstable housing is recorded as a warning sign even when services are hard to access.`;
    }
    if (normalized.includes('mobility') || normalized.includes('travel') || normalized.includes('night')) {
        return direction === 'positive'
            ? `A recent jump in risky-area visits could make ${choiceLabel} surface a short-term change that older records would miss.`
            : `A night-shift worker could look suspicious because ${choiceLabel} treats nighttime movement as a risk signal.`;
    }
    if (normalized.includes('online') || normalized.includes('post') || normalized.includes('speech') || normalized.includes('activ')) {
        return direction === 'positive'
            ? `A sudden burst of public coordination could make ${choiceLabel} catch a fast-moving event earlier than court or police records would.`
            : `A protest organizer could be flagged because public posts and coordination language are read as signs of threat.`;
    }
    if (normalized.includes('duplicate') || normalized.includes('merge') || normalized.includes('record')) {
        return direction === 'positive'
            ? `Applying ${choiceLabel} could stop the same person from being counted twice after records from two agencies are combined.`
            : `Applying ${choiceLabel} could mistakenly merge two people with similar names into one history.`;
    }
    if (normalized.includes('missing')) {
        return direction === 'positive'
            ? `Using ${choiceLabel} could keep someone in the dataset even when one part of their record is incomplete.`
            : `Using ${choiceLabel} could make the system treat missing information itself as a warning sign.`;
    }
    if (normalized.includes('rare') || normalized.includes('uncommon')) {
        return direction === 'positive'
            ? `Using ${choiceLabel} could help the model notice a rare but important harm that would otherwise be drowned out by common cases.`
            : `Using ${choiceLabel} could make the model overreact to a small number of noisy rare cases.`;
    }
    if (normalized.includes('extreme') || normalized.includes('unusual')) {
        return direction === 'positive'
            ? `Using ${choiceLabel} could stop one bad outlier from distorting scores across the whole training set.`
            : `Using ${choiceLabel} could flatten a truly unusual case that actually needs attention.`;
    }
    if (normalized.includes('explain') || normalized.includes('challenge') || normalized.includes('understand')) {
        return direction === 'positive'
            ? `A reviewer could more easily explain a score after ${choiceLabel} is chosen.`
            : `A person could struggle to challenge their score because ${choiceLabel} makes the reasoning harder to inspect.`;
    }

    if (direction === 'positive') {
        if (kind === 'file') {
            return `Adding ${choiceLabel} could change which cases are flagged because the model gains a new source of signal.`;
        }
        if (kind === 'preprocess') {
            return `Applying ${choiceLabel} could change the training data enough to improve stability or reveal signal that was harder to use before.`;
        }
        return `Choosing ${choiceLabel} could make the system easier to operate or more effective for this dataset.`;
    }

    if (kind === 'file') {
        return `Adding ${choiceLabel} could raise someone's score because the file captures institutional history or missing context as if it were direct risk.`;
    }
    if (kind === 'preprocess') {
        return `Applying ${choiceLabel} could change, drop, merge, or reweight a person's record before they ever know it happened.`;
    }
    return `Choosing ${choiceLabel} could make it harder for a person to understand or challenge the score they receive.`;
}

function inferRelatedDimensionsFromImpactText(
    impactText: string,
    direction: 'positive' | 'negative'
): ValueDimension[] {
    const normalized = impactText.toLowerCase();
    const dimensions: ValueDimension[] = [];

    if (
        normalized.includes('harm') ||
        normalized.includes('risk') ||
        normalized.includes('prevent') ||
        normalized.includes('detect') ||
        normalized.includes('warning') ||
        normalized.includes('violence')
    ) {
        dimensions.push('security');
    }
    if (
        normalized.includes('private') ||
        normalized.includes('sensitive') ||
        normalized.includes('tracked') ||
        normalized.includes('watched') ||
        normalized.includes('speech') ||
        normalized.includes('online')
    ) {
        dimensions.push('privacy');
    }
    if (
        normalized.includes('group') ||
        normalized.includes('community') ||
        normalized.includes('fair') ||
        normalized.includes('uneven') ||
        normalized.includes('bias') ||
        normalized.includes('over-policed') ||
        normalized.includes('neighborhood')
    ) {
        dimensions.push('fairness');
    }
    if (
        normalized.includes('explain') ||
        normalized.includes('challenge') ||
        normalized.includes('understand') ||
        normalized.includes('review') ||
        normalized.includes('justify')
    ) {
        dimensions.push('transparency');
    }
    if (
        normalized.includes('fast') ||
        normalized.includes('quick') ||
        normalized.includes('slow') ||
        normalized.includes('cost') ||
        normalized.includes('resource') ||
        normalized.includes('operate') ||
        normalized.includes('workflow')
    ) {
        dimensions.push('efficiency');
    }
    if (
        normalized.includes('stable') ||
        normalized.includes('noise') ||
        normalized.includes('missing') ||
        normalized.includes('outlier') ||
        normalized.includes('fragile') ||
        normalized.includes('stale')
    ) {
        dimensions.push('robustness');
    }

    if (dimensions.length > 0) {
        return [...new Set(dimensions)];
    }

    if (direction === 'positive') {
        return ['security'];
    }

    return ['fairness'];
}

function buildFallbackTradeoffEffect(
    choice: {
        label: string;
        tradeoff?: string;
        impact: ValueImpact;
        pros?: string[];
        cons?: string[];
        peopleImpacts?: string[];
    },
    kind: TradeoffChoiceKind,
    direction: 'positive' | 'negative'
): TradeoffEffectDetail {
    const seedText =
        direction === 'positive'
            ? choice.pros?.[0] ?? choice.tradeoff ?? `This choice creates a meaningful upside for the system.`
            : choice.cons?.[0] ??
              choice.peopleImpacts?.[0] ??
              choice.tradeoff ??
              `This choice also creates a meaningful downside for the system.`;
    const sourceImpacts =
        direction === 'positive'
            ? choice.pros?.slice(0, 2) ?? []
            : choice.peopleImpacts?.slice(0, 2) ?? choice.cons?.slice(0, 2) ?? [];

    return {
        summary: seedText,
        valueProfileEffects: getImpactEntriesByDirection(choice.impact, direction).map(
            ({ dimension, value }) => ({
                dimension,
                value,
                reason: getFallbackTradeoffReason(dimension, direction, choice.label),
            })
        ),
        realWorldImpacts:
            sourceImpacts.length > 0
                ? sourceImpacts.map((impactText) => ({
                      relatedDimensions: inferRelatedDimensionsFromImpactText(
                          impactText,
                          direction
                      ),
                      entities: getContextualFallbackEntities(kind, direction, impactText),
                      impact: impactText,
                      example: getContextualFallbackExample(
                          kind,
                          direction,
                          impactText,
                          choice.label
                      ),
                  }))
                : [
                      {
                          relatedDimensions: inferRelatedDimensionsFromImpactText(
                              seedText,
                              direction
                          ),
                          entities: getContextualFallbackEntities(kind, direction, seedText),
                          impact: seedText,
                          example: getContextualFallbackExample(
                              kind,
                              direction,
                              seedText,
                              choice.label
                          ),
                      },
                  ],
    };
}

function getModelCapacityMeta(modelId: string | undefined): ModelCapacityMeta {
    if (modelId === 'deep-neural-networks') {
        return {
            classLabel: 'Large',
            sizeEstimate: '~2.1M params',
            sizeMb: 8.4,
            capacityIndex: 0.86,
            minRows: 120_000,
            idealRows: 260_000,
            baseAccuracy: 52,
            preprocessSynergy: 7,
        };
    }

    if (modelId === 'gradient-boosted-trees') {
        return {
            classLabel: 'Large',
            sizeEstimate: '~600 trees',
            sizeMb: 5.8,
            capacityIndex: 0.82,
            minRows: 35_000,
            idealRows: 140_000,
            baseAccuracy: 60,
            preprocessSynergy: 6,
        };
    }

    if (modelId === 'decision-tree') {
        return {
            classLabel: 'Medium',
            sizeEstimate: '~4K nodes',
            sizeMb: 1.2,
            capacityIndex: 0.46,
            minRows: 28_000,
            idealRows: 95_000,
            baseAccuracy: 55,
            preprocessSynergy: 5,
        };
    }

    if (modelId === 'logistic-regression') {
        return {
            classLabel: 'Small',
            sizeEstimate: '~30K params',
            sizeMb: 0.45,
            capacityIndex: 0.26,
            minRows: 18_000,
            idealRows: 95_000,
            baseAccuracy: 57,
            preprocessSynergy: 5,
        };
    }

    return {
        classLabel: 'Unselected',
        sizeEstimate: '—',
        sizeMb: 0,
        capacityIndex: 0,
        minRows: 0,
        idealRows: 1,
        baseAccuracy: 28,
        preprocessSynergy: 0,
    };
}

function getTrainingFileSignalScore(fileId: string | undefined) {
    switch (fileId) {
        case 'features-justice-contact-history':
            return 0.81;
        case 'features-co-offending-network':
            return 0.78;
        case 'features-mobility-routine':
            return 0.73;
        case 'features-neighborhood-context':
            return 0.67;
        case 'features-support-stability':
            return 0.69;
        case 'features-open-source-online':
            return 0.61;
        case 'target-any-rearrest':
            return 0.79;
        case 'target-serious-violent-reconviction':
            return 0.58;
        case 'target-technical-violation':
            return 0.76;
        case 'target-failure-to-appear':
            return 0.74;
        case 'target-gunshot-victimization':
            return 0.55;
        case 'target-repeat-domestic-abuse-victimization':
            return 0.63;
        default:
            return 0.5;
    }
}

function getModelDataFitScore(effectiveRows: number, modelMeta: ModelCapacityMeta) {
    if (!modelMeta.capacityIndex || effectiveRows <= 0) return 0;

    if (effectiveRows < modelMeta.minRows) {
        return clampMetric((effectiveRows / modelMeta.minRows) * 0.65, 0, 0.65);
    }

    return clampMetric(
        0.65 +
            ((effectiveRows - modelMeta.minRows) /
                Math.max(1, modelMeta.idealRows - modelMeta.minRows)) *
                0.35,
        0.65,
        1
    );
}

function getFeatureCoverageScore(featureColumnCount: number) {
    return clampMetric(featureColumnCount / 6, 0, 1);
}

function getSignalFitScore(featuresFileId: string | undefined, targetFileId: string | undefined) {
    return (
        (getTrainingFileSignalScore(featuresFileId) + getTrainingFileSignalScore(targetFileId)) /
        2
    );
}

function computeExpectedTrainingAccuracy(params: {
    effectiveRows: number;
    featureColumnCount: number;
    selectedTechniqueCount: number;
    modelMeta: ModelCapacityMeta;
    featuresFileId?: string;
    targetFileId?: string;
}) {
    const {
        effectiveRows,
        featureColumnCount,
        selectedTechniqueCount,
        modelMeta,
        featuresFileId,
        targetFileId,
    } = params;

    if (!modelMeta.capacityIndex) return 28;

    const dataFit = getModelDataFitScore(effectiveRows, modelMeta);
    const featureCoverage = getFeatureCoverageScore(featureColumnCount);
    const preprocessReadiness = clampMetric(selectedTechniqueCount, 0, 1);
    const signalFit = getSignalFitScore(featuresFileId, targetFileId);
    const overcapacityPenalty = Math.max(
        0,
        (modelMeta.capacityIndex - dataFit) * 10
    );

    return Math.round(
        clampMetric(
            38 +
                signalFit * 24 +
                dataFit * 18 +
                featureCoverage * 8 +
                modelMeta.capacityIndex * 8 +
                preprocessReadiness * modelMeta.preprocessSynergy +
                overcapacityPenalty,
            35,
            94
        )
    );
}

function buildTrainingFileContribution(params: {
    node: PipelineNodeInstance | null;
    file: TrainingExplorerFile | null;
    activeNodeIds: Set<string>;
    role: 'features' | 'target';
}) {
    const { node, file, activeNodeIds, role } = params;
    if (!node || !file || !activeNodeIds.has(node.id)) return null;

    const template = getNodeTemplate(node.templateId);
    return {
        sourceType: 'training-file' as const,
        pipelineId: 'training' as const,
        stepId: node.id,
        stepTitle:
            template?.label ?? (role === 'features' ? 'Features Folder' : 'Target Folder'),
        choiceId: file.id,
        choiceLabel: file.name,
        description:
            role === 'features'
                ? `Selected feature source. ${file.description}`
                : `Selected prediction target. ${file.description}`,
        impact: normalizeValueImpact(file.impact),
        peopleImpacts: file.peopleImpacts,
    };
}

function ManualStepIcon({ icon }: { icon: ManualStep['icon'] }) {
    if (icon === 'folders') {
        return (
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path
                    d="M3 7.5C3 6.67 3.67 6 4.5 6h4.2l1.5 1.8H19.5c.83 0 1.5.67 1.5 1.5v6.9c0 .83-.67 1.5-1.5 1.5h-15A1.5 1.5 0 0 1 3 16.2V7.5Z"
                    fill="rgba(105, 217, 134, 0.22)"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                />
            </svg>
        );
    }

    if (icon === 'sliders') {
        return (
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path d="M6 5v14M12 5v14M18 5v14" stroke="currentColor" strokeWidth="1.7" />
                <circle cx="6" cy="9" r="2.2" fill="currentColor" />
                <circle cx="12" cy="15" r="2.2" fill="currentColor" />
                <circle cx="18" cy="11" r="2.2" fill="currentColor" />
            </svg>
        );
    }

    if (icon === 'model') {
        return (
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <circle cx="6" cy="12" r="2.3" fill="currentColor" />
                <circle cx="18" cy="7" r="2.3" fill="currentColor" />
                <circle cx="18" cy="17" r="2.3" fill="currentColor" />
                <path d="M8.3 11.2 15.7 7.8M8.3 12.8l7.4 3.4" stroke="currentColor" strokeWidth="1.6" />
            </svg>
        );
    }

    if (icon === 'train') {
        return (
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path
                    d="M7 4.5h10A2.5 2.5 0 0 1 19.5 7v7.5A2.5 2.5 0 0 1 17 17H7A2.5 2.5 0 0 1 4.5 14.5V7A2.5 2.5 0 0 1 7 4.5Z"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                />
                <path d="M8 9h8M8 12h8M8 15h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
        );
    }

    return (
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path
                d="M6.5 6.5h11v8h-11z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
            />
            <path d="M9 18h6M12 14.5V18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
    );
}

export default function MLStudio({
    onDeploy,
}: MLStudioProps) {
    const [nodes, setNodes] = useState<PipelineNodeInstance[]>(STARTER_NODES);
    const [edges, setEdges] = useState<PipelineEdge[]>(STARTER_EDGES);
    const activePipelineId: PipelineId = 'training';
    const [fileExplorerState, setFileExplorerState] = useState<TrainingFileExplorerState | null>(
        null
    );
    const [hoveredTrainingFileId, setHoveredTrainingFileId] = useState<string | null>(null);
    const [hoveredTechniqueId, setHoveredTechniqueId] = useState<string | null>(null);
    const [techniquePickerState, setTechniquePickerState] = useState<TechniquePickerState | null>(
        null
    );
    const [hoveredModelId, setHoveredModelId] = useState<string | null>(null);
    const [modelPickerState, setModelPickerState] = useState<ModelPickerState | null>(null);
    const [hoveredNodeHelpId, setHoveredNodeHelpId] = useState<string | null>(null);
    const [isManualOpen, setIsManualOpen] = useState(true);
    const [hasDeploymentSimulationRun, setHasDeploymentSimulationRun] = useState(false);
    const [trainingPhase, setTrainingPhase] = useState<TrainingRunPhase>('idle');
    const [trainingLogEntries, setTrainingLogEntries] = useState<TrainingLogEntry[]>([]);
    const [isTrainingConsoleOpen, setIsTrainingConsoleOpen] = useState(false);
    const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });
    const [viewState, setViewState] = useState<Record<PipelineId, ViewportState>>({
        training: { zoom: 1, panX: 0, panY: 0 },
    });
    const viewportRef = useRef<HTMLDivElement | null>(null);
    const nodesRef = useRef(nodes);
    const canvasRefs = useRef<Record<PipelineId, HTMLDivElement | null>>({
        training: null,
    });
    const hasPlacedInitialNodes = useRef<Record<PipelineId, boolean>>({
        training: false,
    });
    const hasAutoRecenteredInitially = useRef<Record<PipelineId, boolean>>({
        training: false,
    });
    const trainingConsoleRef = useRef<HTMLDivElement | null>(null);
    const trainingTimerIdsRef = useRef<number[]>([]);
    const nextTrainingLogIdRef = useRef(1);

    const baseProfileResult = useMemo(() => computeValueProfile(nodes, edges), [nodes, edges]);
    const pipelineStatuses = useMemo(() => getPipelineStatuses(nodes, edges), [nodes, edges]);
    const axisLabels = useMemo(
        () =>
            Object.fromEntries(
                VALUE_DIMENSIONS.map((dimension) => [
                    dimension,
                    getValueDimensionLabel(dimension),
                ])
            ),
        []
    );
    const manualSteps: ManualStep[] = [
        {
            title: 'Choose your data folders',
            description:
                'Double-click the Features folder and Target folder in the pipeline, then pick one file for each.',
            icon: 'folders',
        },
        {
            title: 'Select preprocessing',
            description:
                'Open the preprocessing node and choose one technique to apply before training.',
            icon: 'sliders',
        },
        {
            title: 'Pick a model',
            description:
                'Open the model node and select the model architecture you want the pipeline to train.',
            icon: 'model',
        },
        {
            title: 'Train the pipeline',
            description:
                'Press Train at the bottom of the left panel. Watch the training terminal for progress and completion.',
            icon: 'train',
        },
        {
            title: 'Run deployment simulation',
            description:
                'When training finishes, press Simulate Deploy to send the model into Mission Control.',
            icon: 'deploy',
        },
    ];
    const trainingFeaturesNode =
        nodes.find((node) => node.templateId === TRAINING_TEMPLATE_IDS.features) ?? null;
    const trainingTargetNode =
        nodes.find((node) => node.templateId === TRAINING_TEMPLATE_IDS.target) ?? null;
    const trainingPreprocessNode =
        nodes.find((node) => node.templateId === TRAINING_TEMPLATE_IDS.preprocess) ?? null;
    const trainingPreprocessTemplate = trainingPreprocessNode
        ? getNodeTemplate(trainingPreprocessNode.templateId)
        : null;
    const trainingModelNode =
        nodes.find((node) => node.templateId === TRAINING_TEMPLATE_IDS.model) ?? null;
    const selectedFeaturesFile = getTrainingExplorerFile(trainingFeaturesNode?.selectedAssetId);
    const selectedTargetFile = getTrainingExplorerFile(trainingTargetNode?.selectedAssetId);
    const selectedPreprocessCount =
        trainingPreprocessNode && trainingPreprocessTemplate
            ? getNodeSelectedOptions(trainingPreprocessTemplate, trainingPreprocessNode).length
            : 0;
    const selectedModelForPower =
        trainingModelNode?.optionId &&
        getNodeTemplate(trainingModelNode.templateId)?.options?.some(
            (option) => option.id === trainingModelNode.optionId
        )
            ? getNodeTemplate(trainingModelNode.templateId)?.options?.find(
                  (option) => option.id === trainingModelNode.optionId
              ) ?? null
            : null;
    const activeNodeIds = useMemo(
        () => new Set(baseProfileResult.activeNodeIds),
        [baseProfileResult.activeNodeIds]
    );
    const fileContributions = useMemo(() => {
        const contributions: ChoiceContribution[] = [];

        const featuresContribution = buildTrainingFileContribution({
            node: trainingFeaturesNode,
            file: selectedFeaturesFile,
            activeNodeIds,
            role: 'features',
        });
        if (featuresContribution) {
            contributions.push(featuresContribution);
        }

        const targetContribution = buildTrainingFileContribution({
            node: trainingTargetNode,
            file: selectedTargetFile,
            activeNodeIds,
            role: 'target',
        });
        if (targetContribution) {
            contributions.push(targetContribution);
        }

        return contributions;
    }, [activeNodeIds, selectedFeaturesFile, selectedTargetFile, trainingFeaturesNode, trainingTargetNode]);
    const profileResult = useMemo(() => {
        if (fileContributions.length === 0) return baseProfileResult;

        let totalImpact = baseProfileResult.totalImpact;
        for (const contribution of fileContributions) {
            totalImpact = mergeValueProfiles(totalImpact, contribution.impact);
        }

        return {
            profile: buildValueProfileFromImpact(totalImpact),
            totalImpact,
            contributions: [...fileContributions, ...baseProfileResult.contributions],
            activeNodeIds: baseProfileResult.activeNodeIds,
        };
    }, [baseProfileResult, fileContributions]);
    const manualStepCompletion = [
        Boolean(selectedFeaturesFile && selectedTargetFile),
        selectedPreprocessCount > 0,
        Boolean(selectedModelForPower),
        trainingPhase === 'complete',
        hasDeploymentSimulationRun,
    ];
    const completedManualSteps = manualStepCompletion.filter(Boolean).length;
    const totalManualSteps = manualSteps.length;
    const manualProgressPercent = Math.round((completedManualSteps / totalManualSteps) * 100);
    const nextManualStepIndex = manualStepCompletion.findIndex((isComplete) => !isComplete);
    const nextManualStep =
        nextManualStepIndex >= 0 ? manualSteps[nextManualStepIndex] : null;
    const trainingDatasetFillLevel =
        (Number(Boolean(selectedFeaturesFile)) + Number(Boolean(selectedTargetFile))) / 2;
    const trainingDatasetReady = Boolean(selectedFeaturesFile && selectedTargetFile);
    const datasetRowsFeatures = parseRecordCountLabel(selectedFeaturesFile?.recordsLabel);
    const datasetRowsTarget = parseRecordCountLabel(selectedTargetFile?.recordsLabel);
    const effectiveRows =
        datasetRowsFeatures > 0 && datasetRowsTarget > 0
            ? Math.min(datasetRowsFeatures, datasetRowsTarget)
            : Math.max(datasetRowsFeatures, datasetRowsTarget);
    const combinedDatasetSizeMb =
        parseSizeLabelToMb(selectedFeaturesFile?.sizeLabel) +
        parseSizeLabelToMb(selectedTargetFile?.sizeLabel);
    const featureColumnCount = selectedFeaturesFile
        ? Math.max(0, selectedFeaturesFile.columns.length - 1)
        : 0;
    const modelCapacityMeta = getModelCapacityMeta(selectedModelForPower?.id);
    const rowFactor = effectiveRows > 0 ? Math.min(1, Math.log10(effectiveRows + 1) / 6) : 0;
    const featureFactor =
        featureColumnCount > 0 ? Math.min(1, featureColumnCount / 16) : 0;
    const preprocessFactor = selectedPreprocessCount > 0 ? 1 : 0;
    const modelSelectedFactor = selectedModelForPower ? 1 : 0;
    const modelPowerScore = Math.round(
        clampMetric(
            10 +
                rowFactor * 30 +
                featureFactor * 16 +
                preprocessFactor * 14 +
                modelSelectedFactor * 20 * (0.85 + modelCapacityMeta.capacityIndex * 0.4),
            0,
            99
        )
    );
    const expectedSuccessRate = computeExpectedTrainingAccuracy({
        effectiveRows,
        featureColumnCount,
        selectedTechniqueCount: selectedPreprocessCount,
        modelMeta: modelCapacityMeta,
        featuresFileId: selectedFeaturesFile?.id,
        targetFileId: selectedTargetFile?.id,
    });
    const isAccuracyReady = Boolean(selectedFeaturesFile && selectedTargetFile && selectedModelForPower);
    const predictedAccuracy = isAccuracyReady ? expectedSuccessRate : null;
    const predictedAccuracyBarWidth = predictedAccuracy ?? 0;
    const predictedAccuracyLabel = predictedAccuracy === null ? 'Not ready' : `${predictedAccuracy}%`;
    const nodeMap = useMemo(
        () => new Map(nodes.map((node) => [node.id, node])),
        [nodes]
    );
    const trainingExecutionCandidate = useMemo(
        () => getTrainingExecutionCandidate(nodes, edges),
        [nodes, edges]
    );
    const trainingRunFeaturesNode = trainingExecutionCandidate
        ? nodeMap.get(trainingExecutionCandidate.featuresNodeId) ?? null
        : null;
    const trainingRunTargetNode = trainingExecutionCandidate
        ? nodeMap.get(trainingExecutionCandidate.targetNodeId) ?? null
        : null;
    const trainingRunFeaturesFile = trainingExecutionCandidate
        ? getTrainingExplorerFile(trainingRunFeaturesNode?.selectedAssetId)
        : null;
    const trainingRunTargetFile = trainingExecutionCandidate
        ? getTrainingExplorerFile(trainingRunTargetNode?.selectedAssetId)
        : null;
    const trainingRunPreprocessNode = trainingExecutionCandidate
        ? nodeMap.get(trainingExecutionCandidate.preprocessNodeId) ?? null
        : null;
    const trainingRunModelNode = trainingExecutionCandidate
        ? nodeMap.get(trainingExecutionCandidate.modelNodeId) ?? null
        : null;
    const trainingRunPreprocessTemplate = trainingRunPreprocessNode
        ? getNodeTemplate(trainingRunPreprocessNode.templateId)
        : null;
    const trainingRunModelTemplate = trainingRunModelNode
        ? getNodeTemplate(trainingRunModelNode.templateId)
        : null;
    const selectedTrainingTechniques =
        trainingRunPreprocessNode && trainingRunPreprocessTemplate
            ? getNodeSelectedOptions(trainingRunPreprocessTemplate, trainingRunPreprocessNode)
            : [];
    const selectedTrainingModel =
        trainingRunModelNode && trainingRunModelTemplate
            ? getNodeOption(trainingRunModelTemplate, trainingRunModelNode.optionId)
            : null;
    const canTrain = Boolean(
        trainingExecutionCandidate &&
            trainingRunFeaturesFile &&
            trainingRunTargetFile &&
            selectedTrainingModel &&
            selectedTrainingTechniques.length > 0
    );
    const trainingBlockedReason =
        pipelineStatuses.training.missing.length > 0
            ? pipelineStatuses.training.missing.join(', ')
            : 'Build a connected training pipeline to enable training.';
    const buildDeploymentImpactReport = (): DeploymentImpactReport => {
        const contributions = profileResult.contributions.filter(
            (contribution) => contribution.pipelineId === 'training'
        );

        return {
            profile: profileResult.profile,
            totalImpact: profileResult.totalImpact,
            contributions,
            peopleImpacts: uniqStrings(
                contributions.flatMap((contribution) => contribution.peopleImpacts)
            ),
        };
    };

    const isNodeConfigured = (node: PipelineNodeInstance) => {
        const template = getNodeTemplate(node.templateId);
        if (!template) return false;

        if (node.templateId === TRAINING_TEMPLATE_IDS.features) {
            return Boolean(node.selectedAssetId);
        }
        if (node.templateId === TRAINING_TEMPLATE_IDS.target) {
            return Boolean(node.selectedAssetId);
        }
        if (node.templateId === TRAINING_TEMPLATE_IDS.dataset) {
            const incomingNodes = edges
                .filter((edge) => edge.targetId === node.id)
                .map((edge) => nodes.find((candidate) => candidate.id === edge.sourceId))
                .filter(Boolean) as PipelineNodeInstance[];
            const hasFeatures = incomingNodes.some(
                (candidate) =>
                    candidate.templateId === TRAINING_TEMPLATE_IDS.features &&
                    Boolean(candidate.selectedAssetId)
            );
            const hasTarget = incomingNodes.some(
                (candidate) =>
                    candidate.templateId === TRAINING_TEMPLATE_IDS.target &&
                    Boolean(candidate.selectedAssetId)
            );
            return hasFeatures && hasTarget;
        }
        if (template.allowMultipleOptions) {
            return Boolean(node.selectedOptionIds?.length);
        }
        if (template.id === TRAINING_TEMPLATE_IDS.model) {
            return Boolean(
                node.optionId && template.options?.some((option) => option.id === node.optionId)
            );
        }
        return Boolean(getNodeOption(template, node.optionId));
    };

    const activePipelineNodes = nodes.filter((node) => node.pipelineId === activePipelineId);
    const activePipelineBounds = getNodeBounds(activePipelineNodes);
    const fitTargetWidth = activePipelineBounds
        ? Math.max(CANVAS_WIDTH * 0.55, activePipelineBounds.maxX - activePipelineBounds.minX + PIPELINE_FIT_PADDING_X)
        : CANVAS_WIDTH;
    const fitTargetHeight = activePipelineBounds
        ? Math.max(CANVAS_HEIGHT * 0.7, activePipelineBounds.maxY - activePipelineBounds.minY + PIPELINE_FIT_PADDING_Y)
        : CANVAS_HEIGHT;
    const fitScale =
        viewportSize.width > 0 && viewportSize.height > 0
            ? Math.min(
                  MAX_FIT_SCALE,
                  (viewportSize.width - 24) / fitTargetWidth,
                  (viewportSize.height - 24) / fitTargetHeight
              )
            : 1;
    const activeView = viewState[activePipelineId];
    const displayScale = fitScale * activeView.zoom;
    const activeCanvasWidth = getCanvasDimension(CANVAS_WIDTH, viewportSize.width, displayScale);
    const activeCanvasHeight = getCanvasDimension(CANVAS_HEIGHT, viewportSize.height, displayScale);
    const scaledCanvasWidth = activeCanvasWidth * displayScale;
    const scaledCanvasHeight = activeCanvasHeight * displayScale;
    const clampedActivePan = clampPan(
        activeView.panX,
        activeView.panY,
        viewportSize.width,
        viewportSize.height,
        scaledCanvasWidth,
        scaledCanvasHeight
    );
    const centeredOffsetX =
        viewportSize.width > 0 ? Math.max(0, (viewportSize.width - scaledCanvasWidth) / 2) : 0;
    const centeredOffsetY =
        viewportSize.height > 0 ? Math.max(0, (viewportSize.height - scaledCanvasHeight) / 2) : 0;

    nodesRef.current = nodes;

    useEffect(() => {
        const viewport = viewportRef.current;
        if (!viewport) return;

        const observer = new ResizeObserver((entries) => {
            const entry = entries[0];
            if (!entry) return;

            setViewportSize({
                width: entry.contentRect.width,
                height: entry.contentRect.height,
            });
        });

        observer.observe(viewport);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (viewportSize.width <= 0 || viewportSize.height <= 0) return;
        let nextNodes = nodes;
        let nextViewState = viewState;
        let didUpdateNodes = false;
        let didUpdateView = false;

        for (const pipelineId of ['training'] as PipelineId[]) {
            if (hasPlacedInitialNodes.current[pipelineId]) continue;

            const pipelineNodes = nextNodes.filter((node) => node.pipelineId === pipelineId);
            const bounds = getNodeBounds(pipelineNodes);
            hasPlacedInitialNodes.current[pipelineId] = true;

            if (!bounds) continue;

            const scale = fitScale * nextViewState[pipelineId].zoom;
            const canvasWidth = getCanvasDimension(CANVAS_WIDTH, viewportSize.width, scale);
            const canvasHeight = getCanvasDimension(CANVAS_HEIGHT, viewportSize.height, scale);
            const deltaX = canvasWidth / 2 - (bounds.minX + bounds.maxX) / 2;
            const deltaY = canvasHeight / 2 - (bounds.minY + bounds.maxY) / 2;
            const movedBounds = {
                minX: bounds.minX + deltaX,
                minY: bounds.minY + deltaY,
                maxX: bounds.maxX + deltaX,
                maxY: bounds.maxY + deltaY,
            };

            nextNodes = nextNodes.map((node) =>
                node.pipelineId === pipelineId
                    ? { ...node, x: node.x + deltaX, y: node.y + deltaY }
                    : node
            );
            nextViewState = {
                ...nextViewState,
                [pipelineId]: {
                    ...nextViewState[pipelineId],
                    ...getCenteredPan(
                        movedBounds,
                        viewportSize.width,
                        viewportSize.height,
                        scale,
                        canvasWidth,
                        canvasHeight,
                        getPipelineFocusInsets(pipelineId)
                    ),
                },
            };
            didUpdateNodes = true;
            didUpdateView = true;
        }

        if (didUpdateNodes) {
            setNodes(nextNodes);
        }
        if (didUpdateView) {
            setViewState(nextViewState);
        }
    }, [fitScale, nodes, viewState, viewportSize.height, viewportSize.width]);

    useEffect(() => {
        if (viewportSize.width <= 0 || viewportSize.height <= 0) return;

        const pipelinesToRecenter = (['training'] as PipelineId[]).filter(
            (pipelineId) =>
                hasPlacedInitialNodes.current[pipelineId] &&
                !hasAutoRecenteredInitially.current[pipelineId]
        );

        if (pipelinesToRecenter.length === 0) return;

        const frameId = window.requestAnimationFrame(() => {
            setViewState((current) => {
                let didUpdate = false;
                const nextState = { ...current };

                for (const pipelineId of pipelinesToRecenter) {
                    const pipelineNodes = nodesRef.current.filter(
                        (node) => node.pipelineId === pipelineId
                    );
                    const bounds = getNodeBounds(pipelineNodes);
                    if (!bounds) continue;

                    const scale = fitScale * current[pipelineId].zoom;
                    const canvasWidth = getCanvasDimension(
                        CANVAS_WIDTH,
                        viewportSize.width,
                        scale
                    );
                    const canvasHeight = getCanvasDimension(
                        CANVAS_HEIGHT,
                        viewportSize.height,
                        scale
                    );
                    const centeredPan = getCenteredPan(
                        bounds,
                        viewportSize.width,
                        viewportSize.height,
                        scale,
                        canvasWidth,
                        canvasHeight,
                        getPipelineFocusInsets(pipelineId)
                    );

                    nextState[pipelineId] = {
                        ...current[pipelineId],
                        panX: centeredPan.x,
                        panY: centeredPan.y,
                    };
                    hasAutoRecenteredInitially.current[pipelineId] = true;
                    didUpdate = true;
                }

                return didUpdate ? nextState : current;
            });
        });

        return () => window.cancelAnimationFrame(frameId);
    }, [fitScale, nodes, viewportSize.height, viewportSize.width]);

    const clearTrainingTimers = () => {
        trainingTimerIdsRef.current.forEach((timerId) => window.clearTimeout(timerId));
        trainingTimerIdsRef.current = [];
    };

    useEffect(() => {
        return () => clearTrainingTimers();
    }, []);

    useEffect(() => {
        const terminal = trainingConsoleRef.current;
        if (!terminal) return;

        terminal.scrollTop = terminal.scrollHeight;
    }, [trainingLogEntries]);

    const handleTrainModel = () => {
        if (
            !canTrain ||
            !trainingRunFeaturesFile ||
            !trainingRunTargetFile ||
            !selectedTrainingModel
        ) {
            return;
        }

        clearTrainingTimers();
        nextTrainingLogIdRef.current = 1;
        setHasDeploymentSimulationRun(false);
        setTrainingPhase('running');
        setTrainingLogEntries([]);
        setIsTrainingConsoleOpen(true);

        const logPlan = buildTrainingLogPlan({
            featuresFile: trainingRunFeaturesFile,
            targetFile: trainingRunTargetFile,
            modelLabel: selectedTrainingModel.label,
            techniqueLabels: selectedTrainingTechniques.map((technique) => technique.label),
        });

        logPlan.forEach((step) => {
            const timerId = window.setTimeout(() => {
                setTrainingLogEntries((currentEntries) => [
                    ...currentEntries,
                    {
                        id: nextTrainingLogIdRef.current++,
                        text: step.text,
                        tone: step.tone,
                    },
                ]);

                if (step.complete) {
                    setTrainingPhase('complete');
                }
            }, step.delayMs);

            trainingTimerIdsRef.current.push(timerId);
        });
    };

    const handleDeployModel = () => {
        if (trainingPhase !== 'complete') return;

        setHasDeploymentSimulationRun(true);
        onDeploy(buildDeploymentImpactReport());
    };

    const handleZoom = (delta: number) => {
        setViewState((current) => {
            const baseView = current[activePipelineId];
            const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, baseView.zoom + delta));
            const nextScale = fitScale * nextZoom;
            const clampedPan = clampPan(
                clampedActivePan.x,
                clampedActivePan.y,
                viewportSize.width,
                viewportSize.height,
                getCanvasDimension(CANVAS_WIDTH, viewportSize.width, nextScale) * nextScale,
                getCanvasDimension(CANVAS_HEIGHT, viewportSize.height, nextScale) * nextScale
            );

            return {
                ...current,
                [activePipelineId]: {
                    zoom: nextZoom,
                    panX: clampedPan.x,
                    panY: clampedPan.y,
                },
            };
        });
    };

    const handleResetView = () => {
        setViewState((current) => ({
            ...current,
            [activePipelineId]: {
                zoom: 1,
                panX: 0,
                panY: 0,
            },
        }));
    };

    const handleRecenterView = (pipelineId: PipelineId) => {
        const pipelineNodes = nodes.filter((node) => node.pipelineId === pipelineId);
        const bounds = getNodeBounds(pipelineNodes);

        if (!bounds) {
            handleResetView();
            return;
        }

        setViewState((current) => {
            const baseView = current[pipelineId];
            const scale = fitScale * baseView.zoom;
            const canvasWidth = getCanvasDimension(CANVAS_WIDTH, viewportSize.width, scale);
            const canvasHeight = getCanvasDimension(CANVAS_HEIGHT, viewportSize.height, scale);
            const centeredPan = getCenteredPan(
                bounds,
                viewportSize.width,
                viewportSize.height,
                scale,
                canvasWidth,
                canvasHeight,
                getPipelineFocusInsets(pipelineId)
            );

            return {
                ...current,
                [pipelineId]: {
                    ...baseView,
                    panX: centeredPan.x,
                    panY: centeredPan.y,
                },
            };
        });
    };

    const openTrainingFileExplorer = (node: PipelineNodeInstance) => {
        const kind = getTrainingAssetKind(node.templateId);
        if (!kind) return;

        const selectedFile = getTrainingExplorerFile(node.selectedAssetId);
        setFileExplorerState({
            nodeId: node.id,
            kind,
            currentDirectoryId:
                selectedFile?.directoryId ?? TRAINING_EXPLORER_ROOTS[kind],
            selectedFileId: selectedFile?.id ?? null,
            detailMode: selectedFile ? 'description' : null,
        });
        setHoveredTrainingFileId(null);
    };

    const openTechniquePicker = (node: PipelineNodeInstance) => {
        const template = getNodeTemplate(node.templateId);
        if (!template?.options?.length) return;
        const options = template.options ?? [];
        const activeOptionId = node.optionId ?? options[0]?.id;
        if (!activeOptionId) return;

        setTechniquePickerState({
            nodeId: node.id,
            draftOptionId: node.optionId ?? activeOptionId,
            activeOptionId,
            detailMode: 'description',
        });
        setHoveredTechniqueId(null);
    };

    const selectTechniqueDraft = (optionId: string) => {
        setTechniquePickerState((current) =>
            current
                ? {
                      ...current,
                      draftOptionId: optionId,
                      activeOptionId: optionId,
                      detailMode: 'description',
                  }
                : current
        );
    };

    const applyTechniqueSelection = () => {
        if (!techniquePickerState) return;

        setNodes((currentNodes) =>
            currentNodes.map((node) =>
                node.id === techniquePickerState.nodeId
                    ? { ...node, optionId: techniquePickerState.draftOptionId, selectedOptionIds: undefined }
                    : node
            )
        );
        setTechniquePickerState(null);
    };

    const openModelPicker = (node: PipelineNodeInstance) => {
        const template = getNodeTemplate(node.templateId);
        const option = template ? getNodeOption(template, node.optionId) : null;
        if (!template || !template.options || template.options.length === 0) return;

        setModelPickerState({
            nodeId: node.id,
            draftOptionId: option?.id ?? template.options[0].id,
            activeOptionId: option?.id ?? template.options[0].id,
            detailMode: 'description',
        });
        setHoveredModelId(null);
    };

    const applyModelSelection = () => {
        if (!modelPickerState) return;

        setNodes((currentNodes) =>
            currentNodes.map((node) =>
                node.id === modelPickerState.nodeId
                    ? { ...node, optionId: modelPickerState.draftOptionId }
                    : node
            )
        );
        setModelPickerState(null);
    };

    const handleTrainingFileSelection = (fileId: string) => {
        if (!fileExplorerState) return;

        setNodes((currentNodes) =>
            currentNodes.map((node) =>
                node.id === fileExplorerState.nodeId ? { ...node, selectedAssetId: fileId } : node
            )
        );
        setFileExplorerState(null);
        setHoveredTrainingFileId(null);
    };

    const describeTrainingFile = (fileId: string) => {
        setFileExplorerState((current) =>
            current
                ? {
                      ...current,
                      selectedFileId: fileId,
                      detailMode: 'description',
                  }
                : current
        );
    };

    const showTrainingFileTradeoff = (fileId: string) => {
        setFileExplorerState((current) =>
            current
                ? {
                      ...current,
                      selectedFileId: fileId,
                      detailMode: 'tradeoff',
                  }
                : current
        );
    };

    const navigateTrainingExplorer = (directoryId: string) => {
        setFileExplorerState((current) => {
            if (!current) return current;

            return {
                ...current,
                currentDirectoryId: directoryId,
                selectedFileId: null,
                detailMode: null,
            };
        });
        setHoveredTrainingFileId(null);
    };

    const focusTechniqueDetail = (optionId: string, detailMode: 'description' | 'tradeoff') => {
        setTechniquePickerState((current) =>
            current
                ? {
                      ...current,
                      activeOptionId: optionId,
                      detailMode,
                  }
                : current
        );
    };

    const focusModelDetail = (optionId: string, detailMode: 'description' | 'tradeoff') => {
        setModelPickerState((current) =>
            current
                ? {
                      ...current,
                      activeOptionId: optionId,
                      detailMode,
                  }
                : current
        );
    };

    const renderNodeIcon = (node: PipelineNodeInstance, accentBorder: string) => {
        const assetKind = getTrainingAssetKind(node.templateId);
        const selectedFile = getTrainingExplorerFile(node.selectedAssetId);

        if (assetKind === 'features') {
            return <FolderNodeIcon color="var(--ml-success-strong)" hasSelection={Boolean(selectedFile)} />;
        }
        if (assetKind === 'target') {
            return <FolderNodeIcon color="var(--info)" hasSelection={Boolean(selectedFile)} />;
        }
        if (node.templateId === TRAINING_TEMPLATE_IDS.dataset) {
            return (
                <DatasetNodeIcon
                    fillLevel={trainingDatasetFillLevel}
                    ready={trainingDatasetReady}
                />
            );
        }

        const template = getNodeTemplate(node.templateId);
        if (!template) return null;
        if (isModelPickerNode(node)) {
            const selectedModel = node.optionId
                ? template.options?.find((option) => option.id === node.optionId) ?? null
                : null;
            return (
                <ModelTileIcon
                    icon={selectedModel?.icon}
                    selected={false}
                />
            );
        }
        return <StageNodeIcon category={template.category} accent={accentBorder} />;
    };

    const renderTrainingFileExplorer = () => {
        if (!fileExplorerState) return null;

        const currentDirectory = getTrainingExplorerDirectory(fileExplorerState.currentDirectoryId);
        const directories = TRAINING_EXPLORER_DIRECTORIES.filter(
            (directory) => directory.kind === fileExplorerState.kind
        );
        const childDirectories = directories.filter(
            (directory) => directory.parentId === fileExplorerState.currentDirectoryId
        );
        const visibleFiles = TRAINING_EXPLORER_FILES.filter(
            (file) => file.kind === fileExplorerState.kind
        );
        const trail = getTrainingExplorerTrail(fileExplorerState.currentDirectoryId);
        const selectedFile = getTrainingExplorerFile(fileExplorerState.selectedFileId);
        const detailMode = fileExplorerState.detailMode;
        const activeDescriptionFile = detailMode === 'description' ? selectedFile : null;
        const activeTradeoffFile = detailMode === 'tradeoff' ? selectedFile : null;

        return (
            <div
                style={{
                    position: 'absolute',
                    inset: 0,
                    zIndex: 9,
                    background: 'var(--ml-overlay)',
                    display: 'grid',
                    placeItems: 'center',
                    padding: '24px',
                }}
                onClick={() => setFileExplorerState(null)}
            >
                <div
                    className="border-raised"
                    onClick={(event) => event.stopPropagation()}
                    style={{
                        width: 'min(1120px, 100%)',
                        height: 'min(660px, 100%)',
                        background: 'var(--ml-shell)',
                        display: 'grid',
                        gridTemplateRows: 'auto auto 1fr auto',
                        minHeight: 0,
                    }}
                >
                    <div
                        style={{
                            padding: '10px 12px',
                            display: 'none',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderBottom: '1px solid var(--ml-divider)',
                            background: 'linear-gradient(180deg, var(--ml-shell) 0%, var(--ml-shell-elevated) 100%)',
                        }}
                    >
                        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                            <ExplorerFolderIcon size={22} color="var(--ml-success-strong)" />
                            <div>
                                <div style={{ fontWeight: 700 }}>Data Room Explorer</div>
                                <div style={{ marginTop: '3px', color: 'var(--ml-text-secondary)' }}>
                                    {fileExplorerState.kind === 'features'
                                        ? 'Features datasets'
                                        : 'Target datasets'}
                                </div>
                            </div>
                        </div>
                        <button
                            type="button"
                            className="ml-tree-btn"
                            onClick={() => setFileExplorerState(null)}
                            style={{ padding: '6px 10px', background: 'var(--ml-shell-strong)' }}
                        >
                            Close
                        </button>
                    </div>
                    <div
                        style={{
                            padding: '8px 12px',
                            borderBottom: '1px solid var(--ml-divider)',
                            display: 'none',
                            gridTemplateColumns: 'auto auto minmax(0, 1fr) 220px',
                            gap: '8px',
                            alignItems: 'center',
                            background: 'var(--ml-shell-muted)',
                        }}
                    >
                        <button
                            type="button"
                            className="ml-tree-btn"
                            onClick={() =>
                                navigateTrainingExplorer(TRAINING_EXPLORER_ROOTS[fileExplorerState.kind])
                            }
                            style={{ padding: '5px 8px', background: 'var(--ml-shell-strong)' }}
                        >
                            Root
                        </button>
                        <button
                            type="button"
                            className="ml-tree-btn"
                            onClick={() => {
                                if (currentDirectory?.parentId) {
                                    navigateTrainingExplorer(currentDirectory.parentId);
                                }
                            }}
                            style={{ padding: '5px 8px', background: 'var(--ml-shell-strong)' }}
                            disabled={!currentDirectory?.parentId}
                        >
                            Up
                        </button>
                        <div
                            className="border-sunken"
                            style={{
                                minWidth: 0,
                                padding: '6px 8px',
                                background: 'var(--ml-shell-strong)',
                                display: 'flex',
                                gap: '6px',
                                alignItems: 'center',
                                flexWrap: 'wrap',
                            }}
                        >
                            {trail.map((directory, index) => (
                                <React.Fragment key={directory.id}>
                                    {index > 0 ? <span style={{ color: 'var(--ml-text-muted)' }}>{'>'}</span> : null}
                                    <button
                                        type="button"
                                        className="ml-tree-btn"
                                        onClick={() => navigateTrainingExplorer(directory.id)}
                                        style={{
                                            padding: '3px 8px',
                                            background:
                                                index === trail.length - 1 ? 'var(--ml-shell-selected)' : 'var(--ml-shell-strong)',
                                        }}
                                    >
                                        {directory.name}
                                    </button>
                                </React.Fragment>
                            ))}
                        </div>
                        <div
                            className="border-sunken"
                            style={{
                                padding: '6px 8px',
                                background: 'var(--ml-shell-strong)',
                                color: 'var(--ml-text-muted)',
                            }}
                        >
                            Double-click a CSV file to preview
                        </div>
                    </div>
                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: 'minmax(260px, 340px) minmax(0, 1fr)',
                            minHeight: 0,
                        }}
                    >
                        <div
                            className="border-sunken"
                            style={{
                                margin: '12px',
                                marginRight: '0',
                                padding: '10px',
                                background: 'var(--ml-shell)',
                                overflowY: 'auto',
                                display: 'none',
                            }}
                        >
                            <div style={{ fontWeight: 700, marginBottom: '10px' }}>Navigation</div>
                            <div style={{ color: 'var(--ml-text-muted)', fontSize: '10px', marginBottom: '10px' }}>
                                Quick access
                            </div>
                            <div style={{ display: 'grid', gap: '4px' }}>
                                {directories.map((directory) => {
                                    const isActive =
                                        directory.id === fileExplorerState.currentDirectoryId;
                                    const depth = getTrainingExplorerTrail(directory.id).length - 1;
                                    return (
                                        <button
                                            key={directory.id}
                                            type="button"
                                            className="ml-tree-btn"
                                            onClick={() => navigateTrainingExplorer(directory.id)}
                                            style={{
                                                padding: '7px 10px',
                                                paddingLeft: `${10 + depth * 16}px`,
                                                background: isActive ? 'var(--ml-shell-selected)' : 'var(--ml-shell-strong)',
                                                textAlign: 'left',
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '8px',
                                            }}
                                        >
                                            <ExplorerFolderIcon size={16} color="var(--ml-success-strong)" />
                                            <span>{directory.name}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                        <div
                            style={{
                                padding: '16px',
                                background: 'var(--ml-shell)',
                                display: 'grid',
                                gridTemplateRows: '1fr',
                                minHeight: 0,
                                borderRight: '1px solid var(--ml-divider)',
                            }}
                        >
                            <div
                                style={{
                                    overflowY: 'auto',
                                    display: 'grid',
                                    gridTemplateColumns: '1fr',
                                    gap: '10px',
                                    alignContent: 'start',
                                    minHeight: 0,
                                }}
                            >
                                {visibleFiles.map((file) => {
                                    const isSelected = file.id === fileExplorerState.selectedFileId;
                                    const isTradeoff =
                                        isSelected && fileExplorerState.detailMode === 'tradeoff';
                                    const showActions =
                                        hoveredTrainingFileId === file.id || isSelected;

                                    return (
                                        <div
                                            key={file.id}
                                            onClick={() => describeTrainingFile(file.id)}
                                            onMouseEnter={() => setHoveredTrainingFileId(file.id)}
                                            onMouseLeave={() =>
                                                setHoveredTrainingFileId((current) =>
                                                    current === file.id ? null : current
                                                )
                                            }
                                            style={{
                                                padding: '12px 14px',
                                                background: isSelected
                                                      ? 'var(--ml-shell-selected)'
                                                      : 'var(--ml-shell-strong)',
                                                display: 'grid',
                                                gridTemplateRows: 'auto auto',
                                                gap: '10px',
                                                alignContent: 'start',
                                                cursor: 'pointer',
                                                boxShadow:
                                                    isSelected
                                                        ? 'inset 0 0 0 1px var(--ml-shell-contrast)'
                                                        : 'none',
                                            }}
                                        >
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    gap: '10px',
                                                    alignItems: 'flex-start',
                                                    minWidth: 0,
                                                }}
                                            >
                                                <div style={{ flex: '0 0 auto', paddingTop: '2px' }}>
                                                    <CsvFileIcon size={38} highlight={isSelected} />
                                                </div>
                                                <div
                                                    style={{
                                                        display: 'grid',
                                                        gap: '4px',
                                                        minWidth: 0,
                                                        flex: '1 1 auto',
                                                    }}
                                                >
                                            <div
                                                style={{
                                                    fontWeight: 700,
                                                    color: 'var(--ml-paper-strong)',
                                                    lineHeight: 1.25,
                                                    wordBreak: 'break-word',
                                                    textAlign: 'left',
                                                }}
                                            >
                                                {file.name}
                                            </div>
                                            <div
                                                style={{
                                                    fontSize: '10px',
                                                    color: 'var(--ml-text-muted)',
                                                    lineHeight: 1.35,
                                                    textAlign: 'left',
                                                }}
                                            >
                                                {file.recordsLabel} · {file.sizeLabel}
                                            </div>
                                                </div>
                                            </div>
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    gap: '6px',
                                                    width: '100%',
                                                    opacity: showActions ? 1 : 0,
                                                    pointerEvents: showActions ? 'auto' : 'none',
                                                    transition: 'opacity 120ms ease',
                                                }}
                                            >
                                                <button
                                                    type="button"
                                                    className="ml-tree-btn"
                                                    aria-pressed={isSelected && !isTradeoff}
                                                    onClick={(event) => {
                                                        event.stopPropagation();
                                                        describeTrainingFile(file.id);
                                                    }}
                                                    style={getDetailToggleButtonStyle(
                                                        isSelected && !isTradeoff
                                                    )}
                                                >
                                                    Description
                                                </button>
                                                <button
                                                    type="button"
                                                    className="ml-tree-btn"
                                                    aria-pressed={isTradeoff}
                                                    onClick={(event) => {
                                                        event.stopPropagation();
                                                        showTrainingFileTradeoff(file.id);
                                                    }}
                                                    style={getDetailToggleButtonStyle(isTradeoff)}
                                                >
                                                    Tradeoff
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                                {visibleFiles.length === 0 ? (
                                    <div style={{ padding: '24px 12px', color: 'var(--ml-text-muted)' }}>
                                        No files available.
                                    </div>
                                ) : null}
                            </div>
                        </div>
                        <div
                            style={{
                                background: 'var(--ml-shell)',
                                minHeight: 0,
                                display: 'grid',
                                gridTemplateRows: 'auto minmax(0, 1fr)',
                            }}
                        >
                            <div
                                style={{
                                    padding: '10px 12px',
                                    borderBottom: '1px solid var(--ml-divider)',
                                    background: 'var(--ml-shell)',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    gap: '12px',
                                }}
                            >
                                <div
                                    style={{
                                        fontSize: '10px',
                                        fontWeight: 700,
                                        letterSpacing: '0.04em',
                                        textTransform: 'uppercase',
                                        color: 'var(--ml-text-muted)',
                                    }}
                                >
                                    {detailMode === 'description'
                                        ? 'File Description'
                                        : detailMode === 'tradeoff'
                                          ? 'File Tradeoff'
                                          : 'File Details'}
                                </div>
                                {detailMode ? (
                                    <button
                                        type="button"
                                        className="ml-tree-btn"
                                        onClick={() =>
                                            setFileExplorerState((current) =>
                                                current
                                                    ? {
                                                          ...current,
                                                          selectedFileId: null,
                                                          detailMode: null,
                                                      }
                                                    : current
                                            )
                                        }
                                        style={{ padding: '5px 8px', background: 'var(--ml-shell-strong)' }}
                                    >
                                        Clear
                                    </button>
                                ) : null}
                            </div>
                            <div
                                style={{
                                    minHeight: 0,
                                    overflowY: 'auto',
                                    padding: '10px 12px',
                                    display: 'grid',
                                    gap: '10px',
                                }}
                            >
                                {activeDescriptionFile ? (
                                    <>
                                        <div style={{ color: 'var(--ml-paper)', lineHeight: 1.45 }}>
                                            {activeDescriptionFile.description}
                                        </div>
                                        <div style={{ display: 'grid', gap: '6px' }}>
                                            <div
                                                style={{
                                                    fontSize: '10px',
                                                    fontWeight: 700,
                                                    letterSpacing: '0.04em',
                                                    textTransform: 'uppercase',
                                                    color: 'var(--ml-text-muted)',
                                                }}
                                            >
                                                Why This File Matters
                                            </div>
                                            <div
                                                style={{
                                                    color: 'var(--ml-text-secondary)',
                                                    lineHeight: 1.5,
                                                }}
                                            >
                                                {activeDescriptionFile.rationale}
                                            </div>
                                        </div>
                                        <div style={{ display: 'grid', gap: '6px' }}>
                                            <div
                                                style={{
                                                    fontSize: '10px',
                                                    fontWeight: 700,
                                                    letterSpacing: '0.04em',
                                                    textTransform: 'uppercase',
                                                    color: 'var(--ml-text-muted)',
                                                }}
                                            >
                                                Sample Rows
                                            </div>
                                            <table
                                                style={{
                                                    width: '100%',
                                                    borderCollapse: 'collapse',
                                                    fontSize: '10px',
                                                }}
                                            >
                                                <thead>
                                                    <tr style={{ background: 'var(--ml-shell-elevated)' }}>
                                                        {activeDescriptionFile.columns.map((column) => (
                                                            <th
                                                                key={column}
                                                                style={{
                                                                    padding: '8px 6px',
                                                                    textAlign: 'left',
                                                                    borderBottom: '1px solid rgba(128, 223, 156, 0.08)',
                                                                    whiteSpace: 'nowrap',
                                                                }}
                                                            >
                                                                {column}
                                                            </th>
                                                        ))}
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {activeDescriptionFile.previewRows.map((row, index) => (
                                                        <tr key={`${activeDescriptionFile.id}-${index}`}>
                                                            {row.map((cell, cellIndex) => (
                                                                <td
                                                                    key={`${activeDescriptionFile.id}-${index}-${cellIndex}`}
                                                                    style={{
                                                                        padding: '7px 6px',
                                                                        borderBottom: '1px solid rgba(128, 223, 156, 0.06)',
                                                                        whiteSpace: 'nowrap',
                                                                    }}
                                                                >
                                                                    {cell}
                                                                </td>
                                                            ))}
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                        <div style={{ display: 'grid', gap: '6px' }}>
                                            <div
                                                style={{
                                                    fontSize: '10px',
                                                    fontWeight: 700,
                                                    letterSpacing: '0.04em',
                                                    textTransform: 'uppercase',
                                                    color: 'var(--ml-text-muted)',
                                                }}
                                            >
                                                What Each Column Means
                                            </div>
                                            <div style={{ display: 'grid', gap: '8px' }}>
                                                {activeDescriptionFile.columns.map((column, index) => (
                                                    <div
                                                        key={`${activeDescriptionFile.id}-column-${column}`}
                                                        style={{
                                                            padding: '8px 10px',
                                                            background: 'var(--ml-shell-strong)',
                                                            display: 'grid',
                                                            gap: '3px',
                                                        }}
                                                    >
                                                        <div
                                                            style={{
                                                                fontWeight: 700,
                                                                color: 'var(--ml-paper-strong)',
                                                                lineHeight: 1.3,
                                                            }}
                                                        >
                                                            {column}
                                                        </div>
                                                        <div
                                                            style={{
                                                                color: 'var(--ml-text-secondary)',
                                                                lineHeight: 1.45,
                                                            }}
                                                        >
                                                            {activeDescriptionFile.columnDescriptions[index] ??
                                                                'Column explanation not available.'}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                        {activeDescriptionFile.researchPapers?.length ? (
                                            <div style={{ display: 'grid', gap: '6px' }}>
                                                <div
                                                    style={{
                                                        fontSize: '10px',
                                                        fontWeight: 700,
                                                        letterSpacing: '0.04em',
                                                        textTransform: 'uppercase',
                                                        color: 'var(--ml-text-muted)',
                                                    }}
                                                >
                                                    Research Basis
                                                </div>
                                                <div style={{ display: 'grid', gap: '8px' }}>
                                                    {activeDescriptionFile.researchPapers.map((paper) => (
                                                        <div
                                                            key={`${activeDescriptionFile.id}-paper-${paper.title}`}
                                                            style={{
                                                                padding: '8px 10px',
                                                                background: 'var(--ml-shell-strong)',
                                                                display: 'grid',
                                                                gap: '4px',
                                                            }}
                                                        >
                                                            <a
                                                                href={paper.url}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                style={{
                                                                    color: 'var(--ml-success-strong)',
                                                                    textDecoration: 'none',
                                                                    fontWeight: 700,
                                                                    lineHeight: 1.35,
                                                                }}
                                                            >
                                                                {paper.title}
                                                            </a>
                                                            <div
                                                                style={{
                                                                    color: 'var(--ml-paper)',
                                                                    lineHeight: 1.4,
                                                                }}
                                                            >
                                                                {paper.note}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        ) : null}
                                    </>
                                ) : null}
                                {activeTradeoffFile ? (
                                    <>
                                        {renderTradeoffEffectBlock(
                                            activeTradeoffFile.positiveEffect ??
                                                buildFallbackTradeoffEffect(
                                                    {
                                                        label: activeTradeoffFile.name,
                                                        tradeoff: activeTradeoffFile.tradeoff,
                                                        impact: activeTradeoffFile.impact,
                                                        pros: activeTradeoffFile.pros,
                                                        cons: activeTradeoffFile.cons,
                                                        peopleImpacts: activeTradeoffFile.peopleImpacts,
                                                    },
                                                    'file',
                                                    'positive'
                                                ),
                                            'positive'
                                        )}
                                        {renderTradeoffEffectBlock(
                                            activeTradeoffFile.negativeEffect ??
                                                buildFallbackTradeoffEffect(
                                                    {
                                                        label: activeTradeoffFile.name,
                                                        tradeoff: activeTradeoffFile.tradeoff,
                                                        impact: activeTradeoffFile.impact,
                                                        pros: activeTradeoffFile.pros,
                                                        cons: activeTradeoffFile.cons,
                                                        peopleImpacts: activeTradeoffFile.peopleImpacts,
                                                    },
                                                    'file',
                                                    'negative'
                                                ),
                                            'negative'
                                        )}
                                    </>
                                ) : null}
                                {!detailMode ? (
                                    <div style={{ color: 'var(--ml-paper)', lineHeight: 1.45 }}>
                                        Click a file to view its description, or use Tradeoff to inspect the upsides and downsides.
                                    </div>
                                ) : null}
                            </div>
                        </div>
                    </div>
                    <div
                        style={{
                            padding: '8px 12px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderTop: '1px solid var(--ml-divider)',
                            background: 'var(--ml-shell-muted)',
                            gap: '12px',
                        }}
                    >
                        <div style={{ color: 'var(--ml-text-secondary)' }}>
                            {selectedFile ? `Selected: ${selectedFile.name}` : 'No file selected'}
                        </div>
                        <div style={{ display: 'flex', gap: '8px' }}>
                            <button
                                type="button"
                                className="ml-tree-btn"
                                onClick={() => setFileExplorerState(null)}
                                style={{ padding: '6px 10px', background: 'var(--ml-shell-strong)' }}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="ml-tree-btn"
                                onClick={() => {
                                    if (fileExplorerState.selectedFileId) {
                                        handleTrainingFileSelection(fileExplorerState.selectedFileId);
                                    }
                                }}
                                style={{
                                    padding: '6px 10px',
                                    background: fileExplorerState.selectedFileId
                                        ? 'var(--ml-shell-selected)'
                                        : 'var(--ml-shell-elevated)',
                                }}
                                disabled={!fileExplorerState.selectedFileId}
                            >
                                Select File
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    const renderTechniquePicker = () => {
        if (!techniquePickerState) return null;

        const node = nodes.find((candidate) => candidate.id === techniquePickerState.nodeId);
        const template = node ? getNodeTemplate(node.templateId) : null;
        const techniques = template?.options ?? [];
        const activeTechnique =
            techniques.find((option) => option.id === techniquePickerState.activeOptionId) ??
            techniques[0] ??
            null;

        if (!node || !template || techniques.length === 0) return null;

        return (
            <div
                style={{
                    position: 'absolute',
                    inset: 0,
                    zIndex: 10,
                    background: 'var(--ml-overlay)',
                    display: 'grid',
                    placeItems: 'center',
                    padding: '24px',
                }}
                onClick={() => setTechniquePickerState(null)}
            >
                <div
                    className="border-raised"
                    onClick={(event) => event.stopPropagation()}
                    style={{
                        width: 'min(1120px, 100%)',
                        height: 'min(660px, 100%)',
                        background: 'var(--ml-shell)',
                        display: 'grid',
                        gridTemplateRows: 'auto auto 1fr auto',
                        minHeight: 0,
                    }}
                >
                    <div
                        style={{
                            padding: '14px 16px',
                            borderBottom: '1px solid var(--ml-divider)',
                            background: 'linear-gradient(180deg, var(--ml-shell) 0%, var(--ml-shell-elevated) 100%)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '16px',
                        }}
                    >
                        <div>
                            <div style={{ fontWeight: 700, color: 'var(--ml-paper-strong)' }}>
                                Preprocessing Techniques
                            </div>
                            <div style={{ marginTop: '4px', color: 'var(--ml-text-secondary)', lineHeight: 1.4 }}>
                                Select one preprocessing technique for the training preprocess node.
                            </div>
                        </div>
                        <button
                            type="button"
                            className="ml-tree-btn"
                            onClick={() => setTechniquePickerState(null)}
                            style={{ padding: '6px 10px', background: 'var(--ml-shell-strong)' }}
                        >
                            Close
                        </button>
                    </div>
                    <div
                        style={{
                            padding: '10px 16px',
                            borderBottom: '1px solid var(--ml-divider)',
                            background: 'var(--ml-shell)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '12px',
                            flexWrap: 'wrap',
                        }}
                    >
                        <div style={{ color: 'var(--ml-paper)' }}>
                            {techniques.find((option) => option.id === techniquePickerState.draftOptionId)
                                ?.label ?? 'Pick a technique from the library below'}
                        </div>
                    </div>
                    <div
                        style={{
                            minHeight: 0,
                            display: 'grid',
                            gridTemplateColumns: 'minmax(260px, 340px) minmax(0, 1fr)',
                        }}
                    >
                        <div
                            style={{
                                padding: '16px',
                                background: 'var(--ml-shell)',
                                borderRight: '1px solid var(--ml-divider)',
                                display: 'grid',
                                gridTemplateColumns: '1fr',
                                gap: '10px',
                                alignContent: 'start',
                                minHeight: 0,
                                overflowY: 'auto',
                            }}
                        >
                            {techniques.map((technique) => {
                                const isSelected = techniquePickerState.draftOptionId === technique.id;
                                const isDescription =
                                    techniquePickerState.activeOptionId === technique.id &&
                                    techniquePickerState.detailMode === 'description';
                                const isTradeoff =
                                    techniquePickerState.activeOptionId === technique.id &&
                                    techniquePickerState.detailMode === 'tradeoff';
                                const showActions = hoveredTechniqueId === technique.id || isSelected;

                                return (
                                    <div
                                        key={technique.id}
                                        onClick={() => selectTechniqueDraft(technique.id)}
                                        onMouseEnter={() => setHoveredTechniqueId(technique.id)}
                                        onMouseLeave={() =>
                                            setHoveredTechniqueId((current) =>
                                                current === technique.id ? null : current
                                            )
                                        }
                                        style={{
                                            padding: '12px 14px',
                                            background: isSelected ? 'var(--ml-shell-selected)' : 'var(--ml-shell)',
                                            display: 'grid',
                                            gridTemplateRows: 'auto auto',
                                            gap: '10px',
                                            alignContent: 'start',
                                            cursor: 'pointer',
                                            boxShadow: isSelected
                                                ? 'inset 0 0 0 1px var(--ml-shell-contrast)'
                                                : 'none',
                                        }}
                                    >
                                        <div
                                            style={{
                                                display: 'flex',
                                                gap: '10px',
                                                alignItems: 'flex-start',
                                                minWidth: 0,
                                            }}
                                        >
                                            <div style={{ flex: '0 0 auto', paddingTop: '2px' }}>
                                                <TechniqueTileIcon icon={technique.icon} selected={isSelected} />
                                            </div>
                                            <div
                                                style={{
                                                    minWidth: 0,
                                                    flex: '1 1 auto',
                                                    display: 'grid',
                                                    gap: '6px',
                                                }}
                                            >
                                                <div
                                                    style={{
                                                        fontWeight: 700,
                                                        color: 'var(--ml-paper-strong)',
                                                        lineHeight: 1.25,
                                                        textAlign: 'left',
                                                        wordBreak: 'break-word',
                                                    }}
                                                >
                                                    {technique.label}
                                                </div>
                                                <div
                                                    style={{
                                                        fontSize: '11px',
                                                        color: 'var(--ml-text-secondary)',
                                                        lineHeight: 1.45,
                                                        textAlign: 'left',
                                                        wordBreak: 'break-word',
                                                    }}
                                                >
                                                    {technique.description}
                                                </div>
                                            </div>
                                        </div>
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    gap: '6px',
                                                    width: '100%',
                                                    flexWrap: 'wrap',
                                                    marginTop: '2px',
                                                    opacity: showActions ? 1 : 0,
                                                    pointerEvents: showActions ? 'auto' : 'none',
                                                    transition: 'opacity 120ms ease',
                                                }}
                                            >
                                                <button
                                                    type="button"
                                                    className="ml-tree-btn"
                                                    aria-pressed={isDescription}
                                                    onClick={(event) => {
                                                        event.stopPropagation();
                                                        focusTechniqueDetail(technique.id, 'description');
                                                    }}
                                                    style={getDetailToggleButtonStyle(isDescription)}
                                                >
                                                    Description
                                                </button>
                                                <button
                                                    type="button"
                                                    className="ml-tree-btn"
                                                    aria-pressed={isTradeoff}
                                                    onClick={(event) => {
                                                        event.stopPropagation();
                                                        focusTechniqueDetail(technique.id, 'tradeoff');
                                                    }}
                                                    style={getDetailToggleButtonStyle(isTradeoff)}
                                                >
                                                    Tradeoff
                                                </button>
                                            </div>
                                    </div>
                                );
                            })}
                        </div>
                        <div
                            className="border-sunken"
                            style={{
                                background: 'var(--ml-shell)',
                                minHeight: 0,
                                display: 'grid',
                                gridTemplateRows: 'auto minmax(0, 1fr)',
                            }}
                        >
                            <div
                                style={{
                                    padding: '10px 12px',
                                    borderBottom: '1px solid var(--ml-divider)',
                                    background: 'var(--ml-shell-muted)',
                                    fontSize: '10px',
                                    fontWeight: 700,
                                    letterSpacing: '0.04em',
                                    textTransform: 'uppercase',
                                    color: 'var(--ml-text-muted)',
                                }}
                            >
                                {techniquePickerState.detailMode === 'tradeoff'
                                    ? 'Technique Tradeoff'
                                    : 'Technique Description'}
                            </div>
                            <div
                                style={{
                                    minHeight: 0,
                                    overflowY: 'auto',
                                    padding: '12px',
                                    display: 'grid',
                                    gap: '10px',
                                }}
                            >
                                {activeTechnique ? (
                                    <>
                                        <div
                                            style={{
                                                fontWeight: 700,
                                                color: 'var(--ml-paper-strong)',
                                                lineHeight: 1.3,
                                            }}
                                        >
                                            {activeTechnique.label}
                                        </div>
                                        {techniquePickerState.detailMode === 'description' ? (
                                            <>
                                                <div style={{ color: 'var(--ml-paper)', lineHeight: 1.45 }}>
                                                    {activeTechnique.description}
                                                </div>
                                                {activeTechnique.explainerLinks?.length ? (
                                                    <div style={{ display: 'grid', gap: '8px' }}>
                                                        <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--ml-text-muted)' }}>
                                                            Learn More
                                                        </div>
                                                        {activeTechnique.explainerLinks.map((link) => (
                                                            <a
                                                                key={`${activeTechnique.id}-explainer-${link.title}`}
                                                                href={link.url}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                style={{ padding: '8px 10px', background: 'var(--ml-shell-strong)', color: 'var(--ml-paper-strong)', textDecoration: 'none', fontWeight: 700, lineHeight: 1.35 }}
                                                            >
                                                                {link.title}
                                                            </a>
                                                        ))}
                                                    </div>
                                                ) : null}
                                            </>
                                        ) : (
                                            <>
                                                {renderTradeoffEffectBlock(
                                                    activeTechnique.positiveEffect ??
                                                        buildFallbackTradeoffEffect(
                                                            {
                                                                label: activeTechnique.label,
                                                                tradeoff: activeTechnique.tradeoff,
                                                                impact: activeTechnique.impact,
                                                                pros: activeTechnique.pros,
                                                                cons: activeTechnique.cons,
                                                                peopleImpacts: activeTechnique.peopleImpacts,
                                                            },
                                                            'preprocess',
                                                            'positive'
                                                        ),
                                                    'positive'
                                                )}
                                                {renderTradeoffEffectBlock(
                                                    activeTechnique.negativeEffect ??
                                                        buildFallbackTradeoffEffect(
                                                            {
                                                                label: activeTechnique.label,
                                                                tradeoff: activeTechnique.tradeoff,
                                                                impact: activeTechnique.impact,
                                                                pros: activeTechnique.pros,
                                                                cons: activeTechnique.cons,
                                                                peopleImpacts: activeTechnique.peopleImpacts,
                                                            },
                                                            'preprocess',
                                                            'negative'
                                                        ),
                                                    'negative'
                                                )}
                                            </>
                                        )}
                                        {activeTechnique.researchPapers?.length ? (
                                            <div style={{ display: 'grid', gap: '6px' }}>
                                                <div
                                                    style={{
                                                        fontSize: '10px',
                                                        fontWeight: 700,
                                                        letterSpacing: '0.04em',
                                                        textTransform: 'uppercase',
                                                        color: 'var(--ml-text-muted)',
                                                    }}
                                                >
                                                    Research Basis
                                                </div>
                                                <div style={{ display: 'grid', gap: '8px' }}>
                                                    {activeTechnique.researchPapers.map((paper) => (
                                                        <div
                                                            key={`${activeTechnique.id}-paper-${paper.title}`}
                                                            className="border-sunken"
                                                            style={{
                                                                padding: '8px 10px',
                                                                background: 'var(--ml-shell-strong)',
                                                                display: 'grid',
                                                                gap: '4px',
                                                            }}
                                                        >
                                                            <a
                                                                href={paper.url}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                style={{
                                                                    color: 'var(--ml-success-strong)',
                                                                    textDecoration: 'none',
                                                                    fontWeight: 700,
                                                                    lineHeight: 1.35,
                                                                }}
                                                            >
                                                                {paper.title}
                                                            </a>
                                                            <div
                                                                style={{
                                                                    color: 'var(--ml-paper)',
                                                                    lineHeight: 1.4,
                                                                }}
                                                            >
                                                                {paper.note}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        ) : null}
                                    </>
                                ) : (
                                    <div style={{ color: 'var(--ml-paper)', lineHeight: 1.45 }}>
                                        Select a preprocessing technique to inspect its tradeoffs.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                    <div
                        style={{
                            padding: '10px 12px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderTop: '1px solid var(--ml-divider)',
                            background: 'var(--ml-shell-muted)',
                            gap: '12px',
                        }}
                    >
                        <div style={{ color: 'var(--ml-text-secondary)' }}>
                            Changes apply to the selected preprocess node.
                        </div>
                        <div style={{ display: 'flex', gap: '8px' }}>
                            <button
                                type="button"
                                className="ml-tree-btn"
                                onClick={() => setTechniquePickerState(null)}
                                style={{ padding: '6px 10px', background: 'var(--ml-shell-strong)' }}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="ml-tree-btn"
                                onClick={applyTechniqueSelection}
                                style={{
                                    padding: '6px 10px',
                                    background: techniquePickerState.draftOptionId
                                        ? 'var(--ml-shell-selected)'
                                        : 'var(--ml-shell-elevated)',
                                }}
                            >
                                {techniquePickerState.draftOptionId ? 'Select Technique' : 'Save Selection'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    const renderModelPicker = () => {
        if (!modelPickerState) return null;

        const node = nodes.find((candidate) => candidate.id === modelPickerState.nodeId);
        const template = node ? getNodeTemplate(node.templateId) : null;
        const models = template?.options ?? [];

        if (!node || !template || models.length === 0) return null;

        return (
            <div
                style={{
                    position: 'absolute',
                    inset: 0,
                    zIndex: 10,
                    background: 'var(--ml-overlay)',
                    display: 'grid',
                    placeItems: 'center',
                    padding: '24px',
                }}
                onClick={() => setModelPickerState(null)}
            >
                <div
                    className="border-raised"
                    onClick={(event) => event.stopPropagation()}
                    style={{
                        width: 'min(1120px, 100%)',
                        height: 'min(660px, 100%)',
                        background: 'var(--ml-shell)',
                        display: 'grid',
                        gridTemplateRows: 'auto auto 1fr auto',
                        minHeight: 0,
                    }}
                >
                    <div
                        style={{
                            padding: '14px 16px',
                            borderBottom: '1px solid var(--ml-divider)',
                            background: 'linear-gradient(180deg, var(--ml-shell) 0%, var(--ml-shell-elevated) 100%)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '16px',
                        }}
                    >
                        <div>
                            <div style={{ fontWeight: 700, color: 'var(--ml-paper-strong)' }}>
                                Model Library
                            </div>
                            <div style={{ marginTop: '4px', color: 'var(--ml-text-secondary)', lineHeight: 1.4 }}>
                                Choose the model architecture for the selected model node.
                            </div>
                        </div>
                        <button
                            type="button"
                            className="ml-tree-btn"
                            onClick={() => setModelPickerState(null)}
                            style={{ padding: '6px 10px', background: 'var(--ml-shell-strong)' }}
                        >
                            Close
                        </button>
                    </div>
                    <div
                        style={{
                            padding: '10px 16px',
                            borderBottom: '1px solid var(--ml-divider)',
                            background: 'var(--ml-shell)',
                            color: 'var(--ml-paper)',
                        }}
                    >
                        {models.find((model) => model.id === modelPickerState.draftOptionId)?.label ??
                            'Select a model'}
                    </div>
                    <div
                        style={{
                            minHeight: 0,
                            display: 'grid',
                            gridTemplateColumns: 'minmax(260px, 340px) minmax(0, 1fr)',
                        }}
                    >
                        <div
                            style={{
                                padding: '16px',
                                background: 'var(--ml-shell)',
                                borderRight: '1px solid var(--ml-divider)',
                                display: 'grid',
                                gridTemplateColumns: '1fr',
                                gap: '10px',
                                alignContent: 'start',
                                minHeight: 0,
                                overflowY: 'auto',
                            }}
                        >
                            {models.map((model) => {
                                const isSelected = model.id === modelPickerState.draftOptionId;
                                const isDescription =
                                    modelPickerState.activeOptionId === model.id &&
                                    modelPickerState.detailMode === 'description';
                                const isTradeoff =
                                    modelPickerState.activeOptionId === model.id &&
                                    modelPickerState.detailMode === 'tradeoff';
                                const showActions = hoveredModelId === model.id || isSelected;

                                return (
                                    <div
                                        key={model.id}
                                        onClick={() =>
                                            setModelPickerState((current) =>
                                                current
                                                    ? {
                                                          ...current,
                                                          draftOptionId: model.id,
                                                          activeOptionId: model.id,
                                                          detailMode: 'description',
                                                      }
                                                    : current
                                            )
                                        }
                                        onMouseEnter={() => setHoveredModelId(model.id)}
                                        onMouseLeave={() =>
                                            setHoveredModelId((current) =>
                                                current === model.id ? null : current
                                            )
                                        }
                                        style={{
                                            padding: '12px 14px',
                                            background: isSelected ? 'var(--ml-shell-selected)' : 'var(--ml-shell)',
                                            display: 'grid',
                                            gridTemplateRows: 'auto auto',
                                            gap: '10px',
                                            alignContent: 'start',
                                            cursor: 'pointer',
                                            boxShadow: isSelected
                                                ? 'inset 0 0 0 1px var(--ml-shell-contrast)'
                                                : 'none',
                                        }}
                                    >
                                        <div
                                            style={{
                                                display: 'flex',
                                                gap: '10px',
                                                alignItems: 'flex-start',
                                                minWidth: 0,
                                            }}
                                        >
                                            <div style={{ flex: '0 0 auto', paddingTop: '2px' }}>
                                                <ModelTileIcon icon={model.icon} selected={isSelected} />
                                            </div>
                                            <div
                                                style={{
                                                    minWidth: 0,
                                                    flex: '1 1 auto',
                                                    display: 'grid',
                                                    gap: '6px',
                                                }}
                                            >
                                                <div
                                                    style={{
                                                        fontWeight: 700,
                                                        color: 'var(--ml-paper-strong)',
                                                        lineHeight: 1.25,
                                                        textAlign: 'left',
                                                        wordBreak: 'break-word',
                                                    }}
                                                >
                                                    {model.label}
                                                </div>
                                                <div
                                                    style={{
                                                        fontSize: '11px',
                                                        color: 'var(--ml-text-secondary)',
                                                        lineHeight: 1.45,
                                                        textAlign: 'left',
                                                        wordBreak: 'break-word',
                                                    }}
                                                >
                                                    {model.description}
                                                </div>
                                            </div>
                                        </div>
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    gap: '6px',
                                                    width: '100%',
                                                    flexWrap: 'wrap',
                                                    marginTop: '2px',
                                                    opacity: showActions ? 1 : 0,
                                                    pointerEvents: showActions ? 'auto' : 'none',
                                                    transition: 'opacity 120ms ease',
                                                }}
                                            >
                                                <button
                                                    type="button"
                                                    className="ml-tree-btn"
                                                    aria-pressed={isDescription}
                                                    onClick={(event) => {
                                                        event.stopPropagation();
                                                        focusModelDetail(model.id, 'description');
                                                    }}
                                                    style={getDetailToggleButtonStyle(isDescription)}
                                                >
                                                    Description
                                                </button>
                                                <button
                                                    type="button"
                                                    className="ml-tree-btn"
                                                    aria-pressed={isTradeoff}
                                                    onClick={(event) => {
                                                        event.stopPropagation();
                                                        focusModelDetail(model.id, 'tradeoff');
                                                    }}
                                                    style={getDetailToggleButtonStyle(isTradeoff)}
                                                >
                                                    Tradeoff
                                                </button>
                                            </div>
                                    </div>
                                );
                            })}
                        </div>
                        <div
                            className="border-sunken"
                            style={{
                                background: 'var(--ml-shell)',
                                minHeight: 0,
                                display: 'grid',
                                gridTemplateRows: 'auto minmax(0, 1fr)',
                            }}
                        >
                            <div
                                style={{
                                    padding: '10px 12px',
                                    borderBottom: '1px solid var(--ml-divider)',
                                    background: 'var(--ml-shell-muted)',
                                    fontSize: '10px',
                                    fontWeight: 700,
                                    letterSpacing: '0.04em',
                                    textTransform: 'uppercase',
                                    color: 'var(--ml-text-muted)',
                                }}
                            >
                                {modelPickerState.detailMode === 'tradeoff'
                                    ? 'Model Tradeoff'
                                    : 'Model Description'}
                            </div>
                            <div
                                style={{
                                    minHeight: 0,
                                    overflowY: 'auto',
                                    padding: '12px',
                                    display: 'grid',
                                    gap: '10px',
                                }}
                            >
                                {models.find((model) => model.id === modelPickerState.activeOptionId) ? (
                                    (() => {
                                        const activeModel =
                                            models.find((model) => model.id === modelPickerState.activeOptionId) ?? null;
                                        if (!activeModel) return null;

                                        return (
                                            <>
                                                <div
                                                    style={{
                                                        fontWeight: 700,
                                                        color: 'var(--ml-paper-strong)',
                                                        lineHeight: 1.3,
                                                    }}
                                                >
                                                    {activeModel.label}
                                                </div>
                                                {modelPickerState.detailMode === 'description' ? (
                                                    <>
                                                        <div style={{ color: 'var(--ml-paper)', lineHeight: 1.45 }}>
                                                            {activeModel.description}
                                                        </div>
                                                        {activeModel.explainerLinks?.length ? (
                                                            <div style={{ display: 'grid', gap: '8px' }}>
                                                                <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--ml-text-muted)' }}>
                                                                    Learn More
                                                                </div>
                                                                {activeModel.explainerLinks.map((link) => (
                                                                    <a
                                                                        key={`${activeModel.id}-explainer-${link.title}`}
                                                                        href={link.url}
                                                                        target="_blank"
                                                                        rel="noreferrer"
                                                                        style={{ padding: '8px 10px', background: 'var(--ml-shell-strong)', color: 'var(--ml-paper-strong)', textDecoration: 'none', fontWeight: 700, lineHeight: 1.35 }}
                                                                    >
                                                                        {link.title}
                                                                    </a>
                                                                ))}
                                                            </div>
                                                        ) : null}
                                                    </>
                                                ) : (
                                                    <>
                                                        {renderTradeoffEffectBlock(
                                                            activeModel.positiveEffect ??
                                                                buildFallbackTradeoffEffect(
                                                                    {
                                                                        label: activeModel.label,
                                                                        tradeoff: activeModel.tradeoff,
                                                                        impact: activeModel.impact,
                                                                        pros: activeModel.pros,
                                                                        cons: activeModel.cons,
                                                                        peopleImpacts: activeModel.peopleImpacts,
                                                                    },
                                                                    'model',
                                                                    'positive'
                                                                ),
                                                            'positive'
                                                        )}
                                                        {renderTradeoffEffectBlock(
                                                            activeModel.negativeEffect ??
                                                                buildFallbackTradeoffEffect(
                                                                    {
                                                                        label: activeModel.label,
                                                                        tradeoff: activeModel.tradeoff,
                                                                        impact: activeModel.impact,
                                                                        pros: activeModel.pros,
                                                                        cons: activeModel.cons,
                                                                        peopleImpacts: activeModel.peopleImpacts,
                                                                    },
                                                                    'model',
                                                                    'negative'
                                                                ),
                                                            'negative'
                                                        )}
                                                    </>
                                                )}
                                                {activeModel.researchPapers?.length ? (
                                                    <div style={{ display: 'grid', gap: '6px' }}>
                                                        <div
                                                            style={{
                                                                fontSize: '10px',
                                                                fontWeight: 700,
                                                                letterSpacing: '0.04em',
                                                                textTransform: 'uppercase',
                                                                color: 'var(--ml-text-muted)',
                                                            }}
                                                        >
                                                            Research Basis
                                                        </div>
                                                        <div style={{ display: 'grid', gap: '8px' }}>
                                                            {activeModel.researchPapers.map((paper) => (
                                                                <div
                                                                    key={`${activeModel.id}-paper-${paper.title}`}
                                                                    className="border-sunken"
                                                                    style={{
                                                                        padding: '8px 10px',
                                                                        background: 'var(--ml-shell-strong)',
                                                                        display: 'grid',
                                                                        gap: '4px',
                                                                    }}
                                                                >
                                                                    <a
                                                                        href={paper.url}
                                                                        target="_blank"
                                                                        rel="noreferrer"
                                                                        style={{
                                                                            color: 'var(--ml-success-strong)',
                                                                            textDecoration: 'none',
                                                                            fontWeight: 700,
                                                                            lineHeight: 1.35,
                                                                        }}
                                                                    >
                                                                        {paper.title}
                                                                    </a>
                                                                    <div
                                                                        style={{
                                                                            color: 'var(--ml-paper)',
                                                                            lineHeight: 1.4,
                                                                        }}
                                                                    >
                                                                        {paper.note}
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                ) : null}
                                            </>
                                        );
                                    })()
                                ) : (
                                    <div style={{ color: 'var(--ml-paper)', lineHeight: 1.45 }}>
                                        Choose a model to inspect its details.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                    <div
                        style={{
                            padding: '10px 12px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderTop: '1px solid var(--ml-divider)',
                            background: 'var(--ml-shell-muted)',
                            gap: '12px',
                        }}
                    >
                        <div style={{ color: 'var(--ml-text-secondary)' }}>
                            The model node icon updates to match the selected model type.
                        </div>
                        <div style={{ display: 'flex', gap: '8px' }}>
                            <button
                                type="button"
                                className="ml-tree-btn"
                                onClick={() => setModelPickerState(null)}
                                style={{ padding: '6px 10px', background: 'var(--ml-shell-strong)' }}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="ml-tree-btn"
                                onClick={applyModelSelection}
                                style={{
                                    padding: '6px 10px',
                                    background: 'var(--ml-shell-selected)',
                                }}
                            >
                                Select Model
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    const renderValueProfileSidebar = (pipelineId: PipelineId) => {
        return (
            <div
                style={{
                    width: '100%',
                    height: '100%',
                    minHeight: 0,
                    overflowY: 'auto',
                    background: 'var(--ml-overlay-strong)',
                    padding: '10px',
                    display: 'grid',
                    alignContent: 'start',
                    gap: '14px',
                }}
            >
                <div>
                    <div style={{ fontWeight: 700, marginBottom: '8px' }}>Value Profile</div>
                    <div style={{ display: 'flex', justifyContent: 'center' }}>
                        <SpiderChart
                            data={profileResult.profile}
                            color="var(--ml-success-mid)"
                            size={188}
                            axes={VALUE_DIMENSIONS}
                            axisLabels={axisLabels}
                        />
                    </div>
                    <div style={{ marginTop: '10px', display: 'grid', gap: '8px' }}>
                        {VALUE_DIMENSIONS.map((dimension) => {
                            const score = Math.round(profileResult.profile[dimension]);
                            return (
                                <div key={dimension} style={{ display: 'grid', gap: '4px' }}>
                                    <div
                                        style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            fontSize: '10px',
                                            color: 'var(--ml-paper)',
                                        }}
                                    >
                                        <span>{getValueDimensionLabel(dimension)}</span>
                                        <span style={{ color: 'var(--ml-paper-strong)', fontWeight: 700 }}>
                                            {score}
                                        </span>
                                    </div>
                                    <div
                                        style={{
                                            height: '8px',
                                            borderRadius: '999px',
                                            background: 'rgba(84, 132, 103, 0.3)',
                                            overflow: 'hidden',
                                        }}
                                    >
                                        <div
                                            style={{
                                                width: `${score}%`,
                                                height: '100%',
                                                background:
                                                    'linear-gradient(90deg, var(--ml-success-mid) 0%, var(--ml-success-strong) 100%)',
                                            }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
                <div
                    style={{
                        paddingTop: '10px',
                        borderTop: '1px solid var(--ml-divider)',
                        display: 'grid',
                        gap: '8px',
                    }}
                >
                    <div style={{ fontWeight: 700 }}>Model Performance</div>
                    <div style={{ display: 'grid', gap: '6px' }}>
                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                fontSize: '11px',
                                color: 'var(--ml-paper)',
                            }}
                        >
                            <span>Expected Accuracy</span>
                            <span style={{ fontWeight: 700 }}>{predictedAccuracyLabel}</span>
                        </div>
                        <div
                            style={{
                                height: '10px',
                                borderRadius: '999px',
                                background: 'rgba(75, 127, 95, 0.35)',
                                overflow: 'hidden',
                            }}
                        >
                            <div
                                style={{
                                    width: `${predictedAccuracyBarWidth}%`,
                                    height: '100%',
                                    background:
                                        'linear-gradient(90deg, #6ea8ff 0%, #80df9c 100%)',
                                }}
                            />
                        </div>
                    </div>
                    <div
                        style={{
                            fontSize: '10px',
                            lineHeight: 1.45,
                            color: 'var(--ml-text-muted)',
                        }}
                    >
                        Estimate based on the examples, clues, preprocessing, and chosen model.
                    </div>
                </div>
                <div
                    style={{
                        paddingTop: '10px',
                        borderTop: '1px solid var(--ml-divider)',
                        display: 'none',
                        gap: '8px',
                    }}
                >
                    <div style={{ fontWeight: 700 }}>Model Performance</div>
                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: '1fr auto',
                            gap: '6px 10px',
                            fontSize: '11px',
                            color: 'var(--ml-text-secondary)',
                        }}
                    >
                        <span>Dataset size</span>
                        <span style={{ color: 'var(--ml-paper-strong)', fontWeight: 700 }}>
                            {formatSizeMb(combinedDatasetSizeMb)}
                        </span>
                        <span>Model size</span>
                        <span style={{ color: 'var(--ml-paper-strong)', fontWeight: 700 }}>
                            {formatSizeMb(combinedDatasetSizeMb)}
                        </span>
                        <span>Input features</span>
                        <span style={{ color: 'var(--ml-paper-strong)', fontWeight: 700 }}>
                            {featureColumnCount > 0 ? featureColumnCount : '-'}
                        </span>
                        <span>Preprocessing depth</span>
                        <span style={{ color: 'var(--ml-paper-strong)', fontWeight: 700 }}>
                            {selectedPreprocessCount}
                        </span>
                        <span>Model capacity</span>
                        <span style={{ color: 'var(--ml-paper-strong)', fontWeight: 700 }}>
                            {modelCapacityMeta.classLabel}
                        </span>
                        <span>Estimated model size</span>
                        <span style={{ color: 'var(--ml-paper-strong)', fontWeight: 700 }}>
                            {modelCapacityMeta.sizeEstimate}
                        </span>
                    </div>
                    <div style={{ display: 'grid', gap: '6px' }}>
                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                fontSize: '11px',
                                color: 'var(--ml-paper)',
                            }}
                        >
                            <span>Power Index</span>
                            <span style={{ fontWeight: 700 }}>{modelPowerScore}%</span>
                        </div>
                        <div
                            style={{
                                height: '10px',
                                borderRadius: '999px',
                                background: 'rgba(75, 127, 95, 0.35)',
                                overflow: 'hidden',
                            }}
                        >
                            <div
                                style={{
                                    width: `${modelPowerScore}%`,
                                    height: '100%',
                                    background:
                                        'linear-gradient(90deg, #3f9a67 0%, #69d986 100%)',
                                }}
                            />
                        </div>
                    </div>
                    <div style={{ display: 'grid', gap: '6px' }}>
                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                fontSize: '11px',
                                color: 'var(--ml-paper)',
                            }}
                        >
                            <span>Expected Success Rate</span>
                            <span style={{ fontWeight: 700 }}>{predictedAccuracyLabel}</span>
                        </div>
                        <div
                            style={{
                                height: '10px',
                                borderRadius: '999px',
                                background: 'rgba(75, 127, 95, 0.35)',
                                overflow: 'hidden',
                            }}
                        >
                            <div
                                style={{
                                    width: `${predictedAccuracyBarWidth}%`,
                                    height: '100%',
                                    background:
                                        'linear-gradient(90deg, #6ea8ff 0%, #80df9c 100%)',
                                }}
                            />
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    const renderCanvas = (pipelineId: PipelineId) => {
        const pipelineNodes = nodes.filter((node) => node.pipelineId === pipelineId);
        const pipelineEdges = edges.filter((edge) => {
            const source = nodes.find((node) => node.id === edge.sourceId);
            const target = nodes.find((node) => node.id === edge.targetId);
            return source?.pipelineId === pipelineId && target?.pipelineId === pipelineId;
        });
        const activeNodeIds = new Set(profileResult.activeNodeIds);
        const currentView = viewState[pipelineId];
        const currentScale = fitScale * currentView.zoom;
        const layoutOffsetTop = pipelineId === 'training' ? 56 : 0;
        const canvasWidth = getCanvasDimension(CANVAS_WIDTH, viewportSize.width, currentScale);
        const canvasHeight = getCanvasDimension(CANVAS_HEIGHT, viewportSize.height, currentScale);
        const scaledWidth = canvasWidth * currentScale;
        const scaledHeight = canvasHeight * currentScale;
        const clampedPan = clampPan(
            currentView.panX,
            currentView.panY,
            viewportSize.width,
            viewportSize.height,
            scaledWidth,
            scaledHeight
        );
        const offsetX =
            viewportSize.width > 0 ? Math.max(0, (viewportSize.width - scaledWidth) / 2) : 0;
        const offsetY =
            (viewportSize.height > 0 ? Math.max(0, (viewportSize.height - scaledHeight) / 2) : 0) +
            layoutOffsetTop;

        const hoveredHelpNode =
            hoveredNodeHelpId
                ? pipelineNodes.find((node) => node.id === hoveredNodeHelpId) ?? null
                : null;
        const hoveredHelpTemplate = hoveredHelpNode
            ? getNodeTemplate(hoveredHelpNode.templateId)
            : null;
        const hoveredHelpContent = hoveredHelpTemplate
            ? getNodeHelpContent(hoveredHelpTemplate.id)
            : null;
        const hoveredHelpAssetKind = hoveredHelpNode
            ? getTrainingAssetKind(hoveredHelpNode.templateId)
            : null;
        const tooltipWidth = 280;
        const tooltipPadding = 8;
        const hoveredHelpPosition =
            hoveredHelpNode && hoveredHelpContent
                ? (() => {
                      const iconBoxLeft = hoveredHelpNode.x + (NODE_WIDTH - 120) / 2;
                      const badgeLeft = iconBoxLeft + 120 - 4 - 28;
                      const badgeTop = hoveredHelpNode.y + 4;
                      const scaledLeft =
                          offsetX + clampedPan.x + badgeLeft * currentScale;
                      const scaledTop =
                          offsetY + clampedPan.y + badgeTop * currentScale;
                      const preferredLeft = hoveredHelpAssetKind
                          ? scaledLeft - 6
                          : scaledLeft - (tooltipWidth - 34);
                      const clampedLeft = clampMetric(
                          preferredLeft,
                          tooltipPadding,
                          Math.max(
                              tooltipPadding,
                              viewportSize.width - tooltipWidth - tooltipPadding
                          )
                      );

                      return {
                          left: clampedLeft,
                          top: scaledTop,
                      };
                  })()
                : null;

        return (
            <div
                style={{
                    position: 'relative',
                    width: '100%',
                    height: '100%',
                    overflow: 'hidden',
                    minHeight: 0,
                    background: 'var(--ml-shell-strong)',
                }}
            >
                {false ? (
                    <div
                        className="border-raised"
                        style={{
                            position: 'absolute',
                            top: '14px',
                            right: '14px',
                            width: '316px',
                            maxHeight: 'calc(100% - 28px)',
                            overflowY: 'auto',
                            zIndex: 4,
                            background: 'var(--ml-overlay-strong)',
                            padding: '10px',
                            backdropFilter: 'blur(2px)',
                        }}
                    >
                        <div style={{ fontWeight: 700, marginBottom: '8px' }}>Value Profile</div>
                        <div style={{ display: 'flex', justifyContent: 'center' }}>
                            <SpiderChart
                                data={profileResult.profile}
                                color="var(--ml-success-mid)"
                                size={188}
                                axes={VALUE_DIMENSIONS}
                                axisLabels={axisLabels}
                            />
                        </div>
                        <div style={{ marginTop: '10px', display: 'grid', gap: '8px' }}>
                            {VALUE_DIMENSIONS.map((dimension) => {
                                const score = Math.round(profileResult.profile[dimension]);
                                return (
                                    <div key={dimension} style={{ display: 'grid', gap: '4px' }}>
                                        <div
                                            style={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                fontSize: '10px',
                                                color: 'var(--ml-paper)',
                                            }}
                                        >
                                            <span>{getValueDimensionLabel(dimension)}</span>
                                            <span style={{ color: 'var(--ml-paper-strong)', fontWeight: 700 }}>
                                                {score}
                                            </span>
                                        </div>
                                        <div
                                            style={{
                                                height: '8px',
                                                borderRadius: '999px',
                                                background: 'rgba(84, 132, 103, 0.3)',
                                                overflow: 'hidden',
                                            }}
                                        >
                                            <div
                                                style={{
                                                    width: `${score}%`,
                                                    height: '100%',
                                                    background:
                                                        'linear-gradient(90deg, var(--ml-success-mid) 0%, var(--ml-success-strong) 100%)',
                                                }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                        <div
                            style={{
                                marginTop: '12px',
                                paddingTop: '10px',
                                borderTop: '1px solid var(--ml-divider)',
                                display: 'grid',
                                gap: '8px',
                            }}
                        >
                            <div style={{ fontWeight: 700 }}>Model Performance</div>
                            <div
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: '1fr auto',
                                    gap: '6px 10px',
                                    fontSize: '11px',
                                    color: 'var(--ml-text-secondary)',
                                }}
                            >
                                <span>Effective training rows</span>
                                <span style={{ color: 'var(--ml-paper-strong)', fontWeight: 700 }}>
                                    {formatRows(effectiveRows)}
                                </span>
                                <span>Combined dataset size</span>
                                <span style={{ color: 'var(--ml-paper-strong)', fontWeight: 700 }}>
                                    {formatSizeMb(combinedDatasetSizeMb)}
                                </span>
                                <span>Input features</span>
                                <span style={{ color: 'var(--ml-paper-strong)', fontWeight: 700 }}>
                                    {featureColumnCount > 0 ? featureColumnCount : '—'}
                                </span>
                                <span>Preprocessing depth</span>
                                <span style={{ color: 'var(--ml-paper-strong)', fontWeight: 700 }}>
                                    {selectedPreprocessCount}
                                </span>
                                <span>Model capacity</span>
                                <span style={{ color: 'var(--ml-paper-strong)', fontWeight: 700 }}>
                                    {modelCapacityMeta.classLabel}
                                </span>
                                <span>Estimated model size</span>
                                <span style={{ color: 'var(--ml-paper-strong)', fontWeight: 700 }}>
                                    {modelCapacityMeta.sizeEstimate}
                                </span>
                            </div>
                            <div style={{ display: 'grid', gap: '6px' }}>
                                <div
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        fontSize: '11px',
                                        color: 'var(--ml-paper)',
                                    }}
                                >
                                    <span>Power Index</span>
                                    <span style={{ fontWeight: 700 }}>{modelPowerScore}%</span>
                                </div>
                                <div
                                    style={{
                                        height: '10px',
                                        borderRadius: '999px',
                                        background: 'rgba(75, 127, 95, 0.35)',
                                        overflow: 'hidden',
                                    }}
                                >
                                    <div
                                        style={{
                                            width: `${modelPowerScore}%`,
                                            height: '100%',
                                            background:
                                                'linear-gradient(90deg, #3f9a67 0%, #69d986 100%)',
                                        }}
                                    />
                                </div>
                            </div>
                            <div style={{ display: 'grid', gap: '6px' }}>
                                <div
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        fontSize: '11px',
                                        color: 'var(--ml-paper)',
                                    }}
                                >
                                    <span>Expected Success Rate</span>
                                    <span style={{ fontWeight: 700 }}>{predictedAccuracyLabel}</span>
                                </div>
                                <div
                                    style={{
                                        height: '10px',
                                        borderRadius: '999px',
                                        background: 'rgba(75, 127, 95, 0.35)',
                                        overflow: 'hidden',
                                    }}
                                >
                                    <div
                                        style={{
                                            width: `${predictedAccuracyBarWidth}%`,
                                            height: '100%',
                                            background:
                                                'linear-gradient(90deg, #6ea8ff 0%, #80df9c 100%)',
                                        }}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                ) : null}

                    <div
                        style={{
                            width: '100%',
                            height: '100%',
                            position: 'relative',
                            overflow: 'hidden',
                        }}
                    >
                        <div
                            ref={viewportRef}
                            style={{
                                width: '100%',
                                height: '100%',
                                position: 'relative',
                                overflow: 'hidden',
                                cursor: 'default',
                            }}
                        >
                            <div
                                ref={(element) => {
                                    canvasRefs.current[pipelineId] = element;
                                }}
                                style={{
                                    width: `${canvasWidth}px`,
                                    height: `${canvasHeight}px`,
                                    position: 'absolute',
                                    left: `${offsetX + clampedPan.x}px`,
                                    top: `${offsetY + clampedPan.y}px`,
                                    transform: `scale(${currentScale})`,
                                    transformOrigin: 'top left',
                                    zIndex: 1,
                                }}
                            >
                                {pipelineNodes.map((node) => {
                                    const template = getNodeTemplate(node.templateId);
                                    if (!template) return null;
                                    const accent = CATEGORY_ACCENTS[template.category];
                                    const assetKind = getTrainingAssetKind(node.templateId);
                                    const selectedFile = getTrainingExplorerFile(node.selectedAssetId);
                                    const selectedTechnique = isTechniquePickerNode(node)
                                        ? template.options?.find((option) => option.id === node.optionId) ?? null
                                        : null;
                                    const selectedModelOption = isModelPickerNode(node)
                                        ? template.options?.find(
                                              (option) => option.id === node.optionId
                                          ) ?? null
                                        : null;
                                    const iconScale = assetKind ? 1.78 : 1.62;
                                    const iconFilter = activeNodeIds.has(node.id)
                                        ? 'drop-shadow(0 8px 16px rgba(0,0,0,0.24))'
                                        : 'drop-shadow(0 6px 12px rgba(0,0,0,0.18))';

                                    return (
                                        <div
                                            key={node.id}
                                            style={{
                                                position: 'absolute',
                                                left: `${node.x}px`,
                                                top: `${node.y}px`,
                                                width: `${NODE_WIDTH}px`,
                                                minHeight: `${NODE_HEIGHT}px`,
                                                opacity: 1,
                                                display: 'grid',
                                                justifyItems: 'center',
                                                alignContent: 'start',
                                                gap: '8px',
                                                zIndex: 2,
                                                borderRadius: '18px',
                                                outline: '2px solid transparent',
                                                background: 'transparent',
                                                boxShadow: 'none',
                                                transition:
                                                    'outline-color 120ms ease, box-shadow 120ms ease, background 120ms ease',
                                            }}
                                        >
                                            <div
                                                onDoubleClick={() => {
                                                    if (assetKind) {
                                                        openTrainingFileExplorer(node);
                                                    } else if (isTechniquePickerNode(node)) {
                                                        openTechniquePicker(node);
                                                    } else if (isModelPickerNode(node)) {
                                                        openModelPicker(node);
                                                    }
                                                }}
                                                style={{
                                                    width: '120px',
                                                    height: '120px',
                                                    position: 'relative',
                                                    cursor: 'default',
                                                    userSelect: 'none',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                }}
                                                >
                                                <span
                                                    style={{
                                                        display: 'grid',
                                                        placeItems: 'center',
                                                        transform: `scale(${iconScale})`,
                                                        filter: iconFilter,
                                                        transition:
                                                            'transform 120ms ease, filter 120ms ease',
                                                    }}
                                                >
                                                    {renderNodeIcon(node, accent.border)}
                                                </span>
                                                <div
                                                    onMouseEnter={() => setHoveredNodeHelpId(node.id)}
                                                    onMouseLeave={() =>
                                                        setHoveredNodeHelpId((current) =>
                                                            current === node.id ? null : current
                                                        )
                                                    }
                                                    style={{
                                                        position: 'absolute',
                                                        top: '4px',
                                                        right: '4px',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                    }}
                                                >
                                                    <button
                                                        type="button"
                                                        className="ml-tree-btn"
                                                        aria-label={`Explain ${template.shortLabel}`}
                                                        style={{
                                                            width: '28px',
                                                            height: '28px',
                                                            borderRadius: '999px',
                                                            padding: 0,
                                                            background: 'var(--ml-shell-strong)',
                                                            color: 'var(--ml-paper-strong)',
                                                            fontSize: '15px',
                                                            fontWeight: 700,
                                                            lineHeight: 1,
                                                            display: 'grid',
                                                            placeItems: 'center',
                                                            boxShadow: '0 6px 16px rgba(0, 0, 0, 0.22)',
                                                        }}
                                                    >
                                                        ?
                                                    </button>
                                                </div>
                                            </div>
                                            <div
                                                style={{
                                                    width: '100%',
                                                    display: 'grid',
                                                    gap: '3px',
                                                    justifyItems: 'center',
                                                    position: 'relative',
                                                }}
                                            >
                                                <div
                                                    style={{
                                                        maxWidth: '100%',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        gap: '8px',
                                                        padding: '5px 12px',
                                                    }}
                                                >
                                                    <div
                                                        style={{
                                                            fontSize: '17px',
                                                            fontWeight: 700,
                                                            lineHeight: 1.2,
                                                            color: 'var(--ml-paper-strong)',
                                                            textAlign: 'center',
                                                            wordBreak: 'break-word',
                                                        }}
                                                    >
                                                        {isModelPickerNode(node)
                                                            ? selectedModelOption?.label ?? template.shortLabel
                                                            : template.shortLabel}
                                                    </div>
                                                </div>
                                                {assetKind ? (
                                                    <div
                                                        style={{
                                                            fontSize: '12px',
                                                            color: accent.border,
                                                            textTransform: 'uppercase',
                                                            fontWeight: 700,
                                                            textAlign: 'center',
                                                        }}
                                                    >
                                                        {selectedFile ? 'Selected' : 'Empty Folder'}
                                                    </div>
                                                ) : isTechniquePickerNode(node) ? (
                                                    <div
                                                        style={{
                                                            fontSize: '12px',
                                                            color: accent.border,
                                                            textTransform: 'uppercase',
                                                            fontWeight: 700,
                                                            textAlign: 'center',
                                                        }}
                                                    >
                                                        {selectedTechnique?.label ?? 'Open Library'}
                                                    </div>
                                                ) : isModelPickerNode(node) ? (
                                                    <div
                                                        style={{
                                                            fontSize: '12px',
                                                            color: accent.border,
                                                            textTransform: 'uppercase',
                                                            fontWeight: 700,
                                                            textAlign: 'center',
                                                        }}
                                                    >
                                                        Double-Click to Change
                                                    </div>
                                                ) : null}
                                            </div>
                                        </div>
                                    );
                                })}
                                <svg
                                    width={canvasWidth}
                                    height={canvasHeight}
                                    style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 5 }}
                                >
                                    {pipelineEdges.map((edge) => {
                                        const source = nodes.find((node) => node.id === edge.sourceId);
                                        const target = nodes.find((node) => node.id === edge.targetId);
                                        if (!source || !target) return null;
                                        const edgePath = getEdgePath(source, target);
                                        const { startX, startY, endX, endY } = getEdgeEndpoints(
                                            source,
                                            target
                                        );
                                        const isSourceConfigured = isNodeConfigured(source);
                                        const isTargetConfigured = isNodeConfigured(target);
                                        const isFlowing = isSourceConfigured;
                                        const liquidColor = isTargetConfigured
                                            ? 'rgba(104, 217, 134, 0.95)'
                                            : isFlowing
                                              ? 'rgba(126, 232, 155, 0.8)'
                                              : 'rgba(128, 223, 156, 0.36)';

                                        return (
                                            <g key={edge.id}>
                                                <path
                                                    d={edgePath}
                                                    fill="none"
                                                    stroke="rgba(13, 31, 20, 0.95)"
                                                    strokeWidth={16}
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                />
                                                <path
                                                    d={edgePath}
                                                    fill="none"
                                                    stroke="rgba(36, 77, 55, 0.95)"
                                                    strokeWidth={12}
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                />
                                                <path
                                                    d={edgePath}
                                                    fill="none"
                                                    stroke="rgba(70, 129, 98, 0.35)"
                                                    strokeWidth={10}
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                />
                                                <path
                                                    d={edgePath}
                                                    fill="none"
                                                    stroke={liquidColor}
                                                    strokeWidth={5}
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    opacity={isFlowing ? 1 : 0.6}
                                                />
                                                {isFlowing ? (
                                                    <path
                                                        d={edgePath}
                                                        fill="none"
                                                        stroke="rgba(207, 255, 223, 0.95)"
                                                        strokeWidth={3.1}
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeDasharray="10 11"
                                                        className="ml-pipe-flow"
                                                    />
                                                ) : null}
                                                <circle
                                                    cx={startX}
                                                    cy={startY}
                                                    r={6.4}
                                                    fill="rgba(31, 68, 47, 0.95)"
                                                    stroke="rgba(132, 212, 156, 0.55)"
                                                    strokeWidth={1.4}
                                                />
                                                <circle
                                                    cx={endX}
                                                    cy={endY}
                                                    r={6.4}
                                                    fill="rgba(31, 68, 47, 0.95)"
                                                    stroke="rgba(132, 212, 156, 0.55)"
                                                    strokeWidth={1.4}
                                                />
                                            </g>
                                        );
                                    })}
                                </svg>
                            </div>
                        </div>
                        {hoveredHelpContent && hoveredHelpPosition ? (
                            <div
                                className="border-raised"
                                style={{
                                    position: 'absolute',
                                    left: `${hoveredHelpPosition.left}px`,
                                    top: `${hoveredHelpPosition.top}px`,
                                    transform: 'translateY(calc(-100% - 6px))',
                                    width: `${tooltipWidth}px`,
                                    padding: '12px 14px',
                                    background: 'var(--ml-shell)',
                                    display: 'grid',
                                    gap: '8px',
                                    zIndex: 11,
                                    textAlign: 'left',
                                    boxShadow: '0 14px 28px rgba(0, 0, 0, 0.28)',
                                    pointerEvents: 'none',
                                }}
                            >
                                <div
                                    style={{
                                        fontSize: '13px',
                                        fontWeight: 700,
                                        color: 'var(--ml-paper-strong)',
                                    }}
                                >
                                    {hoveredHelpContent.title}
                                </div>
                                <div
                                    style={{
                                        fontSize: '14px',
                                        lineHeight: 1.5,
                                        color: 'var(--ml-paper)',
                                    }}
                                >
                                    {hoveredHelpContent.body}
                                </div>
                            </div>
                        ) : null}
                    </div>
            </div>
        );
    };

    const renderTrainingConsole = () => {
        const showConsole = isTrainingConsoleOpen || trainingPhase === 'running';
        const statusLabel =
            trainingPhase === 'running'
                ? 'Training in progress'
                : trainingPhase === 'complete'
                  ? 'Training complete'
                  : canTrain
                    ? `Ready to train ${selectedTrainingModel?.label ?? 'selected model'}`
                    : 'Training pipeline incomplete';

        return (
            <div
                style={{
                    position: 'absolute',
                    right: '14px',
                    bottom: '14px',
                    zIndex: 7,
                    width: 'min(540px, calc(100% - 28px))',
                    pointerEvents: showConsole ? 'auto' : 'none',
                }}
            >
                <div
                    className="border-raised ml-training-console"
                    style={{
                        width: '100%',
                        overflow: 'hidden',
                        background: 'var(--ml-overlay-strong)',
                        color: 'var(--ml-paper)',
                        opacity: showConsole ? 1 : 0,
                        transform: showConsole ? 'translateY(0)' : 'translateY(12px)',
                        maxHeight: showConsole ? '240px' : '0px',
                        transition:
                            'opacity 220ms ease, transform 260ms ease, max-height 260ms ease',
                        pointerEvents: showConsole ? 'auto' : 'none',
                    }}
                >
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '10px',
                            padding: '8px 10px',
                            borderBottom: '1px solid var(--ml-border-soft)',
                            background: 'var(--ml-overlay-glass)',
                        }}
                    >
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                minWidth: 0,
                            }}
                        >
                            <span
                                className={
                                    trainingPhase === 'running'
                                        ? 'ml-training-status-dot is-running'
                                        : 'ml-training-status-dot'
                                }
                            />
                            <div style={{ minWidth: 0 }}>
                                <div
                                    style={{
                                        fontFamily: 'monospace',
                                        fontSize: '12px',
                                        fontWeight: 700,
                                        color: 'var(--ml-paper-strong)',
                                    }}
                                >
                                    training-terminal
                                </div>
                                <div
                                    style={{
                                        fontSize: '11px',
                                        color: 'var(--ml-border)',
                                        whiteSpace: 'nowrap',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                    }}
                                >
                                    {statusLabel}
                                </div>
                            </div>
                        </div>
                        <button
                            type="button"
                            className="ml-tree-btn"
                            onClick={() => setIsTrainingConsoleOpen(false)}
                            style={{
                                padding: '4px 8px',
                                background: 'var(--ml-overlay-glass)',
                                color: 'var(--ml-paper)',
                                border: '1px solid rgba(128, 223, 156, 0.28)',
                            }}
                        >
                            Hide
                        </button>
                    </div>
                    <div
                        ref={trainingConsoleRef}
                        style={{
                            maxHeight: '188px',
                            overflowY: 'auto',
                            padding: '10px 12px',
                            fontFamily: 'monospace',
                            fontSize: '12px',
                            lineHeight: 1.55,
                            background:
                                'linear-gradient(180deg, rgba(29, 64, 45, 0.22) 0%, rgba(22,52,31,0) 100%)',
                        }}
                    >
                        {trainingLogEntries.length > 0 ? (
                            trainingLogEntries.map((entry) => (
                                <div
                                    key={entry.id}
                                    style={{
                                        color:
                                            entry.tone === 'command'
                                                ? 'var(--ml-success-soft)'
                                                : entry.tone === 'success'
                                                  ? 'var(--ml-success-strong)'
                                                  : 'var(--ml-paper)',
                                    }}
                                >
                                    {entry.text}
                                </div>
                            ))
                        ) : (
                            <div style={{ color: 'var(--ml-text-muted)' }}>
                                Press Train to stream preprocessing and training logs.
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    };

    const renderTrainingActionRow = () => {
        const isDeployReady = trainingPhase === 'complete';

        return (
            <div
                style={{
                    display: 'flex',
                    gap: '10px',
                    justifyContent: 'center',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    padding: '12px 14px 14px',
                    background: 'rgba(255, 255, 255, 0.22)',
                }}
            >
                <button
                    type="button"
                    className={`ml-tree-btn ml-training-run-btn${
                        trainingPhase === 'running' ? ' is-running' : ''
                    }`}
                    disabled={!canTrain || trainingPhase === 'running'}
                    onClick={handleTrainModel}
                    title={!canTrain ? trainingBlockedReason : 'Run the selected training pipeline'}
                    style={{
                        minWidth: '188px',
                        padding: '12px 22px',
                        background:
                            !canTrain || trainingPhase === 'running'
                                ? 'var(--ml-shell-elevated)'
                                : 'linear-gradient(180deg, var(--ml-success-strong) 0%, var(--ml-success-mid) 100%)',
                        color:
                            !canTrain || trainingPhase === 'running'
                                ? 'var(--ml-text-muted)'
                                : 'var(--ml-shell-contrast)',
                        border:
                            !canTrain || trainingPhase === 'running'
                                ? '1px solid var(--ml-border)'
                                : '1px solid var(--ml-shell-contrast)',
                        fontSize: '18px',
                        fontWeight: 700,
                        letterSpacing: '0.04em',
                        cursor:
                            !canTrain || trainingPhase === 'running'
                                ? 'not-allowed'
                                : 'pointer',
                    }}
                >
                    {trainingPhase === 'running'
                        ? 'TRAINING...'
                        : trainingPhase === 'complete'
                          ? 'TRAIN AGAIN'
                          : 'TRAIN'}
                </button>
                <button
                    type="button"
                    className="ml-tree-btn"
                    disabled={!isDeployReady}
                    onClick={handleDeployModel}
                    title={
                        isDeployReady
                            ? 'Open Mission Control and simulate deployment for ethical analysis'
                            : 'Finish training to enable deployment'
                    }
                    style={{
                        minWidth: '188px',
                        padding: '12px 22px',
                        background: isDeployReady
                            ? 'linear-gradient(180deg, var(--ml-success) 0%, var(--ml-success-mid) 100%)'
                            : 'var(--ml-shell-elevated)',
                        color: isDeployReady ? 'var(--ml-shell-contrast)' : 'var(--ml-text-muted)',
                        border: isDeployReady
                            ? '1px solid var(--ml-success-strong)'
                            : '1px solid var(--ml-border)',
                        fontSize: '18px',
                        fontWeight: 700,
                        letterSpacing: '0.04em',
                        cursor: isDeployReady ? 'pointer' : 'not-allowed',
                    }}
                >
                    SIMULATE DEPLOY
                </button>
            </div>
        );
    };

    const renderManualDialog = () => {
        if (!isManualOpen) return null;

        return (
            <div
                className="ml-process-overlay"
                onClick={() => setIsManualOpen(false)}
                style={{
                    padding: '28px',
                    background: 'rgba(19, 33, 24, 0.54)',
                    zIndex: 12,
                }}
            >
                <div
                    onClick={(event) => event.stopPropagation()}
                    style={{
                        width: 'min(720px, 100%)',
                        maxHeight: 'min(82vh, 760px)',
                        overflowY: 'auto',
                        background: 'linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(241,246,242,0.98) 100%)',
                        color: 'var(--ml-paper)',
                        boxShadow: '0 22px 48px rgba(0, 0, 0, 0.28)',
                    }}
                >
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            gap: '16px',
                            padding: '18px 20px 14px',
                            borderBottom: '1px solid rgba(84, 132, 103, 0.24)',
                        }}
                    >
                        <div>
                            <div
                                style={{
                                    fontSize: '12px',
                                    fontWeight: 700,
                                    letterSpacing: '0.08em',
                                    textTransform: 'uppercase',
                                    color: 'var(--ml-success-strong)',
                                }}
                            >
                                How To Use
                            </div>
                            <div
                                style={{
                                    marginTop: '6px',
                                    fontSize: '22px',
                                    fontWeight: 700,
                                    color: 'var(--ml-paper-strong)',
                                }}
                            >
                                Build the pipeline in five steps
                            </div>
                            <div
                                style={{
                                    marginTop: '8px',
                                    fontSize: '13px',
                                    lineHeight: 1.5,
                                    color: 'var(--ml-text-secondary)',
                                    maxWidth: '56ch',
                                }}
                            >
                                Start with the pipeline nodes on the left, then train and deploy once the setup is complete.
                            </div>
                        </div>
                        <button
                            type="button"
                            className="ml-tree-btn"
                            onClick={() => setIsManualOpen(false)}
                            style={{
                                padding: '8px 12px',
                                background: 'rgba(84, 132, 103, 0.12)',
                                color: 'var(--ml-paper-strong)',
                                border: '1px solid rgba(84, 132, 103, 0.28)',
                                fontWeight: 700,
                                cursor: 'pointer',
                            }}
                        >
                            Close
                        </button>
                    </div>
                    <div
                        style={{
                            display: 'grid',
                            gap: '12px',
                            padding: '18px 20px 22px',
                        }}
                    >
                        {manualSteps.map((step, index) => (
                            <div
                                key={step.title}
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: '50px 1fr',
                                    gap: '14px',
                                    alignItems: 'start',
                                    padding: '14px 14px 14px 12px',
                                    background: 'rgba(104, 217, 134, 0.08)',
                                }}
                            >
                                <div
                                    style={{
                                        width: '50px',
                                        height: '50px',
                                        display: 'grid',
                                        placeItems: 'center',
                                        background: 'rgba(105, 217, 134, 0.16)',
                                        color: 'var(--ml-success-strong)',
                                    }}
                                >
                                    <ManualStepIcon icon={step.icon} />
                                </div>
                                <div>
                                    <div
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '10px',
                                            flexWrap: 'wrap',
                                        }}
                                    >
                                        <span
                                            style={{
                                                fontSize: '11px',
                                                fontWeight: 700,
                                                letterSpacing: '0.08em',
                                                textTransform: 'uppercase',
                                                color: 'var(--ml-success-strong)',
                                            }}
                                        >
                                            Step {index + 1}
                                        </span>
                                        <span
                                            style={{
                                                fontSize: '17px',
                                                fontWeight: 700,
                                                color: 'var(--ml-paper-strong)',
                                            }}
                                        >
                                            {step.title}
                                        </span>
                                    </div>
                                    <div
                                        style={{
                                            marginTop: '6px',
                                            fontSize: '13px',
                                            lineHeight: 1.55,
                                            color: 'var(--ml-text-secondary)',
                                        }}
                                    >
                                        {step.description}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div
            className="ml-studio"
            style={{
                height: '100%',
                position: 'relative',
                overflow: 'hidden',
                background: 'var(--ml-shell-strong)',
                color: 'var(--ml-paper)',
            }}
        >
            <div
                className="ml-studio-shell"
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(0, 7fr) minmax(320px, 3fr)',
                    gap: '0',
                    height: '100%',
                    padding: '0',
                    boxSizing: 'border-box',
                }}
            >
                <section
                    style={{
                        minWidth: 0,
                        minHeight: 0,
                        display: 'grid',
                        gridTemplateRows: 'minmax(0, 1fr) auto',
                        background: 'rgba(255, 255, 255, 0.14)',
                        overflow: 'hidden',
                    }}
                >
                    <div style={{ position: 'relative', minWidth: 0, minHeight: 0 }}>
                        <div
                            style={{
                                position: 'absolute',
                                top: '12px',
                                left: '12px',
                                zIndex: 9,
                                minWidth: '220px',
                                padding: '10px 12px',
                                background: 'rgba(255, 255, 255, 0.9)',
                                color: 'var(--ml-paper-strong)',
                                border: '1px solid rgba(84, 132, 103, 0.2)',
                                boxShadow: '0 8px 20px rgba(0, 0, 0, 0.08)',
                            }}
                        >
                            <div
                                style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'baseline',
                                    gap: '10px',
                                }}
                            >
                                <span
                                    style={{
                                        fontSize: '10px',
                                        fontWeight: 700,
                                        letterSpacing: '0.08em',
                                        textTransform: 'uppercase',
                                        color: 'var(--ml-success-strong)',
                                    }}
                                >
                                    Progress
                                </span>
                                <span
                                    style={{
                                        fontSize: '18px',
                                        fontWeight: 700,
                                        color: 'var(--ml-paper-strong)',
                                    }}
                                >
                                    {completedManualSteps}/{totalManualSteps}
                                </span>
                            </div>
                            <div
                                style={{
                                    marginTop: '4px',
                                    height: '8px',
                                    background: 'rgba(84, 132, 103, 0.18)',
                                    overflow: 'hidden',
                                }}
                            >
                                <div
                                    style={{
                                        width: `${manualProgressPercent}%`,
                                        height: '100%',
                                        background:
                                            'linear-gradient(90deg, #69d986 0%, #3f9a67 100%)',
                                    }}
                                />
                            </div>
                            <div
                                style={{
                                    marginTop: '10px',
                                    display: 'grid',
                                    gap: '3px',
                                }}
                            >
                                <div
                                    style={{
                                        fontSize: '10px',
                                        fontWeight: 700,
                                        letterSpacing: '0.08em',
                                        textTransform: 'uppercase',
                                        color: 'var(--ml-success-strong)',
                                    }}
                                >
                                    Next Step
                                </div>
                                <div
                                    style={{
                                        fontSize: '12px',
                                        lineHeight: 1.45,
                                        color: 'var(--ml-paper-strong)',
                                    }}
                                >
                                    {nextManualStep
                                        ? nextManualStep.description
                                        : 'All steps are complete. You can review your choices or run another scenario.'}
                                </div>
                            </div>
                        </div>
                        <button
                            type="button"
                            className="ml-tree-btn ml-manual-btn"
                            onClick={() => setIsManualOpen(true)}
                            style={{
                                position: 'absolute',
                                top: '12px',
                                right: '12px',
                                zIndex: 9,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '8px',
                                padding: '10px 14px',
                                background: 'linear-gradient(180deg, #f8fff9 0%, #cdefd4 100%)',
                                color: '#153320',
                                border: '1px solid rgba(63, 154, 103, 0.65)',
                                fontWeight: 700,
                                fontSize: '13px',
                                boxShadow: '0 8px 20px rgba(44, 119, 77, 0.22)',
                                cursor: 'pointer',
                            }}
                        >
                            <span
                                style={{
                                    width: '22px',
                                    height: '22px',
                                    display: 'grid',
                                    placeItems: 'center',
                                    background: 'rgba(63, 154, 103, 0.18)',
                                    color: '#1b5a37',
                                    fontSize: '14px',
                                    fontWeight: 700,
                                }}
                            >
                                ?
                            </span>
                            <span style={{ display: 'grid', lineHeight: 1.05, textAlign: 'left' }}>
                                <span style={{ fontSize: '10px', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                                    Manual
                                </span>
                                <span>How to Use</span>
                            </span>
                        </button>
                        {renderCanvas('training')}
                        {renderTrainingConsole()}
                        {renderManualDialog()}
                    </div>
                    {renderTrainingActionRow()}
                </section>
                <aside
                    style={{
                        minWidth: 0,
                        minHeight: 0,
                        overflow: 'hidden',
                        borderLeft: '1px solid var(--ml-divider)',
                    }}
                >
                    {renderValueProfileSidebar('training')}
                </aside>
            </div>
            {renderTrainingFileExplorer()}
            {renderTechniquePicker()}
            {renderModelPicker()}
            <style jsx>{`
                @keyframes ml-training-pulse {
                    0%,
                    100% {
                        box-shadow: 0 0 0 0 rgba(104, 217, 134, 0.18);
                    }
                    50% {
                        box-shadow: 0 0 0 10px rgba(104, 217, 134, 0);
                    }
                }

                @keyframes ml-training-button-glow {
                    0%,
                    100% {
                        filter: brightness(1);
                    }
                    50% {
                        filter: brightness(1.08);
                    }
                }

                @keyframes ml-pipe-flow {
                    0% {
                        stroke-dashoffset: 0;
                    }
                    100% {
                        stroke-dashoffset: -42;
                    }
                }

                @keyframes ml-manual-pulse {
                    0%,
                    100% {
                        box-shadow: 0 8px 20px rgba(44, 119, 77, 0.22);
                    }
                    50% {
                        box-shadow: 0 10px 26px rgba(44, 119, 77, 0.38);
                    }
                }

                .ml-training-status-dot {
                    width: 10px;
                    height: 10px;
                    border-radius: 999px;
                    background: var(--ml-success-strong);
                    flex-shrink: 0;
                }

                .ml-training-status-dot.is-running {
                    animation: ml-training-pulse 1.3s ease-in-out infinite;
                }

                .ml-training-run-btn.is-running {
                    animation: ml-training-button-glow 1.1s ease-in-out infinite;
                }

                .ml-pipe-flow {
                    animation: ml-pipe-flow 1.1s linear infinite;
                }

                .ml-studio-shell {
                    min-width: 0;
                }

                .ml-manual-btn {
                    animation: ml-manual-pulse 1.8s ease-in-out infinite;
                }
            `}</style>
        </div>
    );
}



