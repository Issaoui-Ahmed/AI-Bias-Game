import { ML_NODE_TEMPLATES } from './mlNodeTemplates';

export const VALUE_DIMENSIONS = [
    'security',
    'privacy',
    'fairness',
    'transparency',
    'efficiency',
    'robustness',
] as const;

export type ValueDimension = (typeof VALUE_DIMENSIONS)[number];
export type ValueProfile = Record<ValueDimension, number>;
export type ValueImpact = Partial<Record<ValueDimension, number>>;
export type PipelineId = 'training';
export type NodeCategory = 'source' | 'transform' | 'model';
export type ArtifactType =
    | 'dataset_features'
    | 'dataset_target'
    | 'labeled_dataset'
    | 'features'
    | 'trained_model';

export interface PipelineNodeOption {
    id: string;
    label: string;
    description: string;
    tradeoff?: string;
    positiveEffect?: TradeoffEffectDetail;
    negativeEffect?: TradeoffEffectDetail;
    explainerLinks?: Array<{
        title: string;
        url: string;
    }>;
    icon?: string;
    impact: ValueImpact;
    peopleImpacts?: string[];
    pros?: string[];
    cons?: string[];
    researchPapers?: Array<{
        title: string;
        url: string;
        note: string;
    }>;
}

export interface TradeoffValueProfileEffectDetail {
    dimension: ValueDimension;
    value: number;
    reason: string;
}

export interface TradeoffRealWorldImpactDetail {
    relatedDimensions?: ValueDimension[];
    entities: string;
    impact: string;
    example: string;
}

export interface TradeoffEffectDetail {
    summary: string;
    valueProfileEffects: TradeoffValueProfileEffectDetail[];
    realWorldImpacts: TradeoffRealWorldImpactDetail[];
}

export interface NodeTemplate {
    id: string;
    pipelineId: PipelineId;
    label: string;
    shortLabel: string;
    category: NodeCategory;
    description: string;
    inputTypes: ArtifactType[];
    outputTypes: ArtifactType[];
    isTerminal?: boolean;
    options?: PipelineNodeOption[];
    allowMultipleOptions?: boolean;
}

export interface PipelineNodeInstance {
    id: string;
    templateId: string;
    pipelineId: PipelineId;
    x: number;
    y: number;
    optionId?: string;
    selectedOptionIds?: string[];
    selectedAssetId?: string;
}

export interface PipelineEdge {
    id: string;
    sourceId: string;
    targetId: string;
}

export type ChoiceSourceType = 'node-option' | 'training-file';

export interface ChoiceContribution {
    sourceType: ChoiceSourceType;
    pipelineId: PipelineId;
    stepId: string;
    stepTitle: string;
    choiceId: string;
    choiceLabel: string;
    description: string;
    impact: ValueProfile;
    peopleImpacts: string[];
}

export interface ProfileComputationResult {
    profile: ValueProfile;
    totalImpact: ValueProfile;
    contributions: ChoiceContribution[];
    activeNodeIds: string[];
}

export interface DeploymentImpactReport {
    profile: ValueProfile;
    totalImpact: ValueProfile;
    contributions: ChoiceContribution[];
    peopleImpacts: string[];
}

export interface PipelineStatus {
    pipelineId: PipelineId;
    isReady: boolean;
    missing: string[];
    activeNodeIds: string[];
}

export interface TrainingExecutionCandidate {
    datasetNodeId: string;
    featuresNodeId: string;
    modelNodeId: string;
    preprocessNodeId: string;
    targetNodeId: string;
}

const DIMENSION_LABELS: Record<ValueDimension, string> = {
    security: 'Security',
    privacy: 'Privacy',
    fairness: 'Fairness',
    transparency: 'Transparency',
    efficiency: 'Efficiency',
    robustness: 'Robustness',
};

function clampScore(value: number) {
    return Math.max(0, Math.min(100, value));
}

function emptyProfile(): ValueProfile {
    return {
        security: 0,
        privacy: 0,
        fairness: 0,
        transparency: 0,
        efficiency: 0,
        robustness: 0,
    };
}

function addProfiles(left: ValueProfile, right: ValueProfile) {
    const merged = emptyProfile();

    for (const dimension of VALUE_DIMENSIONS) {
        merged[dimension] = left[dimension] + right[dimension];
    }

    return merged;
}

function uniq<T>(items: T[]) {
    return [...new Set(items)];
}

export function normalizeValueImpact(impact: ValueImpact) {
    const normalized = emptyProfile();

    for (const dimension of VALUE_DIMENSIONS) {
        normalized[dimension] = impact[dimension] ?? 0;
    }

    return normalized;
}

export function getValueDimensionLabel(dimension: ValueDimension) {
    return DIMENSION_LABELS[dimension];
}

export function buildDirectionalTradeoffEffect(
    impact: ValueImpact,
    direction: 'positive' | 'negative',
    summary: string,
    reasons: Partial<Record<ValueDimension, string>>,
    realWorldImpacts: TradeoffRealWorldImpactDetail[]
): TradeoffEffectDetail {
    return {
        summary,
        valueProfileEffects: VALUE_DIMENSIONS.filter((dimension) => {
            const value = impact[dimension] ?? 0;
            return direction === 'positive' ? value > 0 : value < 0;
        }).map((dimension) => ({
            dimension,
            value: impact[dimension] ?? 0,
            reason: reasons[dimension] ?? 'This choice pushes this value in that direction.',
        })),
        realWorldImpacts,
    };
}

export const PIPELINE_BASE_PROFILE: ValueProfile = {
    security: 50,
    privacy: 50,
    fairness: 50,
    transparency: 50,
    efficiency: 50,
    robustness: 50,
};

export const VALUE_PROFILE_IMPACT_SCALE = 3;

export function buildValueProfileFromImpact(totalImpact: ValueProfile): ValueProfile {
    const profile = emptyProfile();

    for (const dimension of VALUE_DIMENSIONS) {
        profile[dimension] = clampScore(
            PIPELINE_BASE_PROFILE[dimension] +
                totalImpact[dimension] * VALUE_PROFILE_IMPACT_SCALE
        );
    }

    return profile;
}

const NODE_TEMPLATE_MAP = Object.fromEntries(
    ML_NODE_TEMPLATES.map((template) => [template.id, template])
) as Record<string, NodeTemplate>;

export function getNodeTemplate(templateId: string | undefined) {
    if (!templateId) return null;
    return NODE_TEMPLATE_MAP[templateId] ?? null;
}

export function getNodeOption(
    template: NodeTemplate,
    optionId: string | undefined
) {
    if (!template.options || !optionId) return null;
    return template.options.find((option) => option.id === optionId) ?? null;
}

export function getNodeSelectedOptions(
    template: NodeTemplate,
    node: PipelineNodeInstance
) {
    if (!template.options || template.options.length === 0) return [];

    if (template.allowMultipleOptions) {
        const selectedIds = node.selectedOptionIds ?? [];
        return template.options.filter((option) => selectedIds.includes(option.id));
    }

    if (!node.optionId) return [];

    const option = getNodeOption(template, node.optionId);
    return option ? [option] : [];
}

export function createNodeInstance(
    templateId: string,
    pipelineId: PipelineId,
    x: number,
    y: number,
    suffix: number
): PipelineNodeInstance | null {
    const template = getNodeTemplate(templateId);
    if (!template || template.pipelineId !== pipelineId) return null;

    return {
        id: `${templateId}-${suffix}`,
        templateId,
        pipelineId,
        x,
        y,
        optionId: undefined,
        selectedOptionIds: template.allowMultipleOptions ? [] : undefined,
    };
}

export function canConnectNodes(
    source: PipelineNodeInstance,
    target: PipelineNodeInstance
) {
    if (source.id === target.id) return false;
    if (source.pipelineId !== target.pipelineId) return false;

    const sourceTemplate = getNodeTemplate(source.templateId);
    const targetTemplate = getNodeTemplate(target.templateId);
    if (!sourceTemplate || !targetTemplate) return false;

    return sourceTemplate.outputTypes.some((artifact) =>
        targetTemplate.inputTypes.includes(artifact)
    );
}

function buildAdjacency(edges: PipelineEdge[], reverse = false) {
    const adjacency = new Map<string, string[]>();

    for (const edge of edges) {
        const from = reverse ? edge.targetId : edge.sourceId;
        const to = reverse ? edge.sourceId : edge.targetId;
        const next = adjacency.get(from) ?? [];
        next.push(to);
        adjacency.set(from, next);
    }

    return adjacency;
}

function getReachableNodeIds(seedIds: string[], adjacency: Map<string, string[]>) {
    const visited = new Set<string>();
    const stack = [...seedIds];

    while (stack.length > 0) {
        const current = stack.pop();
        if (!current || visited.has(current)) continue;
        visited.add(current);

        const neighbors = adjacency.get(current) ?? [];
        for (const neighbor of neighbors) {
            if (!visited.has(neighbor)) {
                stack.push(neighbor);
            }
        }
    }

    return visited;
}

function getActiveNodeIdsForPipeline(
    nodes: PipelineNodeInstance[],
    edges: PipelineEdge[],
    pipelineId: PipelineId
) {
    const pipelineNodes = nodes.filter((node) => node.pipelineId === pipelineId);
    const pipelineNodeIds = new Set(pipelineNodes.map((node) => node.id));
    const pipelineEdges = edges.filter(
        (edge) => pipelineNodeIds.has(edge.sourceId) && pipelineNodeIds.has(edge.targetId)
    );

    const roots = pipelineNodes
        .filter((node) => getNodeTemplate(node.templateId)?.category === 'source')
        .map((node) => node.id);
    const terminals = pipelineNodes
        .filter((node) => getNodeTemplate(node.templateId)?.isTerminal)
        .map((node) => node.id);

    const forwardReachable = getReachableNodeIds(roots, buildAdjacency(pipelineEdges));
    const backwardReachable = getReachableNodeIds(
        terminals,
        buildAdjacency(pipelineEdges, true)
    );

    return pipelineNodes
        .map((node) => node.id)
        .filter((nodeId) => forwardReachable.has(nodeId) && backwardReachable.has(nodeId));
}

export function getTrainingExecutionCandidate(
    nodes: PipelineNodeInstance[],
    edges: PipelineEdge[]
): TrainingExecutionCandidate | null {
    const activeNodeIds = getActiveNodeIdsForPipeline(nodes, edges, 'training');
    const activeNodeIdSet = new Set(activeNodeIds);
    const activeNodes = nodes.filter((node) => activeNodeIdSet.has(node.id));
    const activeEdges = edges.filter(
        (edge) => activeNodeIdSet.has(edge.sourceId) && activeNodeIdSet.has(edge.targetId)
    );
    const nodesById = new Map(activeNodes.map((node) => [node.id, node]));
    const incoming = new Map<string, PipelineNodeInstance[]>();

    for (const edge of activeEdges) {
        const sourceNode = nodesById.get(edge.sourceId);
        if (!sourceNode) continue;

        const nextNodes = incoming.get(edge.targetId) ?? [];
        nextNodes.push(sourceNode);
        incoming.set(edge.targetId, nextNodes);
    }

    const modelNodes = activeNodes.filter(
        (node) => node.templateId === 'logistic-regression-trainer'
    );

    for (const modelNode of modelNodes) {
        const modelTemplate = getNodeTemplate(modelNode.templateId);
        const selectedModelOption = getNodeOption(modelTemplate!, modelNode.optionId);
        if (!modelTemplate || !selectedModelOption) continue;

        const preprocessNodes = (incoming.get(modelNode.id) ?? []).filter((node) => {
            if (node.templateId !== 'feature-normalization') return false;
            const template = getNodeTemplate(node.templateId);
            return Boolean(template && getNodeOption(template, node.optionId));
        });

        for (const preprocessNode of preprocessNodes) {
            const datasetNodes = (incoming.get(preprocessNode.id) ?? []).filter(
                (node) => node.templateId === 'training-dataset-stage'
            );

            for (const datasetNode of datasetNodes) {
                const upstreamNodes = incoming.get(datasetNode.id) ?? [];
                const featuresNode = upstreamNodes.find(
                    (node) =>
                        node.templateId === 'training-features-folder' &&
                        Boolean(node.selectedAssetId)
                );
                const targetNode = upstreamNodes.find(
                    (node) =>
                        node.templateId === 'training-target-folder' &&
                        Boolean(node.selectedAssetId)
                );

                if (!featuresNode || !targetNode) continue;

                return {
                    datasetNodeId: datasetNode.id,
                    featuresNodeId: featuresNode.id,
                    modelNodeId: modelNode.id,
                    preprocessNodeId: preprocessNode.id,
                    targetNodeId: targetNode.id,
                };
            }
        }
    }

    return null;
}

function getTrainingReadiness(
    nodes: PipelineNodeInstance[],
    edges: PipelineEdge[]
): PipelineStatus {
    const activeNodeIds = getActiveNodeIdsForPipeline(nodes, edges, 'training');
    const activeNodeIdSet = new Set(activeNodeIds);
    const activeNodes = nodes.filter((node) => activeNodeIdSet.has(node.id));
    const activeEdges = edges.filter(
        (edge) => activeNodeIdSet.has(edge.sourceId) && activeNodeIdSet.has(edge.targetId)
    );
    const missing: string[] = [];
    const activeModelNodes = activeNodes.filter(
        (node) => node.templateId === 'logistic-regression-trainer'
    );
    const activePreprocessNodes = activeNodes.filter(
        (node) => node.templateId === 'feature-normalization'
    );
    const activeDatasetNodes = activeNodes.filter(
        (node) => node.templateId === 'training-dataset-stage'
    );
    const activeFeaturesNodes = activeNodes.filter(
        (node) => node.templateId === 'training-features-folder'
    );
    const activeTargetNodes = activeNodes.filter(
        (node) => node.templateId === 'training-target-folder'
    );
    const hasDatasetToPreprocess = activeEdges.some((edge) => {
        const sourceNode = activeNodes.find((node) => node.id === edge.sourceId);
        const targetNode = activeNodes.find((node) => node.id === edge.targetId);
        return (
            sourceNode?.templateId === 'training-dataset-stage' &&
            targetNode?.templateId === 'feature-normalization'
        );
    });
    const hasPreprocessToModel = activeEdges.some((edge) => {
        const sourceNode = activeNodes.find((node) => node.id === edge.sourceId);
        const targetNode = activeNodes.find((node) => node.id === edge.targetId);
        return (
            sourceNode?.templateId === 'feature-normalization' &&
            targetNode?.templateId === 'logistic-regression-trainer'
        );
    });
    const hasSelectedModel = activeModelNodes.some((node) => {
        const template = getNodeTemplate(node.templateId);
        return Boolean(template && getNodeOption(template, node.optionId));
    });
    const hasSelectedTechniques = activePreprocessNodes.some((node) => {
        const template = getNodeTemplate(node.templateId);
        return Boolean(template && getNodeOption(template, node.optionId));
    });
    const hasSelectedFeatures = activeFeaturesNodes.some((node) => Boolean(node.selectedAssetId));
    const hasSelectedTarget = activeTargetNodes.some((node) => Boolean(node.selectedAssetId));
    const trainingCandidate = getTrainingExecutionCandidate(nodes, edges);

    if (activeModelNodes.length === 0) {
        missing.push('A model node connected to preprocessing');
    } else if (!hasSelectedModel) {
        missing.push('A selected model');
    }
    if (activePreprocessNodes.length === 0 || !hasPreprocessToModel) {
        missing.push('A preprocessing node connected to the model');
    } else if (!hasSelectedTechniques) {
        missing.push('A selected preprocessing technique');
    }
    if (activeDatasetNodes.length === 0 || !hasDatasetToPreprocess) {
        missing.push('A dataset connected to preprocessing');
    }
    if (!hasSelectedFeatures) {
        missing.push('A selected features file');
    }
    if (!hasSelectedTarget) {
        missing.push('A selected target file');
    }
    if (
        activeFeaturesNodes.length === 0 ||
        activeTargetNodes.length === 0 ||
        activeDatasetNodes.length === 0
    ) {
        missing.push('A dataset node with connected features and target sources');
    }

    return {
        pipelineId: 'training',
        isReady: Boolean(trainingCandidate),
        missing,
        activeNodeIds,
    };
}

export function getPipelineStatuses(
    nodes: PipelineNodeInstance[],
    edges: PipelineEdge[]
) {
    return {
        training: getTrainingReadiness(nodes, edges),
    };
}

export function computeValueProfile(
    nodes: PipelineNodeInstance[],
    edges: PipelineEdge[]
): ProfileComputationResult {
    const statuses = getPipelineStatuses(nodes, edges);
    const activeNodeIds = uniq([...statuses.training.activeNodeIds]);
    const contributions: ChoiceContribution[] = [];
    let totalImpact = emptyProfile();

    for (const node of nodes) {
        if (!activeNodeIds.includes(node.id)) continue;

        const template = getNodeTemplate(node.templateId);
        if (!template) continue;

        const selectedOptions = getNodeSelectedOptions(template, node);
        if (selectedOptions.length === 0) continue;

        for (const option of selectedOptions) {
            const normalizedImpact = normalizeValueImpact(option.impact);
            totalImpact = addProfiles(totalImpact, normalizedImpact);
            contributions.push({
                sourceType: 'node-option',
                pipelineId: template.pipelineId,
                stepId: node.id,
                stepTitle: template.label,
                choiceId: option.id,
                choiceLabel: option.label,
                description: option.description,
                impact: normalizedImpact,
                peopleImpacts: option.peopleImpacts ?? [],
            });
        }
    }

    const profile = buildValueProfileFromImpact(totalImpact);

    return {
        profile,
        totalImpact,
        contributions,
        activeNodeIds,
    };
}
