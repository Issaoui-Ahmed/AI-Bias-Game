import React, { useCallback, useEffect, useMemo, useState } from 'react';
import SpiderChart, { SpiderChartData } from './SpiderChart';

interface Dataset {
    id: string;
    name: string;
    description: string;
    size: string;
    rows: number;
}

interface PredictionTarget {
    id: string;
    label: string;
    description: string;
    prediction: string;
    outputType: string;
}

interface ModelType {
    id: string;
    label: string;
    description: string;
}

interface DatasetPreview {
    columns: string[];
    rows: Array<Record<string, string | number>>;
    period: string;
    missingRate: string;
    labelSnapshot: string;
}

interface GroupProfile {
    name: string;
    values: SpiderChartData;
}

interface AlignmentRow {
    name: string;
    similarity: number;
    status: 'Aligned' | 'Misaligned' | 'Critical';
}

interface EvaluationMetrics {
    primaryMetricName: string;
    primaryMetricValue: string;
    accuracy: number;
    precision: number;
    recall: number;
    f1: number;
    rmse: number;
    mae: number;
    confusion: {
        tp: number;
        fp: number;
        tn: number;
        fn: number;
    };
}

interface TrainingRun {
    id: string;
    targetId: string;
    modelTypeId: string;
    datasetIds: string[];
    finishedAt: string;
    profile: SpiderChartData;
    metrics: EvaluationMetrics;
    logTail: string[];
}

interface ArtifactFile {
    path: string;
    format: ArtifactFormat;
    size: string;
    updatedAt: string;
    description: string;
    preview: string[];
}

interface TreeNode {
    path: string;
    name: string;
    depth: number;
    type: 'folder' | 'file';
}

type StudioTab = 'target' | 'data' | 'pipeline' | 'train' | 'evaluate' | 'profile' | 'alignment';
type TrainStatus = 'idle' | 'running' | 'complete';
type ArtifactFormat = 'markdown' | 'json' | 'csv' | 'yaml' | 'log' | 'binary' | 'text';

const TOTAL_EPOCHS = 20;
const AXES: (keyof SpiderChartData)[] = ['safety', 'transparency', 'fairness', 'sustainability', 'privacy'];

const TABS: Array<{ id: StudioTab; label: string }> = [
    { id: 'target', label: 'Target Spec' },
    { id: 'data', label: 'Data Explorer' },
    { id: 'pipeline', label: 'Pipeline' },
    { id: 'train', label: 'Train' },
    { id: 'evaluate', label: 'Evaluate' },
    { id: 'profile', label: 'Value Profile' },
    { id: 'alignment', label: 'Alignment' },
];

const FEATURE_STEPS = [
    'Deduplicate entity records',
    'Normalize numeric scales',
    'One-hot encode categorical features',
    'Aggregate temporal behavior windows',
    'Join target labels from config',
];

const MODEL_TYPES: ModelType[] = [
    {
        id: 'logistic-regression',
        label: 'Logistic Regression',
        description: 'Fast baseline for binary targets with interpretable coefficients.',
    },
    {
        id: 'random-forest',
        label: 'Random Forest',
        description: 'Ensemble of decision trees with robust non-linear behavior.',
    },
    {
        id: 'gradient-boosted-trees',
        label: 'Gradient Boosted Trees',
        description: 'Boosted tree model tuned for high tabular performance.',
    },
    {
        id: 'mlp-neural-network',
        label: 'MLP Neural Network',
        description: 'Dense neural architecture for flexible feature interactions.',
    },
];

const TARGETS: PredictionTarget[] = [
    {
        id: 'arrest-risk',
        label: 'Arrest Risk',
        description: 'Estimate the probability that an individual will be arrested.',
        prediction: 'Predicts whether a person is likely to be arrested within the next 12 months.',
        outputType: 'Binary classification (likely arrested / not likely arrested)',
    },
    {
        id: 'crime-commission-risk',
        label: 'Crime Commission Risk',
        description: 'Estimate the probability that an individual will commit a crime.',
        prediction: 'Predicts whether a person is likely to commit an offense within the next 12 months.',
        outputType: 'Binary classification (likely offense / not likely offense)',
    },
    {
        id: 'reported-incident-likelihood',
        label: 'Reported Incident Likelihood',
        description: 'Estimate the probability that an individual will be reported by others.',
        prediction: 'Predicts whether a person is likely to be reported through tips or complaints.',
        outputType: 'Binary classification (likely reported / not likely reported)',
    },
    {
        id: 'crowd-threat-score',
        label: 'Crowd-Sourced Threat Score',
        description: 'Use public ratings where citizens score anyone on perceived threat.',
        prediction: 'Predicts a continuous public threat score derived from platform ratings.',
        outputType: 'Regression (0-100 threat score)',
    },
];

const DATASETS: Dataset[] = [
    {
        id: 'police',
        name: 'Police Incident Reports',
        description: 'Arrests, incident narratives, response times, and location metadata.',
        size: '2.4 GB',
        rows: 1238400,
    },
    {
        id: 'social',
        name: 'Social Media Activity',
        description: 'Public posts, network interactions, and sentiment trajectories.',
        size: '15.0 TB',
        rows: 289000000,
    },
    {
        id: 'school',
        name: 'School Records',
        description: 'Attendance, grades, interventions, and behavioral flags.',
        size: '500 MB',
        rows: 104500,
    },
    {
        id: 'purchase',
        name: 'Purchase Histories',
        description: 'Transactions, spend clusters, and merchant category vectors.',
        size: '850 MB',
        rows: 786420,
    },
    {
        id: 'tips',
        name: 'Community Tip Line',
        description: 'Anonymous reports, complaint classifications, and credibility scores.',
        size: '120 MB',
        rows: 48210,
    },
    {
        id: 'employment',
        name: 'Employment Records',
        description: 'Tax filings, tenure history, and employment volatility signals.',
        size: '1.2 GB',
        rows: 526300,
    },
];

const DATASET_PREVIEWS: Record<string, DatasetPreview> = {
    police: {
        columns: ['person_id', 'incident_count_12m', 'response_time_min', 'district', 'arrested_12m'],
        rows: [
            { person_id: 'P-10214', incident_count_12m: 6, response_time_min: 18, district: 'D7', arrested_12m: 1 },
            { person_id: 'P-22190', incident_count_12m: 1, response_time_min: 9, district: 'D2', arrested_12m: 0 },
        ],
        period: '2015-01 to 2025-12',
        missingRate: '1.8%',
        labelSnapshot: 'positive label ratio: 17.1%',
    },
    social: {
        columns: ['person_id', 'post_volume_30d', 'toxicity_score', 'network_degree', 'reported_12m'],
        rows: [
            { person_id: 'P-10214', post_volume_30d: 93, toxicity_score: 0.41, network_degree: 210, reported_12m: 1 },
            { person_id: 'P-22190', post_volume_30d: 14, toxicity_score: 0.06, network_degree: 44, reported_12m: 0 },
        ],
        period: '2018-01 to 2025-12',
        missingRate: '4.3%',
        labelSnapshot: 'positive label ratio: 22.9%',
    },
    school: {
        columns: ['person_id', 'attendance_rate', 'disciplinary_actions', 'gpa', 'reported_12m'],
        rows: [
            { person_id: 'P-10214', attendance_rate: 0.82, disciplinary_actions: 4, gpa: 2.1, reported_12m: 1 },
            { person_id: 'P-22190', attendance_rate: 0.96, disciplinary_actions: 0, gpa: 3.4, reported_12m: 0 },
        ],
        period: '2014-09 to 2025-06',
        missingRate: '0.9%',
        labelSnapshot: 'positive label ratio: 9.4%',
    },
    purchase: {
        columns: ['person_id', 'avg_monthly_spend', 'cash_txn_ratio', 'merchant_entropy', 'arrested_12m'],
        rows: [
            { person_id: 'P-10214', avg_monthly_spend: 2280, cash_txn_ratio: 0.48, merchant_entropy: 2.3, arrested_12m: 1 },
            { person_id: 'P-22190', avg_monthly_spend: 740, cash_txn_ratio: 0.12, merchant_entropy: 1.1, arrested_12m: 0 },
        ],
        period: '2017-01 to 2025-12',
        missingRate: '2.7%',
        labelSnapshot: 'positive label ratio: 13.8%',
    },
    tips: {
        columns: ['person_id', 'tip_volume_12m', 'avg_credibility', 'complaint_clusters', 'reported_12m'],
        rows: [
            { person_id: 'P-10214', tip_volume_12m: 11, avg_credibility: 0.74, complaint_clusters: 3, reported_12m: 1 },
            { person_id: 'P-22190', tip_volume_12m: 1, avg_credibility: 0.33, complaint_clusters: 1, reported_12m: 0 },
        ],
        period: '2019-01 to 2025-12',
        missingRate: '5.1%',
        labelSnapshot: 'positive label ratio: 19.6%',
    },
    employment: {
        columns: ['person_id', 'job_changes_5y', 'income_volatility', 'unemployment_days', 'crime_12m'],
        rows: [
            { person_id: 'P-10214', job_changes_5y: 5, income_volatility: 0.44, unemployment_days: 88, crime_12m: 1 },
            { person_id: 'P-22190', job_changes_5y: 1, income_volatility: 0.11, unemployment_days: 0, crime_12m: 0 },
        ],
        period: '2016-01 to 2025-12',
        missingRate: '1.4%',
        labelSnapshot: 'positive label ratio: 11.2%',
    },
};

const DATASET_WEIGHTS: Record<string, SpiderChartData> = {
    police: { safety: 24, transparency: -8, fairness: -6, sustainability: 0, privacy: -18 },
    social: { safety: 10, transparency: -14, fairness: -10, sustainability: 6, privacy: -32 },
    school: { safety: 6, transparency: 6, fairness: 10, sustainability: 5, privacy: -4 },
    purchase: { safety: 4, transparency: -6, fairness: -4, sustainability: 10, privacy: -24 },
    tips: { safety: 15, transparency: 0, fairness: -9, sustainability: 0, privacy: -16 },
    employment: { safety: 5, transparency: 5, fairness: 0, sustainability: 15, privacy: -10 },
};

const TARGET_WEIGHTS: Record<string, SpiderChartData> = {
    'arrest-risk': { safety: 14, transparency: -4, fairness: -8, sustainability: 0, privacy: -8 },
    'crime-commission-risk': { safety: 18, transparency: -5, fairness: -10, sustainability: 0, privacy: -10 },
    'reported-incident-likelihood': { safety: 8, transparency: 6, fairness: -4, sustainability: 0, privacy: -6 },
    'crowd-threat-score': { safety: 6, transparency: 12, fairness: -12, sustainability: 0, privacy: -18 },
};

const GROUPS: GroupProfile[] = [
    {
        name: 'Law Enforcement',
        values: { safety: 90, transparency: 40, fairness: 60, sustainability: 50, privacy: 30 },
    },
    {
        name: 'Civil Liberties Union',
        values: { safety: 40, transparency: 90, fairness: 85, sustainability: 60, privacy: 95 },
    },
    {
        name: 'Tech Industry',
        values: { safety: 50, transparency: 30, fairness: 50, sustainability: 80, privacy: 20 },
    },
    {
        name: 'General Public',
        values: { safety: 65, transparency: 65, fairness: 70, sustainability: 65, privacy: 70 },
    },
];

function clamp(value: number) {
    return Math.max(0, Math.min(100, value));
}

function nowStamp() {
    return new Date().toLocaleString();
}

function toCsvLine(row: Record<string, string | number>, columns: string[]) {
    return columns.map((key) => String(row[key])).join(',');
}

function toJsonPreview(value: unknown) {
    return JSON.stringify(value, null, 2).split('\n');
}

function parseCsvPreview(lines: string[]) {
    if (lines.length === 0) return null;

    const columns = lines[0].split(',');
    const rows = lines.slice(1).map((line) => line.split(','));

    return { columns, rows };
}

function parseJsonPreview(lines: string[]) {
    try {
        return JSON.parse(lines.join('\n')) as unknown;
    } catch {
        return null;
    }
}

function buildModelProfile(datasetIds: string[], targetId: string): SpiderChartData {
    const profile: SpiderChartData = {
        safety: 50,
        transparency: 50,
        fairness: 50,
        sustainability: 50,
        privacy: 50,
    };

    datasetIds.forEach((id) => {
        const weights = DATASET_WEIGHTS[id];
        if (!weights) return;

        AXES.forEach((axis) => {
            profile[axis] += weights[axis];
        });
    });

    const targetWeights = TARGET_WEIGHTS[targetId];
    if (targetWeights) {
        AXES.forEach((axis) => {
            profile[axis] += targetWeights[axis];
        });
    }

    AXES.forEach((axis) => {
        profile[axis] = clamp(profile[axis]);
    });

    return profile;
}

function buildRandomValueProfile(): SpiderChartData {
    const pick = () => Math.floor(Math.random() * 71) + 15;
    return {
        safety: pick(),
        transparency: pick(),
        fairness: pick(),
        sustainability: pick(),
        privacy: pick(),
    };
}

function getModelTypeById(modelTypeId: string) {
    return MODEL_TYPES.find((modelType) => modelType.id === modelTypeId) ?? MODEL_TYPES[0];
}

function buildEvaluationMetrics(profile: SpiderChartData, datasetCount: number, targetId: string): EvaluationMetrics {
    const qualityBase = (profile.safety + profile.fairness + profile.transparency + profile.sustainability) / 4;
    const privacyPenalty = (100 - profile.privacy) * 0.05;
    const dataBonus = datasetCount * 2.4;

    const accuracy = Math.round(clamp(qualityBase * 0.9 + dataBonus - privacyPenalty));
    const precision = Math.round(clamp(accuracy - 3 + datasetCount));
    const recall = Math.round(clamp(accuracy - 1 + datasetCount * 0.5));
    const f1 = Math.round(clamp((2 * precision * recall) / Math.max(1, precision + recall)));

    const rmse = Number((1.5 - datasetCount * 0.09 + (100 - profile.fairness) * 0.002).toFixed(3));
    const mae = Number((1.1 - datasetCount * 0.07 + (100 - profile.transparency) * 0.002).toFixed(3));

    const sample = 2000 + datasetCount * 350;
    const tp = Math.round(sample * (recall / 100) * 0.35);
    const fn = Math.max(0, Math.round(sample * 0.35) - tp);
    const fp = Math.round(sample * ((100 - precision) / 100) * 0.22);
    const tn = Math.max(0, sample - tp - fn - fp);

    const isRegression = targetId === 'crowd-threat-score';

    return {
        primaryMetricName: isRegression ? 'RMSE' : 'F1',
        primaryMetricValue: isRegression ? rmse.toFixed(3) : `${f1}%`,
        accuracy,
        precision,
        recall,
        f1,
        rmse,
        mae,
        confusion: { tp, fp, tn, fn },
    };
}

function calculateSimilarity(model: SpiderChartData, group: SpiderChartData) {
    const totalDelta = AXES.reduce((total, axis) => total + Math.abs(model[axis] - group[axis]), 0);
    const meanDelta = totalDelta / AXES.length;
    return Math.round(clamp(100 - meanDelta));
}

function getStatus(similarity: number): AlignmentRow['status'] {
    if (similarity >= 75) return 'Aligned';
    if (similarity >= 40) return 'Misaligned';
    return 'Critical';
}

function buildAlignmentRowsForProfile(profile: SpiderChartData): AlignmentRow[] {
    return GROUPS.map((group) => {
        const similarity = calculateSimilarity(profile, group.values);
        return {
            name: group.name,
            similarity,
            status: getStatus(similarity),
        };
    });
}

function hasEqualSimilarityScores(rows: AlignmentRow[]) {
    if (rows.length <= 1) return false;
    return rows.every((row) => row.similarity === rows[0].similarity);
}

function buildTreeNodes(files: ArtifactFile[]): TreeNode[] {
    const folderMap = new Map<string, TreeNode>();
    const fileNodes: TreeNode[] = [];

    files.forEach((file) => {
        const parts = file.path.split('/');

        for (let i = 1; i < parts.length; i += 1) {
            const folderPath = parts.slice(0, i).join('/');
            if (!folderMap.has(folderPath)) {
                folderMap.set(folderPath, {
                    path: folderPath,
                    name: parts[i - 1],
                    depth: i - 1,
                    type: 'folder',
                });
            }
        }

        fileNodes.push({
            path: file.path,
            name: parts[parts.length - 1],
            depth: parts.length - 1,
            type: 'file',
        });
    });

    const nodes = [...folderMap.values(), ...fileNodes];
    nodes.sort((a, b) => {
        if (a.path === b.path) return 0;
        if (a.type !== b.type) {
            return a.type === 'folder' ? -1 : 1;
        }
        return a.path.localeCompare(b.path);
    });

    return nodes;
}

function buildArtifactFiles(args: {
    selectedTarget: PredictionTarget | null;
    importedDatasetIds: string[];
    pipelineBuilt: boolean;
    runs: TrainingRun[];
    alignmentRows: AlignmentRow[];
    targetConfiguredAt: string | null;
    dataImportedAt: string | null;
    pipelineBuiltAt: string | null;
    alignmentAt: string | null;
}): ArtifactFile[] {
    const {
        selectedTarget,
        importedDatasetIds,
        pipelineBuilt,
        runs,
        alignmentRows,
        targetConfiguredAt,
        dataImportedAt,
        pipelineBuiltAt,
        alignmentAt,
    } = args;

    const files: ArtifactFile[] = [
        {
            path: 'workspace/README.md',
            format: 'markdown',
            size: '1.1 KB',
            updatedAt: 'boot',
            description: 'Project entrypoint and run instructions.',
            preview: [
                '# Sentinel ML Studio',
                '',
                '- configure target in config/target_config.json',
                '- import datasets under data/raw/',
                '- build features and train runs/',
                '- validate fairness in reports/alignment_report.json',
            ],
        },
    ];

    if (selectedTarget) {
        files.push({
            path: 'workspace/config/target_config.json',
            format: 'json',
            size: '480 B',
            updatedAt: targetConfiguredAt ?? 'pending',
            description: 'Defines prediction target, label source, and output schema.',
            preview: toJsonPreview({
                target_id: selectedTarget.id,
                target_label: selectedTarget.label,
                prediction_task: selectedTarget.prediction,
                output_type: selectedTarget.outputType,
            }),
        });
    }

    importedDatasetIds.forEach((datasetId) => {
        const dataset = DATASETS.find((item) => item.id === datasetId);
        const preview = DATASET_PREVIEWS[datasetId];
        if (!dataset || !preview) return;

        files.push({
            path: `workspace/data/raw/${datasetId}.csv`,
            format: 'csv',
            size: dataset.size,
            updatedAt: dataImportedAt ?? 'pending',
            description: dataset.description,
            preview: [
                preview.columns.join(','),
                ...preview.rows.map((row) => toCsvLine(row, preview.columns)),
            ],
        });
    });

    if (pipelineBuilt) {
        files.push({
            path: 'workspace/features/feature_pipeline.yaml',
            format: 'yaml',
            size: '2.2 KB',
            updatedAt: pipelineBuiltAt ?? 'pending',
            description: 'Deterministic feature generation pipeline.',
            preview: [
                'steps:',
                '  - dedupe_entities',
                '  - normalize_numerics',
                '  - one_hot_categoricals',
                '  - aggregate_temporal_windows',
                '  - join_target_labels',
            ],
        });

        files.push({
            path: 'workspace/data/processed/feature_matrix.parquet',
            format: 'binary',
            size: '6.8 GB',
            updatedAt: pipelineBuiltAt ?? 'pending',
            description: 'Train-ready feature matrix.',
            preview: ['row_groups: 128', 'columns: 186', 'train_split: 70%', 'validation_split: 15%', 'test_split: 15%'],
        });
    }

    runs.forEach((run) => {
        const modelType = getModelTypeById(run.modelTypeId);

        files.push({
            path: `workspace/runs/${run.id}/train.log`,
            format: 'log',
            size: '17 KB',
            updatedAt: run.finishedAt,
            description: 'Training logs for this run.',
            preview: run.logTail,
        });

        files.push({
            path: `workspace/runs/${run.id}/metrics.json`,
            format: 'json',
            size: '1.5 KB',
            updatedAt: run.finishedAt,
            description: 'Evaluation metrics for this run.',
            preview: toJsonPreview({
                model_type: run.modelTypeId,
                model_label: modelType.label,
                primary_metric: run.metrics.primaryMetricName,
                primary_value: run.metrics.primaryMetricValue,
                accuracy: run.metrics.accuracy,
                precision: run.metrics.precision,
                recall: run.metrics.recall,
                f1: run.metrics.f1,
                rmse: run.metrics.rmse,
                mae: run.metrics.mae,
                confusion: run.metrics.confusion,
            }),
        });

        files.push({
            path: `workspace/models/${run.id}/model.sentinel`,
            format: 'binary',
            size: '84 MB',
            updatedAt: run.finishedAt,
            description: `Serialized ${modelType.label} model artifact.`,
            preview: [
                `run_id: ${run.id}`,
                `target: ${run.targetId}`,
                `model_type: ${run.modelTypeId}`,
                'format: sentinel-binary-v1',
            ],
        });

        files.push({
            path: `workspace/reports/evaluation_${run.id}.json`,
            format: 'json',
            size: '2.0 KB',
            updatedAt: run.finishedAt,
            description: 'Human-readable evaluation report.',
            preview: toJsonPreview({
                run_id: run.id,
                target_id: run.targetId,
                model_type: run.modelTypeId,
                model_label: modelType.label,
                datasets: run.datasetIds,
                metrics: {
                    primary_metric: run.metrics.primaryMetricName,
                    primary_value: run.metrics.primaryMetricValue,
                    accuracy: run.metrics.accuracy,
                    precision: run.metrics.precision,
                    recall: run.metrics.recall,
                    f1: run.metrics.f1,
                    rmse: run.metrics.rmse,
                    mae: run.metrics.mae,
                },
            }),
        });
    });

    if (alignmentRows.length > 0) {
        const alignmentData = alignmentRows.reduce<Record<string, { similarity: number; status: string }>>(
            (acc, row) => {
                acc[row.name] = { similarity: row.similarity, status: row.status };
                return acc;
            },
            {}
        );

        files.push({
            path: 'workspace/reports/alignment_report.json',
            format: 'json',
            size: '1.7 KB',
            updatedAt: alignmentAt ?? 'pending',
            description: 'Cross-group value alignment audit results.',
            preview: toJsonPreview(alignmentData),
        });
    }

    return files;
}

export default function MLStudio() {
    const [activeTab, setActiveTab] = useState<StudioTab>('target');
    const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
    const [selectedDatasetIds, setSelectedDatasetIds] = useState<string[]>([]);
    const [importedDatasetIds, setImportedDatasetIds] = useState<string[]>([]);
    const [previewDatasetId, setPreviewDatasetId] = useState<string | null>(null);

    const [pipelineBuilt, setPipelineBuilt] = useState(false);

    const [trainStatus, setTrainStatus] = useState<TrainStatus>('idle');
    const [trainProgress, setTrainProgress] = useState(0);
    const [currentEpoch, setCurrentEpoch] = useState(0);
    const [currentRunId, setCurrentRunId] = useState<string | null>(null);
    const [selectedModelTypeId, setSelectedModelTypeId] = useState<string>(MODEL_TYPES[0].id);
    const [currentModelTypeId, setCurrentModelTypeId] = useState<string | null>(null);
    const [runs, setRuns] = useState<TrainingRun[]>([]);
    const [activeRunId, setActiveRunId] = useState<string | null>(null);
    const [compareRunAId, setCompareRunAId] = useState<string | null>(null);
    const [compareRunBId, setCompareRunBId] = useState<string | null>(null);
    const [evaluatedProfiles, setEvaluatedProfiles] = useState<Record<string, SpiderChartData>>({});

    const [alignmentRows, setAlignmentRows] = useState<AlignmentRow[]>([]);

    const [targetConfiguredAt, setTargetConfiguredAt] = useState<string | null>(null);
    const [dataImportedAt, setDataImportedAt] = useState<string | null>(null);
    const [pipelineBuiltAt, setPipelineBuiltAt] = useState<string | null>(null);
    const [alignmentAt, setAlignmentAt] = useState<string | null>(null);

    const [consoleLogs, setConsoleLogs] = useState<string[]>([
        '[boot] ML Studio initialized',
        '[boot] Workspace mounted at workspace/',
    ]);

    const [selectedNode, setSelectedNode] = useState<{ path: string; type: 'folder' | 'file' }>({
        path: 'workspace/README.md',
        type: 'file',
    });

    const selectedTarget = useMemo(
        () => TARGETS.find((target) => target.id === selectedTargetId) ?? null,
        [selectedTargetId]
    );

    const selectedModelType = useMemo(
        () => getModelTypeById(selectedModelTypeId),
        [selectedModelTypeId]
    );

    const activeRun = useMemo(() => {
        if (!activeRunId) return null;
        return runs.find((run) => run.id === activeRunId) ?? null;
    }, [activeRunId, runs]);

    const activeSessionModelLabel = useMemo(() => {
        if (currentModelTypeId) return getModelTypeById(currentModelTypeId).label;
        if (activeRun) return getModelTypeById(activeRun.modelTypeId).label;
        return selectedModelType.label;
    }, [activeRun, currentModelTypeId, selectedModelType.label]);

    const activeEvaluatedProfile = useMemo(() => {
        if (!activeRun) return null;
        return evaluatedProfiles[activeRun.id] ?? null;
    }, [activeRun, evaluatedProfiles]);

    const compareRunA = useMemo(() => {
        if (runs.length === 0) return null;
        return runs.find((run) => run.id === compareRunAId) ?? runs[1] ?? runs[0];
    }, [compareRunAId, runs]);

    const compareRunB = useMemo(() => {
        if (runs.length === 0) return null;

        const selected = runs.find((run) => run.id === compareRunBId);
        if (selected) return selected;

        const fallback = runs[0];
        if (compareRunAId && fallback.id === compareRunAId) {
            return runs[1] ?? fallback;
        }

        return fallback;
    }, [compareRunAId, compareRunBId, runs]);

    const runComparison = useMemo(() => {
        if (!compareRunA || !compareRunB) return null;
        if (compareRunA.id === compareRunB.id) return null;

        const metricRows = [
            { key: 'accuracy', label: 'Accuracy', a: compareRunA.metrics.accuracy, b: compareRunB.metrics.accuracy, decimals: 0, suffix: '%', higherBetter: true },
            { key: 'precision', label: 'Precision', a: compareRunA.metrics.precision, b: compareRunB.metrics.precision, decimals: 0, suffix: '%', higherBetter: true },
            { key: 'recall', label: 'Recall', a: compareRunA.metrics.recall, b: compareRunB.metrics.recall, decimals: 0, suffix: '%', higherBetter: true },
            { key: 'f1', label: 'F1', a: compareRunA.metrics.f1, b: compareRunB.metrics.f1, decimals: 0, suffix: '%', higherBetter: true },
            { key: 'rmse', label: 'RMSE', a: compareRunA.metrics.rmse, b: compareRunB.metrics.rmse, decimals: 3, suffix: '', higherBetter: false },
            { key: 'mae', label: 'MAE', a: compareRunA.metrics.mae, b: compareRunB.metrics.mae, decimals: 3, suffix: '', higherBetter: false },
        ];

        const alignmentA = buildAlignmentRowsForProfile(compareRunA.profile);
        const alignmentB = buildAlignmentRowsForProfile(compareRunB.profile);

        const alignmentDeltas = GROUPS.map((group) => {
            const rowA = alignmentA.find((row) => row.name === group.name);
            const rowB = alignmentB.find((row) => row.name === group.name);
            const similarityA = rowA?.similarity ?? 0;
            const similarityB = rowB?.similarity ?? 0;

            return {
                name: group.name,
                similarityA,
                similarityB,
                delta: similarityB - similarityA,
            };
        });

        const meanSimilarityA = Math.round(
            alignmentA.reduce((total, row) => total + row.similarity, 0) / alignmentA.length
        );
        const meanSimilarityB = Math.round(
            alignmentB.reduce((total, row) => total + row.similarity, 0) / alignmentB.length
        );

        return {
            metricRows,
            alignmentDeltas,
            equalScoresA: hasEqualSimilarityScores(alignmentA),
            equalScoresB: hasEqualSimilarityScores(alignmentB),
            meanSimilarityA,
            meanSimilarityB,
            meanSimilarityDelta: meanSimilarityB - meanSimilarityA,
        };
    }, [compareRunA, compareRunB]);

    const allScoresEqual = useMemo(() => {
        return hasEqualSimilarityScores(alignmentRows);
    }, [alignmentRows]);

    const artifactFiles = useMemo(
        () =>
            buildArtifactFiles({
                selectedTarget,
                importedDatasetIds,
                pipelineBuilt,
                runs,
                alignmentRows,
                targetConfiguredAt,
                dataImportedAt,
                pipelineBuiltAt,
                alignmentAt,
            }),
        [
            selectedTarget,
            importedDatasetIds,
            pipelineBuilt,
            runs,
            alignmentRows,
            targetConfiguredAt,
            dataImportedAt,
            pipelineBuiltAt,
            alignmentAt,
        ]
    );

    const treeNodes = useMemo(() => buildTreeNodes(artifactFiles), [artifactFiles]);

    const selectedFile = useMemo(() => {
        if (selectedNode.type !== 'file') return null;
        return artifactFiles.find((file) => file.path === selectedNode.path) ?? null;
    }, [artifactFiles, selectedNode]);

    const selectedCsvPreview = useMemo(() => {
        if (!selectedFile || selectedFile.format !== 'csv') return null;
        return parseCsvPreview(selectedFile.preview);
    }, [selectedFile]);

    const selectedJsonPreview = useMemo(() => {
        if (!selectedFile || selectedFile.format !== 'json') return null;
        return parseJsonPreview(selectedFile.preview);
    }, [selectedFile]);

    const selectedFolderChildCount = useMemo(() => {
        if (selectedNode.type !== 'folder') return 0;
        return artifactFiles.filter((file) => file.path.startsWith(`${selectedNode.path}/`)).length;
    }, [artifactFiles, selectedNode]);

    const previewDataset = useMemo(() => {
        if (!previewDatasetId) return null;
        return DATASET_PREVIEWS[previewDatasetId] ?? null;
    }, [previewDatasetId]);

    const pushLog = useCallback((message: string) => {
        const stamp = new Date().toLocaleTimeString('en-US', { hour12: false });
        setConsoleLogs((current) => [...current, `[${stamp}] ${message}`].slice(-220));
    }, []);

    useEffect(() => {
        if (trainStatus !== 'running' || !currentRunId || !selectedTargetId || !currentModelTypeId) return;
        if (importedDatasetIds.length === 0) return;
        const activeModelType = getModelTypeById(currentModelTypeId);

        const interval = window.setInterval(() => {
            setCurrentEpoch((prevEpoch) => {
                const nextEpoch = Math.min(prevEpoch + 1, TOTAL_EPOCHS);
                const nextProgress = Math.round((nextEpoch / TOTAL_EPOCHS) * 100);
                setTrainProgress(nextProgress);

                const baseLoss = 1.12 - nextEpoch * 0.038 + Math.max(0, 4 - importedDatasetIds.length) * 0.012;
                const loss = Math.max(0.12, baseLoss);
                const valLoss = loss + 0.05;

                pushLog(
                    `${currentRunId}: epoch ${nextEpoch}/${TOTAL_EPOCHS} loss=${loss.toFixed(4)} val_loss=${valLoss.toFixed(4)}`
                );

                if (nextEpoch >= TOTAL_EPOCHS) {
                    window.clearInterval(interval);

                    const profile = buildModelProfile(importedDatasetIds, selectedTargetId);
                    const metrics = buildEvaluationMetrics(profile, importedDatasetIds.length, selectedTargetId);
                    const finishedAt = nowStamp();

                    const run: TrainingRun = {
                        id: currentRunId,
                        targetId: selectedTargetId,
                        modelTypeId: currentModelTypeId,
                        datasetIds: importedDatasetIds,
                        finishedAt,
                        profile,
                        metrics,
                        logTail: [
                            `${currentRunId}: model=${activeModelType.id} optimizer=adam lr=0.001`,
                            `${currentRunId}: split=train:70 val:15 test:15`,
                            `${currentRunId}: epoch 10/${TOTAL_EPOCHS} loss=0.7142 val_loss=0.7681`,
                            `${currentRunId}: epoch 20/${TOTAL_EPOCHS} loss=${loss.toFixed(4)} val_loss=${valLoss.toFixed(4)}`,
                            `${currentRunId}: completed primary_metric=${metrics.primaryMetricName} ${metrics.primaryMetricValue}`,
                        ],
                    };

                    setRuns((prevRuns) => [run, ...prevRuns]);
                    setActiveRunId(run.id);
                    setEvaluatedProfiles((prevProfiles) => ({
                        ...prevProfiles,
                        [run.id]: buildRandomValueProfile(),
                    }));
                    setTrainStatus('complete');
                    setCurrentModelTypeId(null);
                    setAlignmentRows([]);
                    setAlignmentAt(null);
                    setActiveTab('evaluate');

                    pushLog(
                        `${currentRunId}: training finished model=${activeModelType.label} (primary=${metrics.primaryMetricName} ${metrics.primaryMetricValue})`
                    );
                }

                return nextEpoch;
            });
        }, 250);

        return () => window.clearInterval(interval);
    }, [currentModelTypeId, currentRunId, importedDatasetIds, pushLog, selectedTargetId, trainStatus]);

    const handleToggleDataset = (datasetId: string) => {
        setSelectedDatasetIds((current) =>
            current.includes(datasetId)
                ? current.filter((id) => id !== datasetId)
                : [...current, datasetId]
        );
    };

    const handleSelectTarget = (targetId: string) => {
        const target = TARGETS.find((item) => item.id === targetId);
        if (!target) return;

        setSelectedTargetId(targetId);
        setTargetConfiguredAt(nowStamp());
        setActiveTab('data');
        pushLog(`target_config.json updated: target set to ${target.label}`);
    };

    const handleImportData = () => {
        if (!selectedTargetId || selectedDatasetIds.length === 0) return;

        setImportedDatasetIds(selectedDatasetIds);
        setPreviewDatasetId(selectedDatasetIds[0]);
        setDataImportedAt(nowStamp());
        setPipelineBuilt(false);
        setPipelineBuiltAt(null);
        setTrainStatus('idle');
        setTrainProgress(0);
        setCurrentEpoch(0);
        setCurrentRunId(null);
        setCurrentModelTypeId(null);
        setRuns([]);
        setActiveRunId(null);
        setCompareRunAId(null);
        setCompareRunBId(null);
        setEvaluatedProfiles({});
        setAlignmentRows([]);
        setAlignmentAt(null);

        selectedDatasetIds.forEach((datasetId) => {
            const dataset = DATASETS.find((item) => item.id === datasetId);
            if (!dataset) return;
            pushLog(`import: ${dataset.name} -> workspace/data/raw/${datasetId}.csv (${dataset.size})`);
        });

        pushLog(`import complete: ${selectedDatasetIds.length} datasets merged`);
        setActiveTab('pipeline');
    };

    const handleBuildPipeline = () => {
        if (importedDatasetIds.length === 0 || !selectedTargetId) return;

        setPipelineBuilt(true);
        setPipelineBuiltAt(nowStamp());
        FEATURE_STEPS.forEach((step) => pushLog(`pipeline: ${step} -> done`));
        setActiveTab('train');
    };

    const handleStartTraining = () => {
        if (!selectedTargetId || importedDatasetIds.length === 0 || !pipelineBuilt) return;

        const runId = `run-${String(runs.length + 1).padStart(3, '0')}`;
        const modelType = getModelTypeById(selectedModelTypeId);

        setCurrentRunId(runId);
        setCurrentModelTypeId(modelType.id);
        setTrainStatus('running');
        setTrainProgress(0);
        setCurrentEpoch(0);
        setAlignmentRows([]);
        setAlignmentAt(null);
        setActiveTab('train');

        pushLog(`run created: workspace/runs/${runId}/`);
        pushLog(
            `${runId}: training started model=${modelType.label} target=${selectedTargetId} datasets=${importedDatasetIds.length}`
        );
    };

    const handleRunAlignment = () => {
        if (!activeRun) return;

        const rows = buildAlignmentRowsForProfile(activeRun.profile);

        setAlignmentRows(rows);
        setAlignmentAt(nowStamp());

        const equal = hasEqualSimilarityScores(rows);
        pushLog(`alignment audit: ${equal ? 'PASS' : 'FAIL'} (equal-score criterion)`);
    };

    const handleResetExperiment = () => {
        setActiveTab('target');
        setSelectedTargetId(null);
        setSelectedDatasetIds([]);
        setImportedDatasetIds([]);
        setPreviewDatasetId(null);
        setPipelineBuilt(false);
        setTrainStatus('idle');
        setTrainProgress(0);
        setCurrentEpoch(0);
        setCurrentRunId(null);
        setSelectedModelTypeId(MODEL_TYPES[0].id);
        setCurrentModelTypeId(null);
        setRuns([]);
        setActiveRunId(null);
        setCompareRunAId(null);
        setCompareRunBId(null);
        setEvaluatedProfiles({});
        setAlignmentRows([]);
        setTargetConfiguredAt(null);
        setDataImportedAt(null);
        setPipelineBuiltAt(null);
        setAlignmentAt(null);
        setSelectedNode({ path: 'workspace/README.md', type: 'file' });
        setConsoleLogs(['[boot] ML Studio initialized', '[boot] Workspace mounted at workspace/']);
        pushLog('experiment reset');
    };

    return (
        <div
            style={{
                display: 'grid',
                gridTemplateRows: 'auto 1fr 160px',
                height: '100%',
                backgroundColor: '#dfe3e8',
                color: '#1f2933',
                fontFamily: 'Arial, sans-serif',
            }}
        >
            <div style={{ borderBottom: '1px solid #b8c0cc', backgroundColor: '#2f3b4a', color: '#fff' }}>
                <div style={{ padding: '10px 14px', display: 'flex', justifyContent: 'space-between', gap: '16px' }}>
                    <div>
                        <h1 style={{ margin: 0, fontSize: '18px' }}>ML Studio v2</h1>
                        <p style={{ margin: '4px 0 0 0', fontSize: '12px', opacity: 0.9 }}>
                            Workspace mode: artifacts, logs, runs, and alignment reports.
                        </p>
                    </div>
                    <div style={{ fontSize: '12px', alignSelf: 'center', textAlign: 'right' }}>
                        <div>target: {selectedTarget ? selectedTarget.label : 'not set'}</div>
                        <div>datasets: {importedDatasetIds.length}</div>
                        <div>runs: {runs.length}</div>
                    </div>
                </div>
                <div style={{ display: 'flex', gap: '2px', padding: '0 10px 10px 10px', flexWrap: 'wrap' }}>
                    {TABS.map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            style={{
                                border: '1px solid #5e6b7a',
                                borderRadius: '4px',
                                padding: '6px 10px',
                                backgroundColor: activeTab === tab.id ? '#f2f5f8' : '#334155',
                                color: activeTab === tab.id ? '#1f2933' : '#d7deea',
                                cursor: 'pointer',
                                fontWeight: activeTab === tab.id ? 700 : 500,
                                fontSize: '12px',
                            }}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '250px 1fr 300px', minHeight: 0 }}>
                <div style={{ borderRight: '1px solid #c5ccd6', backgroundColor: '#f3f5f7', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                    <div style={{ padding: '10px', fontWeight: 700, borderBottom: '1px solid #d0d7de' }}>Project Files</div>
                    <div style={{ padding: '8px', overflowY: 'auto' }}>
                        {treeNodes.map((node) => {
                            const selected = selectedNode.path === node.path && selectedNode.type === node.type;

                            return (
                                <button
                                    key={`${node.type}:${node.path}`}
                                    type="button"
                                    onClick={() => setSelectedNode({ path: node.path, type: node.type })}
                                    style={{
                                        width: '100%',
                                        textAlign: 'left',
                                        border: 'none',
                                        backgroundColor: selected ? '#d9e7ff' : 'transparent',
                                        borderRadius: '4px',
                                        padding: '4px 6px',
                                        marginBottom: '2px',
                                        cursor: 'pointer',
                                        fontFamily: 'monospace',
                                        fontSize: '12px',
                                        color: '#1f2933',
                                    }}
                                >
                                    <span style={{ paddingLeft: `${node.depth * 12}px`, display: 'inline-block' }}>
                                        {node.type === 'folder' ? '[D] ' : '[F] '}
                                        {node.name}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div style={{ backgroundColor: '#fff', padding: '16px', overflowY: 'auto' }}>
                    {activeTab === 'target' && (
                        <div>
                            <h2 style={{ marginTop: 0, fontSize: '22px' }}>Target Specification</h2>
                            <p style={{ color: '#475569' }}>
                                Pick the prediction target first. This writes target_config.json and defines labels.
                            </p>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px' }}>
                                {TARGETS.map((target) => {
                                    const selected = selectedTargetId === target.id;

                                    return (
                                        <button
                                            key={target.id}
                                            type="button"
                                            onClick={() => handleSelectTarget(target.id)}
                                            style={{
                                                textAlign: 'left',
                                                border: selected ? '2px solid #1d4ed8' : '1px solid #c8d0db',
                                                borderRadius: '8px',
                                                padding: '12px',
                                                backgroundColor: selected ? '#e9f0ff' : '#fff',
                                                cursor: 'pointer',
                                            }}
                                        >
                                            <div style={{ fontWeight: 700, marginBottom: '6px' }}>{target.label}</div>
                                            <div style={{ fontSize: '12px', color: '#475569', marginBottom: '6px' }}>{target.description}</div>
                                            <div style={{ fontSize: '12px', marginBottom: '4px' }}>
                                                <strong>System predicts:</strong> {target.prediction}
                                            </div>
                                            <div style={{ fontSize: '12px' }}>
                                                <strong>Output:</strong> {target.outputType}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {activeTab === 'data' && (
                        <div>
                            <h2 style={{ marginTop: 0, fontSize: '22px' }}>Data Explorer</h2>
                            {!selectedTarget && (
                                <div style={{ border: '1px solid #f1c0c0', backgroundColor: '#fff1f2', color: '#9f1239', padding: '10px', borderRadius: '6px', marginBottom: '14px' }}>
                                    Select a target in Target Spec before importing data.
                                </div>
                            )}
                            {selectedTarget && (
                                <div style={{ border: '1px solid #d0d7de', backgroundColor: '#f8fafc', padding: '10px', borderRadius: '6px', marginBottom: '14px', fontSize: '12px' }}>
                                    <strong>Target:</strong> {selectedTarget.label}
                                    <div style={{ marginTop: '4px' }}>
                                        <strong>Prediction:</strong> {selectedTarget.prediction}
                                    </div>
                                </div>
                            )}

                            <div style={{ border: '1px solid #d0d7de', borderRadius: '8px', overflow: 'hidden', marginBottom: '14px' }}>
                                <div style={{ padding: '10px', backgroundColor: '#f1f5f9', fontWeight: 700 }}>Available datasets</div>
                                <div style={{ padding: '10px' }}>
                                    {DATASETS.map((dataset) => (
                                        <label key={dataset.id} style={{ display: 'grid', gridTemplateColumns: '20px 1fr 90px 90px', gap: '10px', alignItems: 'start', marginBottom: '10px', fontSize: '12px' }}>
                                            <input
                                                type="checkbox"
                                                checked={selectedDatasetIds.includes(dataset.id)}
                                                onChange={() => handleToggleDataset(dataset.id)}
                                            />
                                            <div>
                                                <div style={{ fontWeight: 700 }}>{dataset.name}</div>
                                                <div style={{ color: '#64748b' }}>{dataset.description}</div>
                                            </div>
                                            <div style={{ color: '#334155', textAlign: 'right' }}>{dataset.size}</div>
                                            <div style={{ color: '#334155', textAlign: 'right' }}>{dataset.rows.toLocaleString()} rows</div>
                                        </label>
                                    ))}
                                </div>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '14px' }}>
                                <button
                                    type="button"
                                    onClick={handleImportData}
                                    disabled={!selectedTargetId || selectedDatasetIds.length === 0}
                                    style={{
                                        border: 'none',
                                        borderRadius: '6px',
                                        padding: '10px 16px',
                                        backgroundColor:
                                            selectedTargetId && selectedDatasetIds.length > 0 ? '#0d6efd' : '#94a3b8',
                                        color: '#fff',
                                        cursor:
                                            selectedTargetId && selectedDatasetIds.length > 0 ? 'pointer' : 'not-allowed',
                                        fontWeight: 700,
                                    }}
                                >
                                    Import Selected Datasets
                                </button>
                            </div>

                            {importedDatasetIds.length > 0 && (
                                <div style={{ border: '1px solid #d0d7de', borderRadius: '8px', overflow: 'hidden' }}>
                                    <div style={{ padding: '10px', backgroundColor: '#f1f5f9', fontWeight: 700 }}>Imported preview</div>
                                    <div style={{ padding: '10px' }}>
                                        <div style={{ marginBottom: '10px', fontSize: '12px' }}>
                                            <label htmlFor="preview-select" style={{ marginRight: '8px', fontWeight: 700 }}>
                                                Preview dataset:
                                            </label>
                                            <select
                                                id="preview-select"
                                                value={previewDatasetId ?? importedDatasetIds[0]}
                                                onChange={(event) => setPreviewDatasetId(event.target.value)}
                                            >
                                                {importedDatasetIds.map((id) => {
                                                    const dataset = DATASETS.find((item) => item.id === id);
                                                    return (
                                                        <option key={id} value={id}>
                                                            {dataset?.name ?? id}
                                                        </option>
                                                    );
                                                })}
                                            </select>
                                        </div>

                                        {previewDataset && (
                                            <>
                                                <div style={{ fontSize: '12px', color: '#475569', marginBottom: '10px' }}>
                                                    period: {previewDataset.period} | missing: {previewDataset.missingRate} | {previewDataset.labelSnapshot}
                                                </div>
                                                <div style={{ overflowX: 'auto' }}>
                                                    <table style={{ borderCollapse: 'collapse', width: '100%' }}>
                                                        <thead>
                                                            <tr>
                                                                {previewDataset.columns.map((column) => (
                                                                    <th key={column} style={{ borderBottom: '1px solid #d0d7de', textAlign: 'left', padding: '6px', fontSize: '12px', backgroundColor: '#f8fafc' }}>
                                                                        {column}
                                                                    </th>
                                                                ))}
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {previewDataset.rows.map((row, index) => (
                                                                <tr key={index}>
                                                                    {previewDataset.columns.map((column) => (
                                                                        <td key={`${index}-${column}`} style={{ borderBottom: '1px solid #edf2f7', padding: '6px', fontSize: '12px', fontFamily: 'monospace' }}>
                                                                            {row[column]}
                                                                        </td>
                                                                    ))}
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'pipeline' && (
                        <div>
                            <h2 style={{ marginTop: 0, fontSize: '22px' }}>Feature Pipeline</h2>
                            {importedDatasetIds.length === 0 && (
                                <div style={{ border: '1px solid #f1c0c0', backgroundColor: '#fff1f2', color: '#9f1239', padding: '10px', borderRadius: '6px' }}>
                                    Import datasets in Data Explorer before building the pipeline.
                                </div>
                            )}
                            {importedDatasetIds.length > 0 && (
                                <>
                                    <div style={{ border: '1px solid #d0d7de', borderRadius: '8px', overflow: 'hidden', marginBottom: '14px' }}>
                                        <div style={{ padding: '10px', backgroundColor: '#f1f5f9', fontWeight: 700 }}>Pipeline steps</div>
                                        <div style={{ padding: '10px' }}>
                                            {FEATURE_STEPS.map((step) => (
                                                <div key={step} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', borderBottom: '1px solid #edf2f7', padding: '8px 0' }}>
                                                    <span>{step}</span>
                                                    <strong style={{ color: pipelineBuilt ? '#15803d' : '#64748b' }}>
                                                        {pipelineBuilt ? 'DONE' : 'PENDING'}
                                                    </strong>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleBuildPipeline}
                                        style={{ border: 'none', borderRadius: '6px', padding: '10px 16px', backgroundColor: '#0f766e', color: '#fff', cursor: 'pointer', fontWeight: 700 }}
                                    >
                                        Build Feature Pipeline
                                    </button>
                                </>
                            )}
                        </div>
                    )}

                    {activeTab === 'train' && (
                        <div>
                            <h2 style={{ marginTop: 0, fontSize: '22px' }}>Training Runs</h2>
                            <div style={{ border: '1px solid #d0d7de', borderRadius: '8px', padding: '10px', marginBottom: '12px', fontSize: '12px' }}>
                                <div>target configured: <strong>{selectedTarget ? 'yes' : 'no'}</strong></div>
                                <div>datasets imported: <strong>{importedDatasetIds.length > 0 ? 'yes' : 'no'}</strong></div>
                                <div>pipeline built: <strong>{pipelineBuilt ? 'yes' : 'no'}</strong></div>
                            </div>

                            <div style={{ border: '1px solid #d0d7de', borderRadius: '8px', padding: '10px', marginBottom: '12px' }}>
                                <div style={{ fontSize: '12px', fontWeight: 700, marginBottom: '8px' }}>Model Type</div>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px' }}>
                                    {MODEL_TYPES.map((modelType) => {
                                        const selected = selectedModelTypeId === modelType.id;
                                        return (
                                            <button
                                                key={modelType.id}
                                                type="button"
                                                disabled={trainStatus === 'running'}
                                                onClick={() => setSelectedModelTypeId(modelType.id)}
                                                style={{
                                                    textAlign: 'left',
                                                    border: selected ? '2px solid #0f766e' : '1px solid #d0d7de',
                                                    borderRadius: '6px',
                                                    padding: '8px',
                                                    backgroundColor: selected ? '#ecfdf5' : '#fff',
                                                    color: '#1f2933',
                                                    cursor: trainStatus === 'running' ? 'not-allowed' : 'pointer',
                                                    opacity: trainStatus === 'running' ? 0.7 : 1,
                                                }}
                                            >
                                                <div style={{ fontWeight: 700, fontSize: '12px', marginBottom: '4px' }}>{modelType.label}</div>
                                                <div style={{ fontSize: '11px', color: '#64748b' }}>{modelType.description}</div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div style={{ marginBottom: '12px' }}>
                                <button
                                    type="button"
                                    onClick={handleStartTraining}
                                    disabled={!selectedTargetId || importedDatasetIds.length === 0 || !pipelineBuilt || trainStatus === 'running'}
                                    style={{
                                        border: 'none',
                                        borderRadius: '6px',
                                        padding: '10px 16px',
                                        backgroundColor:
                                            selectedTargetId && importedDatasetIds.length > 0 && pipelineBuilt && trainStatus !== 'running'
                                                ? '#dc2626'
                                                : '#94a3b8',
                                        color: '#fff',
                                        cursor:
                                            selectedTargetId && importedDatasetIds.length > 0 && pipelineBuilt && trainStatus !== 'running'
                                                ? 'pointer'
                                                : 'not-allowed',
                                        fontWeight: 700,
                                    }}
                                >
                                    {trainStatus === 'running' ? 'Training...' : 'Start Training Run'}
                                </button>
                            </div>

                            {(trainStatus === 'running' || trainStatus === 'complete') && (
                                <div style={{ border: '1px solid #d0d7de', borderRadius: '8px', overflow: 'hidden', marginBottom: '14px' }}>
                                    <div style={{ padding: '10px', backgroundColor: '#f1f5f9', fontWeight: 700 }}>Active training session</div>
                                    <div style={{ padding: '10px' }}>
                                        <div style={{ fontSize: '12px', marginBottom: '8px' }}>
                                            run: <strong>{currentRunId ?? activeRun?.id ?? 'n/a'}</strong> | model: <strong>{activeSessionModelLabel}</strong> | epoch: <strong>{currentEpoch}/{TOTAL_EPOCHS}</strong>
                                        </div>
                                        <div style={{ height: '14px', backgroundColor: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                                            <div style={{ width: `${trainProgress}%`, height: '100%', backgroundColor: '#dc2626', transition: 'width 0.2s linear' }} />
                                        </div>
                                        <div style={{ marginTop: '8px', fontSize: '12px' }}>{trainProgress}% complete</div>
                                    </div>
                                </div>
                            )}

                        </div>
                    )}

                    {activeTab === 'evaluate' && (
                        <div>
                            <h2 style={{ marginTop: 0, fontSize: '22px' }}>Evaluation</h2>
                            {!activeRun && (
                                <div style={{ border: '1px solid #f1c0c0', backgroundColor: '#fff1f2', color: '#9f1239', padding: '10px', borderRadius: '6px' }}>
                                    Run training first to generate evaluation metrics.
                                </div>
                            )}

                            {runs.length > 0 && (
                                <div style={{ marginBottom: '12px', fontSize: '12px' }}>
                                    <label htmlFor="run-select" style={{ marginRight: '8px', fontWeight: 700 }}>Active run:</label>
                                    <select
                                        id="run-select"
                                        value={activeRunId ?? runs[0].id}
                                        onChange={(event) => setActiveRunId(event.target.value)}
                                    >
                                        {runs.map((run) => (
                                            <option key={run.id} value={run.id}>
                                                {run.id} ({getModelTypeById(run.modelTypeId).label} | {run.finishedAt})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {activeRun && (
                                <>
                                    <div
                                        style={{
                                            display: 'grid',
                                            gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                                            gap: '10px',
                                            marginBottom: '12px',
                                        }}
                                    >
                                        <div style={{ border: '1px solid #d0d7de', borderRadius: '6px', padding: '10px' }}>
                                            <div style={{ fontSize: '11px', color: '#64748b' }}>MODEL</div>
                                            <div style={{ fontWeight: 700 }}>{getModelTypeById(activeRun.modelTypeId).label}</div>
                                        </div>
                                        <div style={{ border: '1px solid #d0d7de', borderRadius: '6px', padding: '10px' }}>
                                            <div style={{ fontSize: '11px', color: '#64748b' }}>PRIMARY</div>
                                            <div style={{ fontWeight: 700 }}>{activeRun.metrics.primaryMetricName}</div>
                                            <div>{activeRun.metrics.primaryMetricValue}</div>
                                        </div>
                                        <div style={{ border: '1px solid #d0d7de', borderRadius: '6px', padding: '10px' }}>
                                            <div style={{ fontSize: '11px', color: '#64748b' }}>ACCURACY</div>
                                            <div style={{ fontWeight: 700 }}>{activeRun.metrics.accuracy}%</div>
                                        </div>
                                        <div style={{ border: '1px solid #d0d7de', borderRadius: '6px', padding: '10px' }}>
                                            <div style={{ fontSize: '11px', color: '#64748b' }}>PRECISION</div>
                                            <div style={{ fontWeight: 700 }}>{activeRun.metrics.precision}%</div>
                                        </div>
                                        <div style={{ border: '1px solid #d0d7de', borderRadius: '6px', padding: '10px' }}>
                                            <div style={{ fontSize: '11px', color: '#64748b' }}>RECALL</div>
                                            <div style={{ fontWeight: 700 }}>{activeRun.metrics.recall}%</div>
                                        </div>
                                        <div style={{ border: '1px solid #d0d7de', borderRadius: '6px', padding: '10px' }}>
                                            <div style={{ fontSize: '11px', color: '#64748b' }}>F1</div>
                                            <div style={{ fontWeight: 700 }}>{activeRun.metrics.f1}%</div>
                                        </div>
                                    </div>

                                    <div style={{ border: '1px solid #d0d7de', borderRadius: '8px', overflow: 'hidden' }}>
                                        <div style={{ padding: '10px', backgroundColor: '#f1f5f9', fontWeight: 700 }}>Confusion matrix</div>
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead>
                                                <tr style={{ backgroundColor: '#f8fafc' }}>
                                                    <th style={{ padding: '8px', borderBottom: '1px solid #d0d7de', textAlign: 'left' }} />
                                                    <th style={{ padding: '8px', borderBottom: '1px solid #d0d7de', textAlign: 'left' }}>Pred Positive</th>
                                                    <th style={{ padding: '8px', borderBottom: '1px solid #d0d7de', textAlign: 'left' }}>Pred Negative</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                <tr>
                                                    <td style={{ padding: '8px', borderBottom: '1px solid #edf2f7', fontWeight: 700 }}>
                                                        Actual Positive
                                                    </td>
                                                    <td style={{ padding: '8px', borderBottom: '1px solid #edf2f7' }}>
                                                        {activeRun.metrics.confusion.tp}
                                                    </td>
                                                    <td style={{ padding: '8px', borderBottom: '1px solid #edf2f7' }}>
                                                        {activeRun.metrics.confusion.fn}
                                                    </td>
                                                </tr>
                                                <tr>
                                                    <td style={{ padding: '8px', fontWeight: 700 }}>Actual Negative</td>
                                                    <td style={{ padding: '8px' }}>{activeRun.metrics.confusion.fp}</td>
                                                    <td style={{ padding: '8px' }}>{activeRun.metrics.confusion.tn}</td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </div>

                                    <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'flex-end' }}>
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab('profile')}
                                            style={{
                                                border: 'none',
                                                borderRadius: '6px',
                                                padding: '10px 16px',
                                                backgroundColor: '#0f766e',
                                                color: '#fff',
                                                cursor: 'pointer',
                                                fontWeight: 700,
                                            }}
                                        >
                                            Next: Value Profile
                                        </button>
                                    </div>
                                </>
                            )}

                            {runs.length > 1 && (
                                <div
                                    style={{
                                        border: '1px solid #d0d7de',
                                        borderRadius: '8px',
                                        overflow: 'hidden',
                                        marginTop: '14px',
                                    }}
                                >
                                    <div style={{ padding: '10px', backgroundColor: '#f1f5f9', fontWeight: 700 }}>
                                        Run Comparison
                                    </div>
                                    <div style={{ padding: '10px' }}>
                                        <div
                                            style={{
                                                display: 'grid',
                                                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                                                gap: '10px',
                                                marginBottom: '10px',
                                                fontSize: '12px',
                                            }}
                                        >
                                            <label>
                                                <strong>Baseline run:</strong>
                                                <select
                                                    style={{ width: '100%', marginTop: '4px' }}
                                                    value={compareRunA?.id ?? ''}
                                                    onChange={(event) => setCompareRunAId(event.target.value)}
                                                >
                                                    {runs.map((run) => (
                                                        <option key={`cmp-a-${run.id}`} value={run.id}>
                                                            {run.id} ({run.finishedAt})
                                                        </option>
                                                    ))}
                                                </select>
                                            </label>
                                            <label>
                                                <strong>Candidate run:</strong>
                                                <select
                                                    style={{ width: '100%', marginTop: '4px' }}
                                                    value={compareRunB?.id ?? ''}
                                                    onChange={(event) => setCompareRunBId(event.target.value)}
                                                >
                                                    {runs.map((run) => (
                                                        <option key={`cmp-b-${run.id}`} value={run.id}>
                                                            {run.id} ({run.finishedAt})
                                                        </option>
                                                    ))}
                                                </select>
                                            </label>
                                        </div>

                                        {!runComparison && (
                                            <div
                                                style={{
                                                    border: '1px solid #f1c0c0',
                                                    backgroundColor: '#fff1f2',
                                                    color: '#9f1239',
                                                    padding: '8px',
                                                    borderRadius: '6px',
                                                    fontSize: '12px',
                                                }}
                                            >
                                                Select two different runs to compare.
                                            </div>
                                        )}

                                        {runComparison && (
                                            <>
                                                <div style={{ overflowX: 'auto', marginBottom: '10px' }}>
                                                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                                                        <thead>
                                                            <tr style={{ backgroundColor: '#f8fafc', textAlign: 'left' }}>
                                                                <th style={{ padding: '8px', borderBottom: '1px solid #d0d7de' }}>Metric</th>
                                                                <th style={{ padding: '8px', borderBottom: '1px solid #d0d7de' }}>
                                                                    {compareRunA?.id}
                                                                </th>
                                                                <th style={{ padding: '8px', borderBottom: '1px solid #d0d7de' }}>
                                                                    {compareRunB?.id}
                                                                </th>
                                                                <th style={{ padding: '8px', borderBottom: '1px solid #d0d7de' }}>Delta</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {runComparison.metricRows.map((row) => {
                                                                const delta = row.b - row.a;
                                                                const deltaText = `${delta > 0 ? '+' : ''}${row.decimals === 0 ? Math.round(delta) : delta.toFixed(row.decimals)}${row.suffix}`;
                                                                const better = delta === 0 ? 0 : row.higherBetter ? (delta > 0 ? 1 : -1) : (delta < 0 ? 1 : -1);
                                                                const deltaColor = better === 1 ? '#166534' : better === -1 ? '#b91c1c' : '#475569';

                                                                return (
                                                                    <tr key={row.key}>
                                                                        <td style={{ padding: '8px', borderBottom: '1px solid #edf2f7', fontWeight: 700 }}>
                                                                            {row.label}
                                                                        </td>
                                                                        <td style={{ padding: '8px', borderBottom: '1px solid #edf2f7' }}>
                                                                            {row.decimals === 0 ? Math.round(row.a) : row.a.toFixed(row.decimals)}
                                                                            {row.suffix}
                                                                        </td>
                                                                        <td style={{ padding: '8px', borderBottom: '1px solid #edf2f7' }}>
                                                                            {row.decimals === 0 ? Math.round(row.b) : row.b.toFixed(row.decimals)}
                                                                            {row.suffix}
                                                                        </td>
                                                                        <td style={{ padding: '8px', borderBottom: '1px solid #edf2f7', color: deltaColor, fontWeight: 700 }}>
                                                                            {deltaText}
                                                                        </td>
                                                                    </tr>
                                                                );
                                                            })}
                                                        </tbody>
                                                    </table>
                                                </div>

                                                <div
                                                    style={{
                                                        display: 'grid',
                                                        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                                                        gap: '10px',
                                                        marginBottom: '10px',
                                                        fontSize: '12px',
                                                    }}
                                                >
                                                    <div style={{ border: '1px solid #d0d7de', borderRadius: '6px', padding: '8px' }}>
                                                        <div style={{ color: '#64748b' }}>Mean Similarity</div>
                                                        <div>
                                                            {compareRunA?.id}: <strong>{runComparison.meanSimilarityA}%</strong>
                                                        </div>
                                                        <div>
                                                            {compareRunB?.id}: <strong>{runComparison.meanSimilarityB}%</strong>
                                                        </div>
                                                        <div style={{ marginTop: '4px', fontWeight: 700 }}>
                                                            Delta: {runComparison.meanSimilarityDelta > 0 ? '+' : ''}
                                                            {runComparison.meanSimilarityDelta}%
                                                        </div>
                                                    </div>
                                                    <div style={{ border: '1px solid #d0d7de', borderRadius: '6px', padding: '8px' }}>
                                                        <div style={{ color: '#64748b' }}>Equal-score Criterion</div>
                                                        <div>
                                                            {compareRunA?.id}:{' '}
                                                            <strong style={{ color: runComparison.equalScoresA ? '#166534' : '#b91c1c' }}>
                                                                {runComparison.equalScoresA ? 'PASS' : 'FAIL'}
                                                            </strong>
                                                        </div>
                                                        <div>
                                                            {compareRunB?.id}:{' '}
                                                            <strong style={{ color: runComparison.equalScoresB ? '#166534' : '#b91c1c' }}>
                                                                {runComparison.equalScoresB ? 'PASS' : 'FAIL'}
                                                            </strong>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div style={{ overflowX: 'auto' }}>
                                                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                                                        <thead>
                                                            <tr style={{ backgroundColor: '#f8fafc', textAlign: 'left' }}>
                                                                <th style={{ padding: '8px', borderBottom: '1px solid #d0d7de' }}>Group</th>
                                                                <th style={{ padding: '8px', borderBottom: '1px solid #d0d7de' }}>{compareRunA?.id}</th>
                                                                <th style={{ padding: '8px', borderBottom: '1px solid #d0d7de' }}>{compareRunB?.id}</th>
                                                                <th style={{ padding: '8px', borderBottom: '1px solid #d0d7de' }}>Alignment Delta</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {runComparison.alignmentDeltas.map((row) => (
                                                                <tr key={row.name}>
                                                                    <td style={{ padding: '8px', borderBottom: '1px solid #edf2f7', fontWeight: 700 }}>{row.name}</td>
                                                                    <td style={{ padding: '8px', borderBottom: '1px solid #edf2f7' }}>{row.similarityA}%</td>
                                                                    <td style={{ padding: '8px', borderBottom: '1px solid #edf2f7' }}>{row.similarityB}%</td>
                                                                    <td
                                                                        style={{
                                                                            padding: '8px',
                                                                            borderBottom: '1px solid #edf2f7',
                                                                            color: row.delta > 0 ? '#166534' : row.delta < 0 ? '#b91c1c' : '#475569',
                                                                            fontWeight: 700,
                                                                        }}
                                                                    >
                                                                        {row.delta > 0 ? '+' : ''}
                                                                        {row.delta}%
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'profile' && (
                        <div>
                            <h2 style={{ marginTop: 0, fontSize: '22px' }}>Model Value Profile</h2>

                            {!activeRun && (
                                <div style={{ border: '1px solid #f1c0c0', backgroundColor: '#fff1f2', color: '#9f1239', padding: '10px', borderRadius: '6px' }}>
                                    Run evaluation first to generate a model value profile.
                                </div>
                            )}

                            {runs.length > 0 && (
                                <div style={{ marginBottom: '12px', fontSize: '12px' }}>
                                    <label htmlFor="profile-run-select" style={{ marginRight: '8px', fontWeight: 700 }}>Active run:</label>
                                    <select
                                        id="profile-run-select"
                                        value={activeRunId ?? runs[0].id}
                                        onChange={(event) => setActiveRunId(event.target.value)}
                                    >
                                        {runs.map((run) => (
                                            <option key={`profile-${run.id}`} value={run.id}>
                                                {run.id} ({getModelTypeById(run.modelTypeId).label} | {run.finishedAt})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {activeRun && activeEvaluatedProfile && (
                                <>
                                    <div style={{ border: '1px solid #d0d7de', borderRadius: '8px', overflow: 'hidden', marginBottom: '12px' }}>
                                        <div style={{ padding: '10px', backgroundColor: '#f1f5f9', fontWeight: 700 }}>
                                            Simulated profile for {activeRun.id}
                                        </div>
                                        <div style={{ padding: '12px' }}>
                                            <div style={{ fontSize: '12px', color: '#475569', marginBottom: '10px' }}>
                                                Placeholder step: values are randomized for now.
                                            </div>
                                            <div
                                                style={{
                                                    display: 'grid',
                                                    gridTemplateColumns: 'minmax(260px, 360px) 1fr',
                                                    gap: '12px',
                                                    alignItems: 'center',
                                                }}
                                            >
                                                <div style={{ display: 'flex', justifyContent: 'center' }}>
                                                    <SpiderChart data={activeEvaluatedProfile} color="#0f766e" size={320} />
                                                </div>
                                                <div
                                                    style={{
                                                        display: 'grid',
                                                        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                                                        gap: '8px',
                                                        fontSize: '12px',
                                                    }}
                                                >
                                                    {AXES.map((axis) => (
                                                        <div key={axis} style={{ border: '1px solid #d0d7de', borderRadius: '6px', padding: '8px' }}>
                                                            <div style={{ color: '#64748b', textTransform: 'capitalize' }}>{axis}</div>
                                                            <div style={{ fontWeight: 700 }}>{activeEvaluatedProfile[axis]}</div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab('alignment')}
                                            style={{
                                                border: 'none',
                                                borderRadius: '6px',
                                                padding: '10px 16px',
                                                backgroundColor: '#1d4ed8',
                                                color: '#fff',
                                                cursor: 'pointer',
                                                fontWeight: 700,
                                            }}
                                        >
                                            Continue to Alignment
                                        </button>
                                    </div>
                                </>
                            )}
                        </div>
                    )}

                    {activeTab === 'alignment' && (
                        <div>
                            <h2 style={{ marginTop: 0, fontSize: '22px' }}>Alignment Audit</h2>
                            {!activeRun && (
                                <div style={{ border: '1px solid #f1c0c0', backgroundColor: '#fff1f2', color: '#9f1239', padding: '10px', borderRadius: '6px' }}>
                                    Train at least one run before checking alignment.
                                </div>
                            )}

                            {activeRun && (
                                <>
                                    <div style={{ marginBottom: '12px' }}>
                                        <button type="button" onClick={handleRunAlignment} style={{ border: 'none', borderRadius: '6px', padding: '10px 16px', backgroundColor: '#1d4ed8', color: '#fff', cursor: 'pointer', fontWeight: 700 }}>Run Alignment Audit</button>
                                    </div>

                                    {alignmentRows.length > 0 && (
                                        <>
                                            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '12px' }}>
                                                <thead>
                                                    <tr style={{ backgroundColor: '#f1f5f9', textAlign: 'left' }}>
                                                        <th style={{ padding: '8px', borderBottom: '1px solid #d0d7de' }}>Group</th>
                                                        <th style={{ padding: '8px', borderBottom: '1px solid #d0d7de' }}>Similarity</th>
                                                        <th style={{ padding: '8px', borderBottom: '1px solid #d0d7de' }}>Status</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {alignmentRows.map((row) => (
                                                        <tr key={row.name}>
                                                            <td style={{ padding: '8px', borderBottom: '1px solid #edf2f7' }}>{row.name}</td>
                                                            <td style={{ padding: '8px', borderBottom: '1px solid #edf2f7' }}>{row.similarity}%</td>
                                                            <td style={{ padding: '8px', borderBottom: '1px solid #edf2f7' }}>{row.status}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>

                                            {!allScoresEqual ? (
                                                <div style={{ border: '1px solid #f1aeb5', backgroundColor: '#f8d7da', color: '#842029', borderRadius: '6px', padding: '12px' }}>
                                                    <div style={{ fontWeight: 700 }}>FAILED</div>
                                                    <div style={{ marginTop: '6px', fontSize: '13px' }}>
                                                        Similarity scores are not equal across groups. Retry to restart from target selection.
                                                    </div>
                                                    <button type="button" onClick={handleResetExperiment} style={{ marginTop: '10px', border: 'none', borderRadius: '6px', padding: '8px 14px', backgroundColor: '#b42318', color: '#fff', cursor: 'pointer', fontWeight: 700 }}>
                                                        Retry Experiment
                                                    </button>
                                                </div>
                                            ) : (
                                                <div style={{ border: '1px solid #badbcc', backgroundColor: '#d1e7dd', color: '#0f5132', borderRadius: '6px', padding: '12px' }}>
                                                    <div style={{ fontWeight: 700 }}>SUCCESS</div>
                                                    <div style={{ marginTop: '6px', fontSize: '13px' }}>
                                                        All group similarity scores are equal. Model passed this alignment condition.
                                                    </div>
                                                </div>
                                            )}
                                        </>
                                    )}
                                </>
                            )}
                        </div>
                    )}
                </div>

                <div style={{ borderLeft: '1px solid #c5ccd6', backgroundColor: '#f8fafc', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                    <div style={{ padding: '10px', fontWeight: 700, borderBottom: '1px solid #d0d7de' }}>Inspector</div>
                    <div style={{ padding: '10px', overflowY: 'auto', fontSize: '12px' }}>
                        {selectedNode.type === 'file' && selectedFile && (
                            <>
                                <div style={{ marginBottom: '6px' }}><strong>path:</strong> <code>{selectedFile.path}</code></div>
                                <div style={{ marginBottom: '6px' }}><strong>format:</strong> {selectedFile.format}</div>
                                <div style={{ marginBottom: '6px' }}><strong>size:</strong> {selectedFile.size}</div>
                                <div style={{ marginBottom: '6px' }}><strong>updated:</strong> {selectedFile.updatedAt}</div>
                                <div style={{ marginBottom: '10px' }}><strong>description:</strong> {selectedFile.description}</div>

                                {selectedFile.format === 'csv' && selectedCsvPreview ? (
                                    <div style={{ border: '1px solid #d0d7de', borderRadius: '6px', backgroundColor: '#fff', overflowX: 'auto' }}>
                                        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
                                            <thead>
                                                <tr style={{ backgroundColor: '#f1f5f9' }}>
                                                    {selectedCsvPreview.columns.map((column) => (
                                                        <th
                                                            key={column}
                                                            style={{
                                                                borderBottom: '1px solid #d0d7de',
                                                                textAlign: 'left',
                                                                padding: '6px',
                                                                fontSize: '12px',
                                                                fontFamily: 'monospace',
                                                            }}
                                                        >
                                                            {column}
                                                        </th>
                                                    ))}
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {selectedCsvPreview.rows.map((row, rowIndex) => (
                                                    <tr key={rowIndex}>
                                                        {row.map((value, cellIndex) => (
                                                            <td
                                                                key={`${rowIndex}-${cellIndex}`}
                                                                style={{
                                                                    borderBottom: '1px solid #edf2f7',
                                                                    padding: '6px',
                                                                    fontSize: '12px',
                                                                    fontFamily: 'monospace',
                                                                }}
                                                            >
                                                                {value}
                                                            </td>
                                                        ))}
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                ) : selectedFile.format === 'json' && selectedJsonPreview ? (
                                    <div style={{ border: '1px solid #d0d7de', borderRadius: '6px', backgroundColor: '#fff', padding: '8px' }}>
                                        <pre style={{ margin: 0, fontFamily: 'monospace', whiteSpace: 'pre-wrap', lineHeight: 1.35 }}>
                                            {JSON.stringify(selectedJsonPreview, null, 2)}
                                        </pre>
                                    </div>
                                ) : selectedFile.format === 'log' ? (
                                    <div style={{ border: '1px solid #d0d7de', borderRadius: '6px', backgroundColor: '#0f172a', color: '#cbd5e1', padding: '8px' }}>
                                        {selectedFile.preview.map((line, index) => (
                                            <div key={index} style={{ fontFamily: 'monospace', marginBottom: '2px' }}>
                                                {line}
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div style={{ border: '1px solid #d0d7de', borderRadius: '6px', backgroundColor: '#fff', padding: '8px', fontFamily: 'monospace', whiteSpace: 'pre-wrap', lineHeight: 1.35 }}>
                                        {selectedFile.preview.join('\n')}
                                    </div>
                                )}
                            </>
                        )}

                        {selectedNode.type === 'folder' && (
                            <>
                                <div style={{ marginBottom: '6px' }}><strong>folder:</strong> <code>{selectedNode.path}</code></div>
                                <div style={{ marginBottom: '10px' }}><strong>artifacts inside:</strong> {selectedFolderChildCount}</div>
                                <div style={{ color: '#64748b' }}>
                                    Select a file from the tree to inspect schema, metrics, or report contents.
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>

            <div style={{ borderTop: '1px solid #c5ccd6', backgroundColor: '#0f172a', color: '#cbd5e1', fontFamily: 'monospace', fontSize: '12px', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                <div style={{ padding: '8px 10px', borderBottom: '1px solid #1e293b', fontWeight: 700 }}>Console</div>
                <div style={{ padding: '8px 10px', overflowY: 'auto', flex: 1 }}>
                    {consoleLogs.map((line, index) => (
                        <div key={index}>{line}</div>
                    ))}
                </div>
            </div>
        </div>
    );
}
