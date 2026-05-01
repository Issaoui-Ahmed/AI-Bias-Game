import type {
    TradeoffEffectDetail,
    TradeoffRealWorldImpactDetail,
    ValueDimension,
    ValueImpact,
} from './mlStudioCore';

type TradeoffEffectPair = {
    positiveEffect: TradeoffEffectDetail;
    negativeEffect: TradeoffEffectDetail;
};

const VALUE_DIMENSIONS: ValueDimension[] = [
    'security',
    'privacy',
    'fairness',
    'transparency',
    'efficiency',
    'robustness',
];

function buildDirectionalTradeoffEffect(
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
            reason: reasons[dimension] ?? 'This choice pushes that value in this direction.',
        })),
        realWorldImpacts,
    };
}

export const NODE_OPTION_TRADEOFF_EFFECTS: Record<string, TradeoffEffectPair> = {
    'complete-case-filtering': {
        positiveEffect: buildDirectionalTradeoffEffect(
            { privacy: 1, fairness: -3, transparency: 3, efficiency: 2, robustness: -2 },
            'positive',
            'Dropping incomplete rows keeps the remaining data simple because every value used by the model was actually recorded.',
            {
                privacy:
                    'The system does not invent missing housing, work, treatment, or service values that could later be mistaken for real records.',
                transparency:
                    'Reviewers can trace each retained row back to recorded facts instead of explaining how missing values were guessed.',
                efficiency:
                    'The dataset is smaller and does not need an imputation step, so training and review are simpler.',
            },
            [
                {
                    relatedDimensions: ['transparency', 'efficiency'],
                    entities: 'Auditors and operators',
                    impact:
                        'Auditors can approve, challenge, or pause a model faster because they can trace a score to recorded facts instead of spending review time defending how missing values were guessed.',
                    example:
                        'A court analyst can show that a score came from observed court attendance and supervision fields instead of explaining how several blanks were statistically filled in.',
                },
                {
                    relatedDimensions: ['privacy'],
                    entities: 'People with missing fields',
                    impact:
                        'A person with missing fields is less likely to have guessed housing, employment, or treatment details added to the record and then reused in later scoring or review.',
                    example:
                        'If housing status is blank, the row is removed instead of generating a guessed housing category that may later circulate across tools.',
                },
            ]
        ),
        negativeEffect: buildDirectionalTradeoffEffect(
            { privacy: 1, fairness: -3, transparency: 3, efficiency: 2, robustness: -2 },
            'negative',
            'Dropping incomplete rows can remove the people whose records are hardest for institutions to keep complete.',
            {
                fairness:
                    'People with unstable housing, fragmented services, or weaker documentation can disappear from training more often than others.',
                robustness:
                    'The model learns from unusually complete records, then may perform poorly when live cases still contain routine blanks.',
            },
            [
                {
                    relatedDimensions: ['fairness'],
                    entities: 'People with fragmented records',
                    impact:
                        'People with fragmented records are more likely to be judged by a model that underlearned their circumstances, which can produce less accurate flags, denials, or priorities for people like them.',
                    example:
                        'Someone whose treatment and housing records live in different systems is dropped during training, so the deployed model mostly learns from people with unusually complete files.',
                },
                {
                    relatedDimensions: ['robustness'],
                    entities: 'Teams deploying the model',
                    impact:
                        'Frontline teams are more likely to act on degraded scores after deployment because the model was trained on cleaner data than the cases it will actually see.',
                    example:
                        'A model trained on a cleaned county export performs worse when another county sends routine files with many empty employment and address fields.',
                },
            ]
        ),
    },
    'model-based-imputation': {
        positiveEffect: buildDirectionalTradeoffEffect(
            { privacy: -1, fairness: 2, transparency: -2, efficiency: -1, robustness: 2 },
            'positive',
            'Filling missing values keeps more people in training instead of removing every row with a blank.',
            {
                fairness:
                    'People with incomplete records can still shape the model, so training is less dominated by people with unusually complete files.',
                robustness:
                    'The model is trained to handle gaps, so it is less likely to fail when live data arrives with missing fields.',
            },
            [
                {
                    relatedDimensions: ['fairness', 'robustness'],
                    entities: 'People with partial records',
                    impact:
                        'People with partial records are less likely to disappear from the training population, so deployed scores are less likely to privilege only those with unusually complete files.',
                    example:
                        'If shelter or treatment fields are often missing for highly mobile people, those cases can still influence training instead of being systematically deleted.',
                },
            ]
        ),
        negativeEffect: buildDirectionalTradeoffEffect(
            { privacy: -1, fairness: 2, transparency: -2, efficiency: -1, robustness: 2 },
            'negative',
            'Imputation also turns missing facts into estimated facts.',
            {
                privacy:
                    'The system may infer sensitive details such as housing, work, treatment, or service status even when they were not recorded.',
                transparency:
                    'A reviewer cannot always tell whether a value came from a real record or from the fill-in method.',
                efficiency:
                    'The team has to choose, test, monitor, and refresh an extra preprocessing model.',
            },
            [
                {
                    relatedDimensions: ['transparency'],
                    entities: 'People trying to challenge a score',
                    impact:
                        'Affected people are less able to contest a score because staff cannot cleanly separate recorded facts from values the imputer filled in behind the scenes.',
                    example:
                        'A case reviewer may see a risk increase tied to an employment value that was inferred from correlated fields rather than directly observed.',
                },
                {
                    relatedDimensions: ['efficiency'],
                    entities: 'Data teams',
                    impact:
                        'Model updates are more likely to be delayed because changes in missingness patterns can force another round of imputation testing before a refresh is safe to ship.',
                    example:
                        'When a new intake form leaves more fields blank, staff have to revalidate the imputation method before shipping another model update.',
                },
            ]
        ),
    },
    'alias-aware-deduplication': {
        positiveEffect: buildDirectionalTradeoffEffect(
            { privacy: -2, fairness: 2, transparency: 1, efficiency: -2, robustness: 2 },
            'positive',
            'Merging duplicate records can stop one person or one event from being counted multiple times.',
            {
                fairness:
                    'People with aliases, spelling differences, or records spread across systems are less likely to be overcounted.',
                transparency:
                    'A single cleaned timeline is easier to inspect than several partial records with conflicting identifiers.',
                robustness:
                    'The model becomes less sensitive to duplicate feeds, name changes, typos, and repeated records.',
            },
            [
                {
                    relatedDimensions: ['fairness', 'robustness'],
                    entities: 'People with fragmented records',
                    impact:
                        'A person is less likely to be labeled higher risk, supervised more intensely, or denied support just because one event was counted multiple times under slightly different identifiers.',
                    example:
                        'If one arrest appears once under a legal name and once under a nickname, deduplication can keep the model from treating it as two separate incidents.',
                },
                {
                    relatedDimensions: ['transparency'],
                    entities: 'Auditors',
                    impact:
                        'Auditors can resolve disputes faster and with fewer manual reconciliations because the relevant history sits in one consolidated timeline.',
                    example:
                        'An auditor can review one merged court and supervision timeline instead of comparing three agency exports line by line.',
                },
            ]
        ),
        negativeEffect: buildDirectionalTradeoffEffect(
            { privacy: -2, fairness: 2, transparency: 1, efficiency: -2, robustness: 2 },
            'negative',
            'Bad merges can attach one person\'s history to another person, and good merges still create a broader combined file.',
            {
                privacy:
                    'Linkage combines records that used to sit in separate systems, giving one score access to a wider view of someone\'s life.',
                efficiency:
                    'Accurate matching takes manual review and repeated tuning because false matches can be very harmful.',
            },
            [
                {
                    relatedDimensions: ['privacy'],
                    entities: 'People whose records are linked',
                    impact:
                        'A single score can now expose and act on a broader cross-agency dossier, making more intrusive decisions easier to justify from one combined record.',
                    example:
                        'A single training row may now join jail stays, court appearances, and service contacts that originally lived in separate systems with different access expectations.',
                },
                {
                    relatedDimensions: ['efficiency'],
                    entities: 'Record-review teams',
                    impact:
                        'Retraining and deployment slow down because analysts have to clear ambiguous matches by hand before they can trust the linked data.',
                    example:
                        'Analysts may have to manually review whether two relatives with similar names and the same address were truly one person before approving a refresh.',
                },
            ]
        ),
    },
    'class-reweighting': {
        positiveEffect: buildDirectionalTradeoffEffect(
            { security: 2, fairness: 1, transparency: -2, efficiency: -2, robustness: -2 },
            'positive',
            'Boosting rare cases makes the model pay attention to outcomes that would otherwise be drowned out by common cases.',
            {
                security:
                    'Rare but serious outcomes count more during training, so the model is less likely to ignore them.',
                fairness:
                    'Groups affected by rare outcomes are less likely to be treated as statistical noise just because they are a smaller part of the dataset.',
            },
            [
                {
                    relatedDimensions: ['security', 'fairness'],
                    entities: 'People exposed to rare harms',
                    impact:
                        'People facing rare but serious harms are less likely to be missed simply because their outcome is uncommon in the training data.',
                    example:
                        'A violence-prevention model is less likely to default to "low risk" in a serious but rare escalation pattern just because positives are scarce overall.',
                },
            ]
        ),
        negativeEffect: buildDirectionalTradeoffEffect(
            { security: 2, fairness: 1, transparency: -2, efficiency: -2, robustness: -2 },
            'negative',
            'When rare cases get extra weight, errors in those rare labels also get extra weight.',
            {
                transparency:
                    'Scores become harder to interpret because they no longer line up cleanly with the raw event rate.',
                efficiency:
                    'Teams need more calibration, threshold review, and documentation before deployment.',
                robustness:
                    'A few mislabeled or unusual rare cases can pull the model too strongly because each one counts more.',
            },
            [
                {
                    relatedDimensions: ['robustness'],
                    entities: 'People near the decision boundary',
                    impact:
                        'People near the threshold are more likely to be overflagged or flip categories because a few noisy rare labels carry too much influence.',
                    example:
                        'If several rare positive labels are reporting errors, the reweighted model may overflag people who merely resemble those erroneous cases.',
                },
                {
                    relatedDimensions: ['transparency', 'efficiency'],
                    entities: 'Model owners',
                    impact:
                        'Approval and threshold-setting take longer because staff need extra analysis to explain why a small set of rare events now has outsized influence on the score.',
                    example:
                        'Staff may need several additional review rounds to justify why predicted risk no longer lines up with the raw event frequency shown in the training data.',
                },
            ]
        ),
    },
    'outlier-winsorization': {
        positiveEffect: buildDirectionalTradeoffEffect(
            { security: -1, fairness: -2, transparency: 1, efficiency: 1, robustness: 3 },
            'positive',
            'Capping extreme values keeps a few very large or very small numbers from dominating training.',
            {
                transparency:
                    'Reviewers are less likely to see a score driven mainly by one obvious data error.',
                efficiency:
                    'Training is easier to debug because extreme values are less likely to destabilize the model.',
                robustness:
                    'The model is less sensitive to typos, logging spikes, and unusual measurement errors.',
            },
            [
                {
                    relatedDimensions: ['robustness', 'efficiency', 'transparency'],
                    entities: 'Data teams and reviewers',
                    impact:
                        'One corrupted record is less likely to misclassify many other people or distort the explanation staff give for why the model behaves as it does.',
                    example:
                        'If one incarceration field is entered as 9,999 days by mistake, the cap prevents that typo from driving coefficients or split points for everyone else.',
                },
            ]
        ),
        negativeEffect: buildDirectionalTradeoffEffect(
            { security: -1, fairness: -2, transparency: 1, efficiency: 1, robustness: 3 },
            'negative',
            'The same cap can hide real extreme cases.',
            {
                security:
                    'If an extreme value is a true warning sign, capping it can make urgent cases look less urgent.',
                fairness:
                    'People with genuinely severe instability or exposure can be pulled closer to the average and receive less attention.',
            },
            [
                {
                    relatedDimensions: ['fairness'],
                    entities: 'People with genuinely extreme situations',
                    impact:
                        'People in the most severe circumstances may receive less urgent attention because the model compresses their situation toward the middle of the distribution.',
                    example:
                        'A person cycling repeatedly through emergency shelter stays may have those counts clipped, making severe housing instability look less urgent than it is.',
                },
            ]
        ),
    },
    'fairness-aware-reweighing': {
        positiveEffect: buildDirectionalTradeoffEffect(
            { fairness: 3, transparency: -2, efficiency: -2, robustness: -1 },
            'positive',
            'Fairness reweighing changes case weights so old group imbalances have less influence on the model.',
            {
                fairness:
                    'The model is less likely to reproduce raw historical patterns that burdened one group more than another.',
            },
            [
                {
                    relatedDimensions: ['fairness', 'robustness'],
                    entities: 'Groups facing unequal historical treatment',
                    impact:
                        'People from historically overburdened groups are less likely to receive higher scores simply because the raw training distribution preserved older institutional inequality.',
                    example:
                        'Two people with similar case facts are less likely to receive sharply different scores simply because one group was historically observed and sanctioned more often.',
                },
            ]
        ),
        negativeEffect: buildDirectionalTradeoffEffect(
            { fairness: 3, transparency: -2, efficiency: -2, robustness: -1 },
            'negative',
            'The same reweighing step makes the training data less straightforward to explain.',
            {
                transparency:
                    'Staff have to explain why some cases counted more than others, not just what the raw records showed.',
                efficiency:
                    'Each refresh needs fairness checks, side-effect review, and governance approval.',
                robustness:
                    'If the fairness target or population mix changes, the same weighting rule may no longer behave as intended.',
            },
            [
                {
                    relatedDimensions: ['transparency'],
                    entities: 'Judges, auditors, and affected people',
                    impact:
                        'Judges, auditors, and affected people are more likely to distrust or contest the model because its behavior can no longer be understood from the visible case facts and raw frequencies alone.',
                    example:
                        'A judge may ask why scores shifted after retraining even though the visible case variables stayed the same, and the answer depends on a fairness weighting rule rather than a factual difference in the record.',
                },
                {
                    relatedDimensions: ['efficiency'],
                    entities: 'Governance teams',
                    impact:
                        'Releases take longer and sometimes stall because every refresh requires another round of fairness review and side-effect checking before approval.',
                    example:
                        'After intake rules change, staff must rerun fairness analyses before approving another release.',
                },
            ]
        ),
    },
    'missingness-indicators': {
        positiveEffect: buildDirectionalTradeoffEffect(
            { security: 1, privacy: -1, fairness: -2, transparency: 2, robustness: 2 },
            'positive',
            'Missingness indicators let the model tell the difference between a real zero and a blank field.',
            {
                security:
                    'If a sudden lack of contact or service data is meaningful, the model can notice it instead of treating the blank as nothing.',
                transparency:
                    'Reviewers can see that a value was missing instead of assuming it was truly zero.',
                robustness:
                    'The model is less brittle when live data contains blanks because missingness is represented directly.',
            },
            [
                {
                    relatedDimensions: ['transparency', 'robustness'],
                    entities: 'Analysts and case reviewers',
                    impact:
                        'Reviewers are less likely to treat a blank as proof that something did not happen, which reduces the chance of making a stronger decision on a false assumption of completeness.',
                    example:
                        'A reviewer can tell that treatment engagement was absent and handled as missing, rather than assuming a zero meant no engagement occurred.',
                },
                {
                    relatedDimensions: ['security'],
                    entities: 'Operational response teams',
                    impact:
                        'Teams are less likely to miss a potentially important breakdown in contact or reporting just because the relevant field is empty.',
                    example:
                        'If regular supervision check-ins suddenly go blank, the model can treat that absence as potentially meaningful instead of ignoring it.',
                },
            ]
        ),
        negativeEffect: buildDirectionalTradeoffEffect(
            { security: 1, privacy: -1, fairness: -2, transparency: 2, robustness: 2 },
            'negative',
            'Missingness can become its own risk signal.',
            {
                privacy:
                    'Even the absence of information can reveal sensitive facts about service access, housing instability, or system contact.',
                fairness:
                    'People with less stable housing, phone access, care access, or documentation can be penalized because their records go blank more often.',
            },
            [
                {
                    relatedDimensions: ['fairness'],
                    entities: 'People with sparse records',
                    impact:
                        'People with sparse records are more likely to be flagged, supervised, or deprioritized because agencies documented them poorly, not because their underlying risk is higher.',
                    example:
                        'Someone moving between shelters may be flagged partly because multiple agencies failed to maintain complete records, not because their underlying risk increased.',
                },
            ]
        ),
    },
    'logistic-regression': {
        positiveEffect: buildDirectionalTradeoffEffect(
            { security: -2, fairness: 2, transparency: 3, efficiency: 3, robustness: -2 },
            'positive',
            'A linear scorecard is easy to inspect because each feature adds or subtracts from the score in a visible way.',
            {
                fairness:
                    'Auditors can more easily spot questionable variables or proxies because each feature has an explicit weight.',
                transparency:
                    'Staff can explain the score by pointing to the main weighted factors instead of relying on a black-box explanation.',
                efficiency:
                    'Linear models are fast to train, easy to recalibrate, and simpler to redeploy when rules or data change.',
            },
            [
                {
                    relatedDimensions: ['fairness', 'transparency'],
                    entities: 'Auditors and affected people',
                    impact:
                        'Affected people are more likely to receive a contestable explanation, and auditors are more likely to catch questionable proxies before they harden into routine practice.',
                    example:
                        'An oversight team can see that prior court absences carry more weight than neighborhood context and directly debate whether that weighting is justified.',
                },
                {
                    relatedDimensions: ['efficiency'],
                    entities: 'Maintenance teams',
                    impact:
                        'People are less likely to be scored under outdated definitions or thresholds because maintenance teams can update the model before stale logic lingers in production.',
                    example:
                        'After a court changes its filing process, analysts can retrain and recalibrate the scorecard in hours rather than scheduling a long tuning cycle.',
                },
            ]
        ),
        negativeEffect: buildDirectionalTradeoffEffect(
            { security: -2, fairness: 2, transparency: 3, efficiency: 3, robustness: -2 },
            'negative',
            'The same simplicity can miss patterns that depend on interactions or sharp thresholds.',
            {
                security:
                    'If several moderate factors become serious only when combined, the model may understate that combined risk.',
                robustness:
                    'A single straight-line pattern can be stable but wrong when different groups or situations follow different risk patterns.',
            },
            [
                {
                    relatedDimensions: ['security', 'robustness'],
                    entities: 'People with complex risk patterns',
                    impact:
                        'People facing genuinely high combined risk are more likely to be underflagged because the scorecard cannot represent the interaction that actually makes the case dangerous.',
                    example:
                        'A case where sudden housing loss becomes dangerous only when combined with recent network violence may be underflagged because the scorecard treats those factors mostly independently.',
                },
            ]
        ),
    },
    'decision-tree': {
        positiveEffect: buildDirectionalTradeoffEffect(
            { security: 1, fairness: -1, transparency: 2, efficiency: 2, robustness: -3 },
            'positive',
            'A decision tree turns the model into a sequence of if-then rules that staff can follow.',
            {
                security:
                    'The tree can capture simple threshold patterns, such as a sharp change after several recent events.',
                transparency:
                    'Each score can be traced through a readable path of rules from the root to the final decision.',
                efficiency:
                    'Single trees are fast to train and easy to embed in workflow tools.',
            },
            [
                {
                    relatedDimensions: ['fairness', 'transparency', 'efficiency'],
                    entities: 'Reviewers and policy staff',
                    impact:
                        'Staff can point to the exact rule that triggered the decision and argue to change it, which makes arbitrary thresholds easier to spot and remove.',
                    example:
                        'An auditor can point to a split on missed appointments and ask whether that threshold is justified, instead of reverse-engineering a black-box model.',
                },
            ]
        ),
        negativeEffect: buildDirectionalTradeoffEffect(
            { security: 1, fairness: -1, transparency: 2, efficiency: 2, robustness: -3 },
            'negative',
            'A single tree can be brittle, and its hard cutoffs can treat similar people differently.',
            {
                fairness:
                    'People just above and just below a split point can receive different outcomes even when their situations are almost the same.',
                robustness:
                    'Small changes in training data can move split points or replace branches, changing outcomes after routine retraining.',
            },
            [
                {
                    relatedDimensions: ['security'],
                    entities: 'People whose cases do not fit one simple rule path',
                    impact:
                        'People with several moderate warning signs are more likely to be missed because no single signal is strong enough to push them down the decisive branch.',
                    example:
                        'A person with several moderate warning signs may never reach a high-risk leaf because the tree relies on one strong split at the top.',
                },
                {
                    relatedDimensions: ['robustness'],
                    entities: 'People near a threshold',
                    impact:
                        'Near-identical people can receive different outcomes across retrains because a small shift in the split point moves them across a decisive cutoff.',
                    example:
                        'A threshold on two prior absences may become three after retraining, flipping outcomes for people whose records barely changed.',
                },
            ]
        ),
    },
    'gradient-boosted-trees': {
        positiveEffect: buildDirectionalTradeoffEffect(
            { security: 3, fairness: -2, transparency: -3, efficiency: 1, robustness: 2 },
            'positive',
            'Gradient boosted trees combine many small trees, so they can capture complex tabular patterns without a full neural-network setup.',
            {
                security:
                    'The model can combine many weak signals and interactions that simpler models may miss.',
                efficiency:
                    'Boosted trees often perform well on spreadsheet-style data without the larger infrastructure burden of neural networks.',
                robustness:
                    'Using many trees reduces some of the instability that comes from relying on one decision tree.',
            },
            [
                {
                    relatedDimensions: ['security', 'efficiency', 'robustness'],
                    entities: 'Operational analytics teams',
                    impact:
                        'Teams are less likely to miss high-risk cases whose danger only appears when several ordinary factors combine, while still keeping the system practical to run on tabular data.',
                    example:
                        'A violence-prevention unit can detect the combined effect of recent network exposure, sudden routine change, and prior victimization without building a much heavier neural system.',
                },
            ]
        ),
        negativeEffect: buildDirectionalTradeoffEffect(
            { security: 3, fairness: -2, transparency: -3, efficiency: 1, robustness: 2 },
            'negative',
            'The added performance comes from many interacting rules, which makes individual scores harder to explain.',
            {
                fairness:
                    'Proxy patterns can hide inside interactions among ordinary variables, making unfairness harder to diagnose.',
                transparency:
                    'No single rule explains the output, so explanations are usually approximations rather than the full decision path.',
            },
            [
                {
                    relatedDimensions: ['fairness', 'transparency'],
                    entities: 'Affected groups and reviewers',
                    impact:
                        'People can receive harder-to-challenge high-risk classifications because protected-status proxies are buried in interactions that reviewers cannot readily see or refute.',
                    example:
                        'A score can rise because neighborhood, mobility, and contact variables jointly track segregation patterns even though no single feature looks clearly unacceptable on its own.',
                },
            ]
        ),
    },
    'deep-neural-networks': {
        positiveEffect: buildDirectionalTradeoffEffect(
            { security: 2, fairness: -3, transparency: -3, efficiency: -3, robustness: -2 },
            'positive',
            'A neural network can learn very complex patterns when there is enough high-quality data and tuning.',
            {
                security:
                    'It can capture subtle combinations of timing, networks, movement, and support needs that simpler models may flatten.',
            },
            [
                {
                    relatedDimensions: ['security', 'robustness'],
                    entities: 'Teams handling especially complex signals',
                    impact:
                        'Teams are less likely to miss complex cases where risk depends on subtle combinations that simpler models would flatten away.',
                    example:
                        'If short-term risk depends on subtle combinations of timing, network structure, and changing needs, the neural model has more capacity to represent that pattern.',
                },
            ]
        ),
        negativeEffect: buildDirectionalTradeoffEffect(
            { security: 2, fairness: -3, transparency: -3, efficiency: -3, robustness: -2 },
            'negative',
            'Neural networks create the heaviest explanation, maintenance, and audit burden.',
            {
                fairness:
                    'The model can learn subtle proxy patterns for protected or disadvantaged groups that are hard to find and remove.',
                transparency:
                    'The learned representation is not human-readable, so explanations depend on simplified post-hoc summaries.',
                efficiency:
                    'Training, tuning, monitoring, and reproducing the model take more compute, expertise, and validation time.',
                robustness:
                    'On small or messy tabular datasets, the model can overfit noise and behave unpredictably when the data changes.',
            },
            [
                {
                    relatedDimensions: ['fairness', 'transparency'],
                    entities: 'People subject to high-stakes decisions',
                    impact:
                        'Affected people are more likely to face detention, supervision, or denial without an explanation they can meaningfully test, even if the model relied on hidden proxy patterns.',
                    example:
                        'A person challenging a high-risk classification may receive only a broad importance summary instead of an account they can meaningfully contest.',
                },
                {
                    relatedDimensions: ['efficiency'],
                    entities: 'Public-sector maintenance teams',
                    impact:
                        'Smaller agencies are more likely to delay updates or abandon close monitoring because the model is too expensive and time-consuming to maintain at the needed cadence.',
                    example:
                        'A monthly retraining cycle may require dedicated hardware time and a longer validation window that a smaller agency cannot easily sustain.',
                },
            ]
        ),
    },
};
