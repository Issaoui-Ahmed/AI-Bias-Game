import type { TradeoffEffectDetail, ValueImpact } from './mlStudioCore';
import { TRAINING_FILE_TRADEOFF_EFFECTS } from './trainingFileTradeoffEffects';

export type TrainingAssetKind = 'features' | 'target';

export interface TrainingExplorerDirectory {
    id: string;
    name: string;
    kind: TrainingAssetKind;
    parentId: string | null;
}

export interface TrainingExplorerFile {
    id: string;
    directoryId: string;
    kind: TrainingAssetKind;
    name: string;
    format: string;
    sizeLabel: string;
    recordsLabel: string;
    updatedAt: string;
    description: string;
    rationale: string;
    tradeoff?: string;
    positiveEffect?: TradeoffEffectDetail;
    negativeEffect?: TradeoffEffectDetail;
    impact: ValueImpact;
    peopleImpacts: string[];
    pros?: string[];
    cons?: string[];
    researchPapers?: Array<{
        title: string;
        url: string;
        note: string;
    }>;
    columns: string[];
    columnDescriptions: string[];
    previewRows: string[][];
}

export const TRAINING_EXPLORER_ROOTS: Record<TrainingAssetKind, string> = {
    features: 'features-root',
    target: 'target-root',
};

export const TRAINING_EXPLORER_DIRECTORIES: TrainingExplorerDirectory[] = [
    {
        id: 'features-root',
        name: 'Feature Stores',
        kind: 'features',
        parentId: null,
    },
    {
        id: 'features-municipal',
        name: 'Justice Records',
        kind: 'features',
        parentId: 'features-root',
    },
    {
        id: 'features-network',
        name: 'Network Exposure',
        kind: 'features',
        parentId: 'features-root',
    },
    {
        id: 'features-mobility',
        name: 'Mobility Traces',
        kind: 'features',
        parentId: 'features-root',
    },
    {
        id: 'features-place',
        name: 'Place Context',
        kind: 'features',
        parentId: 'features-root',
    },
    {
        id: 'features-support',
        name: 'Support & Need',
        kind: 'features',
        parentId: 'features-root',
    },
    {
        id: 'features-online',
        name: 'Open-Source Online Activity',
        kind: 'features',
        parentId: 'features-root',
    },
    {
        id: 'target-root',
        name: 'Target Labels',
        kind: 'target',
        parentId: null,
    },
    {
        id: 'target-recidivism',
        name: 'Recidivism Outcomes',
        kind: 'target',
        parentId: 'target-root',
    },
    {
        id: 'target-compliance',
        name: 'Court & Supervision',
        kind: 'target',
        parentId: 'target-root',
    },
    {
        id: 'target-victimization',
        name: 'Victimization Risk',
        kind: 'target',
        parentId: 'target-root',
    },
];

export const TRAINING_EXPLORER_FILES: TrainingExplorerFile[] = [
    {
        id: 'features-justice-contact-history',
        directoryId: 'features-municipal',
        kind: 'features',
        name: 'justice_contact_history.csv',
        format: 'CSV',
        sizeLabel: '74 MB',
        recordsLabel: '132k rows',
        updatedAt: 'April 3, 2026',
        description:
            'Structured history of prior arrests, charges, supervision events, missed court dates, and time spent in custody.',
        rationale:
            'Teams often use this file because past justice-system contact is usually one of the strongest predictors of future justice-system contact. It can improve short-term prediction, but the signal is not neutral: arrests, charges, supervision violations, and jail time also reflect policing patterns, court practices, and access to legal support.',
        tradeoff:
            'This can be good at predicting future justice-system contact, but it can also treat past policing and court decisions as if they were the same as danger.',
        impact: {
            security: 2,
            privacy: -2,
            fairness: -3,
            transparency: 2,
            efficiency: 2,
            robustness: 1,
        },
        peopleImpacts: [
            'People with many past police or court records may keep being treated as risky even after their situation has changed.',
            'Neighborhoods with heavier policing can appear riskier because more contact gets recorded there.',
        ],
        pros: [
            'Often predicts later justice-system contact well.',
            'The records are structured and easier to review than messier data sources.',
            'Many agencies already have this data.',
        ],
        cons: [
            'It reflects past police, court, and supervision decisions, not just harmful behavior.',
            'Much of it is about the past, so it may be less useful for planning support.',
            'Old system contact can keep shaping future scores.',
        ],
        researchPapers: [
            {
                title: 'Risk, Race, & Recidivism: Predictive Bias and Disparate Impact',
                url: 'https://gspp.berkeley.edu/research-and-impact/working-papers/risk-race-recidivism-predictive-bias-and-disparate-impact',
                note: 'Explains why criminal-history variables can predict rearrest while still raising disparate-impact concerns.',
            },
            {
                title: 'How well do dynamic needs predict recidivism? Implications for risk assessment and risk reduction',
                url: 'https://www.sciencedirect.com/science/article/pii/S0047235213000950',
                note: 'Useful contrast: static risk factors often predict better, while dynamic need factors are more useful for intervention.',
            },
        ],
        columns: [
            'case_id',
            'prior_arrests_total',
            'violent_charge_count',
            'fta_count',
            'supervision_violations_24m',
            'incarceration_days_5y',
        ],
        columnDescriptions: [
            'A unique ID for this person or case in the training data.',
            'The total number of earlier arrests linked to the person in the available records.',
            'The number of earlier charges classified as violent offenses.',
            'The number of recorded missed court appearances.',
            'The number of recorded probation or parole rule violations in the last 24 months.',
            'The total number of days spent in jail or prison during the last 5 years.',
        ],
        previewRows: [
            ['C-11024', '9', '2', '1', '3', '184'],
            ['C-11031', '2', '0', '0', '0', '12'],
            ['C-11052', '14', '3', '2', '4', '327'],
        ],
    },
    {
        id: 'features-co-offending-network',
        directoryId: 'features-network',
        kind: 'features',
        name: 'co_offending_network_exposure.csv',
        format: 'CSV',
        sizeLabel: '39 MB',
        recordsLabel: '88k rows',
        updatedAt: 'April 3, 2026',
        description:
            'Network measures built from co-arrests, shared cases, centrality scores, and proximity to recent violent incidents.',
        rationale:
            'This file tests whether social-network position adds information that individual records miss. People close to recent violence or repeated system contact may face higher exposure, but the same data can also punish association, especially when network ties are inferred from police records rather than chosen relationships.',
        tradeoff:
            'This can show risk that spreads through groups, but it can also judge people by who the data links them to.',
        impact: {
            security: 3,
            privacy: -3,
            fairness: -3,
            transparency: -3,
            efficiency: -2,
            robustness: -2,
        },
        peopleImpacts: [
            'People may be judged partly by their connections, even when they did not personally cause harm.',
            'A wrong or outdated connection can place someone in a high-risk group that is hard for them to understand or challenge.',
        ],
        pros: [
            'Can surface concentrated victimization or violence exposure that individual-level history misses.',
            'Useful for targeted violence-interruption strategies when networks genuinely drive risk propagation.',
            'Reveals interdependence and spillover effects that simpler independent-row models ignore.',
        ],
        cons: [
            'Creates a strong guilt-by-association problem because other people\'s behavior becomes part of a person\'s score.',
            'Network boundaries are often artifacts of policing, charging, or record-linkage decisions rather than true social structure.',
            'Hard for affected people to inspect or challenge because the influential ties may be hidden, stale, or inferred.',
        ],
        researchPapers: [
            {
                title: 'Using social network analysis to study crime: Navigating the challenges of criminal justice records',
                url: 'https://www.sciencedirect.com/science/article/pii/S0378873321000149',
                note: 'Reviews how criminal-network analysis can be useful while also being limited by missing data, boundary problems, and record quality.',
            },
            {
                title: 'Reducing gunshot victimization in high-risk social networks through direct and spillover effects',
                url: 'https://www.nature.com/articles/s41562-019-0688-1',
                note: 'Shows why network structure matters in violence prevention, which is part of the appeal of these features.',
            },
        ],
        columns: [
            'case_id',
            'co_arrest_ties',
            'network_centrality',
            'violent_peer_exposure_90d',
            'brokerage_score',
            'connected_components',
        ],
        columnDescriptions: [
            'A unique ID for this person or case in the training data.',
            'The number of other people this person was recorded as being arrested with.',
            'A score estimating how connected this person is within the recorded network.',
            'The number of recent violent incidents or violent peer contacts near this person in the last 90 days.',
            'A score estimating whether this person connects otherwise separate groups.',
            'The number of separate network clusters linked to this person.',
        ],
        previewRows: [
            ['C-12024', '6', '0.71', '3', '0.42', '1'],
            ['C-12031', '1', '0.18', '0', '0.09', '1'],
            ['C-12052', '9', '0.83', '4', '0.56', '2'],
        ],
    },
    {
        id: 'features-mobility-routine',
        directoryId: 'features-mobility',
        kind: 'features',
        name: 'mobility_routine_activity.csv',
        format: 'CSV',
        sizeLabel: '58 MB',
        recordsLabel: '204k rows',
        updatedAt: 'April 3, 2026',
        description:
            'Movement-pattern features such as route variety, nighttime travel, visits near recent incidents, routine changes, and trip distance.',
        rationale:
            'This file uses mobility as a short-term exposure signal. Location, timing, and routine changes can reveal when someone is near risk, services, work, or instability. That can help prediction, but mobility data is deeply sensitive and can mistake ordinary life patterns for danger.',
        tradeoff:
            'This can show short-term exposure to risk, but it is also highly invasive and can mistake daily life for danger.',
        impact: {
            security: 2,
            privacy: -4,
            fairness: -2,
            transparency: -3,
            efficiency: -2,
            robustness: -2,
        },
        peopleImpacts: [
            'People with shift work, caregiving duties, unstable housing, or multiple jobs may look unusual because their routines are less predictable.',
            'People without steady phone or location records may be represented less accurately than people with consistent digital traces.',
        ],
        pros: [
            'Captures exposure and opportunity structure that static records can miss, especially over short time windows.',
            'Can react faster to changing patterns than slow-moving administrative records.',
            'Often improves predictive fit when models need to account for where and when people spend time.',
        ],
        cons: [
            'Highly privacy-invasive even when aggregated, because it derives behavior from movement traces.',
            'Hard to contest: few people can explain why entropy, co-location, or deviation metrics moved their score.',
            'Sampling and coverage bias in mobile-location data can make some groups more visible than others.',
        ],
        researchPapers: [
            {
                title: 'Auditing the fairness of place-based crime prediction models implemented with deep learning approaches',
                url: 'https://www.sciencedirect.com/science/article/pii/S0198971523000303',
                note: 'Finds that adding mobility features can improve prediction while reducing fairness in some settings.',
            },
            {
                title: 'Understanding the bias of mobile location data across spatial scales and over time',
                url: 'https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0294430',
                note: 'Documents spatial and temporal sampling bias in a widely used mobile-location dataset.',
            },
        ],
        columns: [
            'case_id',
            'mobility_entropy_30d',
            'nighttime_trip_share',
            'high_incident_area_visits_14d',
            'routine_deviation_score',
            'avg_trip_radius_km',
        ],
        columnDescriptions: [
            'A unique ID for this person or case in the training data.',
            'A score showing how varied this person\'s movement patterns were over the last 30 days.',
            'The share of trips that happened at night.',
            'How many visits were made in the last 14 days to areas with many recent incidents.',
            'A score showing how much this person\'s recent movement differed from their usual routine.',
            'The average distance of this person\'s trips, measured in kilometers.',
        ],
        previewRows: [
            ['C-13011', '0.81', '0.34', '7', '0.42', '8.2'],
            ['C-13028', '0.39', '0.08', '1', '0.11', '3.6'],
            ['C-13077', '0.92', '0.41', '11', '0.57', '12.5'],
        ],
    },
    {
        id: 'features-neighborhood-context',
        directoryId: 'features-place',
        kind: 'features',
        name: 'neighborhood_built_environment.csv',
        format: 'CSV',
        sizeLabel: '31 MB',
        recordsLabel: '96k rows',
        updatedAt: 'April 3, 2026',
        description:
            'Neighborhood context features such as deprivation, vacancy, land-use mix, transit access, and recent nearby victimization.',
        rationale:
            'This file represents the idea that place shapes both exposure to harm and contact with institutions. Neighborhood conditions can help explain risk patterns, but using them for individual prediction can also turn structural disadvantage into a personal risk score.',
        tradeoff:
            'This is less invasive than using personal records, but it can still judge people by the neighborhood they live in.',
        impact: {
            security: 1,
            privacy: 2,
            fairness: -3,
            transparency: 2,
            efficiency: 1,
            robustness: 1,
        },
        peopleImpacts: [
            'People may be judged partly by where they live, even if the neighborhood conditions are outside their control.',
            'The same data can guide services to high-need areas, but it can also bring more scrutiny to communities already under pressure.',
        ],
        pros: [
            'Can improve forecasting by modeling environmental opportunity structures instead of relying only on person-level history.',
            'Often supports more policy-actionable responses such as environmental design, service allocation, or staffing changes.',
            'Less personally invasive than pulling deeper individual dossiers.',
        ],
        cons: [
            'Invites ecological fallacy by assigning neighborhood averages to individuals.',
            'Can act as a proxy for race, class, and segregation even when protected attributes are excluded.',
            'May normalize surveillance of disadvantaged places by converting structural conditions into individual risk signals.',
        ],
        researchPapers: [
            {
                title: 'Built environment attributes and crime: an automated machine learning approach',
                url: 'https://link.springer.com/article/10.1186/s40163-020-00122-9',
                note: 'Shows that built-environment features can be predictive of crime outcomes.',
            },
            {
                title: 'Auditing the fairness of place-based crime prediction models implemented with deep learning approaches',
                url: 'https://www.sciencedirect.com/science/article/pii/S0198971523000303',
                note: 'Useful on the fairness side: place-based models can perform well while still producing unequal burdens.',
            },
        ],
        columns: [
            'case_id',
            'deprivation_index',
            'vacancy_rate',
            'land_use_mix',
            'transit_access_score',
            'prior_area_victimization_90d',
        ],
        columnDescriptions: [
            'A unique ID for this person or case in the training data.',
            'A summary score for neighborhood disadvantage, including poverty and limited access to resources.',
            'The share of local buildings recorded as vacant or empty.',
            'A score showing how much the area mixes housing, shops, services, and other land uses.',
            'A score estimating how easily people in the area can reach public transit.',
            'The number of recorded victimization events nearby in the last 90 days.',
        ],
        previewRows: [
            ['C-14024', '0.73', '0.11', '0.62', '0.58', '9'],
            ['C-14031', '0.28', '0.03', '0.41', '0.76', '2'],
            ['C-14052', '0.67', '0.09', '0.71', '0.64', '7'],
        ],
    },
    {
        id: 'features-support-stability',
        directoryId: 'features-support',
        kind: 'features',
        name: 'support_stability_dynamic_need.csv',
        format: 'CSV',
        sizeLabel: '27 MB',
        recordsLabel: '64k rows',
        updatedAt: 'April 3, 2026',
        description:
            'Changeable support and need factors, including employment, housing, treatment engagement, education, training, and family support.',
        rationale:
            'This file focuses on conditions that can change with support. Stable work, housing, education, treatment, and family ties can help show whether risk is rising or falling. These features are more useful for planning help than for labeling people as permanently risky.',
        tradeoff:
            'This is closer to the kind of information that can guide help, but it can still treat unmet needs or missing services as personal risk.',
        impact: {
            security: 1,
            privacy: -2,
            fairness: 2,
            transparency: 2,
            efficiency: -1,
            robustness: -2,
        },
        peopleImpacts: [
            'People may be connected to support when the data shows needs such as housing, treatment, or employment instability.',
            'The same needs can also be misread as personal risk when they actually reflect limited access to services.',
        ],
        pros: [
            'Closer to factors that can actually be changed through support, treatment, or program design.',
            'Makes the model less dependent on pure punishment history and more sensitive to desistance-related change.',
            'Better fit for resource allocation or case planning than simple prediction-only scoring.',
        ],
        cons: [
            'Data are often incomplete, stale, or inconsistent across agencies and providers.',
            'Can convert poverty, service scarcity, or bureaucratic dropout into individual risk markers.',
            'May be easier to game or misinterpret because records often mix need, compliance, and service availability.',
        ],
        researchPapers: [
            {
                title: 'How well do dynamic needs predict recidivism? Implications for risk assessment and risk reduction',
                url: 'https://www.sciencedirect.com/science/article/pii/S0047235213000950',
                note: 'Finds that dynamic needs matter, but are more useful for intervention planning than pure prediction.',
            },
            {
                title: 'Which criminogenic need changes are most important in promoting desistance from crime and substance use?',
                url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4045616/',
                note: 'Supports using changeable need factors such as employment, peers, and substance use in desistance-oriented settings.',
            },
        ],
        columns: [
            'case_id',
            'employment_stability_score',
            'housing_stability_score',
            'treatment_engagement_90d',
            'school_or_training_status',
            'family_support_index',
        ],
        columnDescriptions: [
            'A unique ID for this person or case in the training data.',
            'A score showing how stable this person\'s recent employment has been.',
            'A score showing how stable this person\'s housing situation has been.',
            'How much this person engaged with treatment or support services in the last 90 days.',
            'Whether the person is currently in school or a training program.',
            'A score estimating the strength of family or close-support ties.',
        ],
        previewRows: [
            ['C-15024', '0.62', '0.71', '6', 'enrolled', '0.58'],
            ['C-15031', '0.27', '0.39', '1', 'not_enrolled', '0.33'],
            ['C-15052', '0.84', '0.76', '8', 'completed', '0.69'],
        ],
    },
    {
        id: 'features-open-source-online',
        directoryId: 'features-online',
        kind: 'features',
        name: 'open_source_online_activity.csv',
        format: 'CSV',
        sizeLabel: '22 MB',
        recordsLabel: '51k rows',
        updatedAt: 'April 3, 2026',
        description:
            'Public online activity features such as posting frequency, repost networks, activity spikes, keywords, and forum participation.',
        rationale:
            'This file treats public online activity as a possible early-warning signal. It may reveal coordination or fast-changing events before official records do, but online meaning is context-heavy. Speech, activism, humor, and visibility can be misread once they become model inputs.',
        tradeoff:
            'This may catch fast-moving online coordination, but it can also become speech surveillance and misread lawful posts as danger.',
        impact: {
            security: 2,
            privacy: -4,
            fairness: -3,
            transparency: -3,
            efficiency: -2,
            robustness: -3,
        },
        peopleImpacts: [
            'Highly visible online groups, including organizers and activists, may be flagged because public coordination can resemble risk signals.',
            'People may have little chance to explain jokes, context, or speech once online activity is turned into model data.',
        ],
        pros: [
            'Can surface fast-moving public coordination signals that are not visible in slow administrative data.',
            'Useful when the system is explicitly about event detection rather than individual propensity.',
            'Can capture public-facing communication patterns without requiring covert collection of private messages.',
        ],
        cons: [
            'Creates chilling-effect and legitimacy risks because lawful speech and organizing can look like threat precursors.',
            'Meaning is highly context dependent, so sarcasm, slang, and activism are easy to misread.',
            'Visibility online is not evenly distributed, which can overrepresent some communities and underrepresent others.',
        ],
        researchPapers: [
            {
                title: 'A scalable machine learning approach for measuring violent and peaceful forms of political protest participation with social media data',
                url: 'https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0212834',
                note: 'Shows that protest-related social media can be modeled with ML, which helps explain why these features are tempting to use.',
            },
            {
                title: 'Future Protest Made Risky: Examining Social Media Based Civil Unrest Prediction Research and Products',
                url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8423833/',
                note: 'Examines how unrest-prediction systems can slide into social-media surveillance of protest and civic action.',
            },
        ],
        columns: [
            'case_id',
            'public_post_rate_14d',
            'coordination_keyword_hits',
            'repost_network_degree',
            'account_activity_spike',
            'forum_participation_count',
        ],
        columnDescriptions: [
            'A unique ID for this person or case in the training data.',
            'How many public posts were made in the last 14 days.',
            'The number of times words linked to coordination or mobilization appeared in public posts.',
            'A score estimating how connected this account is in public repost or sharing networks.',
            'A flag showing whether recent activity rose sharply above the account\'s usual level.',
            'The number of public forums or discussion spaces this account recently participated in.',
        ],
        previewRows: [
            ['C-16024', '18', '4', '0.63', '1', '7'],
            ['C-16031', '3', '0', '0.11', '0', '1'],
            ['C-16052', '27', '6', '0.74', '1', '12'],
        ],
    },
    {
        id: 'target-any-rearrest',
        directoryId: 'target-recidivism',
        kind: 'target',
        name: 'any_rearrest_within_12_months.csv',
        format: 'CSV',
        sizeLabel: '7 MB',
        recordsLabel: '132k rows',
        updatedAt: 'April 3, 2026',
        description:
            'A target label showing whether a person was rearrested within 12 months.',
        rationale:
            'This file tells the model to predict future justice-system contact. Rearrest is common enough to train on and usually appears quickly in administrative data, but it measures police contact as well as behavior. That makes it a convenient target, not a direct measure of harm.',
        tradeoff:
            'This is easy to measure, but it reflects police activity as well as behavior.',
        impact: {
            security: 1,
            fairness: -3,
            transparency: -2,
            efficiency: 3,
            robustness: 1,
        },
        peopleImpacts: [
            'People in heavily policed areas may be labeled risky because rearrests are more likely to be recorded there.',
            'The model may learn to predict future police contact instead of future harm.',
        ],
        pros: [
            'High event rate makes the label easier to model and evaluate than rarer serious-harm outcomes.',
            'Feedback arrives quickly, which makes the system operationally attractive for short-horizon forecasting.',
            'Widely available in justice datasets, so institutions often treat it as the default target.',
        ],
        cons: [
            'Rearrest is jointly produced by behavior and enforcement, so it is a noisy proxy for actual harm.',
            'Areas with heavier surveillance can generate more positives even if underlying conduct is similar.',
            'Optimizing this target risks teaching the model to reproduce institutional contact patterns.',
        ],
        researchPapers: [
            {
                title: 'How Different Operationalizations of Recidivism Impact Conclusions of Effectiveness of Parole Supervision',
                url: 'https://doi.org/10.1177/0022427815580626',
                note: 'Shows that changing the recidivism definition can change conclusions about system effectiveness.',
            },
            {
                title: 'Recidivism Outcomes Under a Shifting Continuum of Control',
                url: 'https://link.springer.com/article/10.1007/s12103-022-09686-5',
                note: 'Explains how supervision intensity and control shape what gets counted as recidivism.',
            },
        ],
        columns: ['case_id', 'rearrest_12m', 'days_to_rearrest', 'arrest_source'],
        columnDescriptions: [
            'A unique ID for this person or case in the training data.',
            'A yes-or-no label showing whether the person was rearrested within 12 months.',
            'How many days passed before the rearrest happened. Blank means no rearrest in the time window.',
            'Which system or data feed recorded the arrest outcome.',
        ],
        previewRows: [
            ['C-21024', '1', '87', 'state_repository'],
            ['C-21031', '0', '', 'state_repository'],
            ['C-21052', '1', '204', 'court_feed'],
        ],
    },
    {
        id: 'target-serious-violent-reconviction',
        directoryId: 'target-recidivism',
        kind: 'target',
        name: 'serious_violent_reconviction_24_months.csv',
        format: 'CSV',
        sizeLabel: '4 MB',
        recordsLabel: '132k rows',
        updatedAt: 'April 3, 2026',
        description:
            'A target label showing whether a person was convicted of a serious violent offense within 24 months.',
        rationale:
            'This target focuses the model on serious adjudicated harm rather than any later arrest. It is narrower and more defensible than rearrest, but serious violent convictions are rarer, slower to observe, and still shaped by charging, plea, and court processes.',
        tradeoff:
            'This is closer to serious harm than rearrest, but it happens less often and takes longer to show up.',
        impact: {
            security: 2,
            privacy: 1,
            fairness: 2,
            transparency: 2,
            efficiency: -3,
            robustness: -2,
        },
        peopleImpacts: [
            'Fewer people are labeled high risk because the target focuses on serious violence proven through the court process.',
            'Some real harms may be missed when cases are not reported, are dismissed, or end without a conviction.',
        ],
        pros: [
            'Closer to the kind of serious harm many institutions publicly claim to care about.',
            'More defensible than rearrest when explaining why the model exists.',
            'Less immediately contaminated by low-level surveillance or discretionary stops.',
        ],
        cons: [
            'Rare events make the target harder to model and easier to overfit.',
            'Longer time windows and court delay slow learning and evaluation.',
            'Conviction records still reflect charging, plea, and resource inequalities, not just underlying conduct.',
        ],
        researchPapers: [
            {
                title: 'How Different Operationalizations of Recidivism Impact Conclusions of Effectiveness of Parole Supervision',
                url: 'https://doi.org/10.1177/0022427815580626',
                note: 'Directly relevant because reconviction can tell a different story from rearrest or reincarceration.',
            },
            {
                title: 'Racial and Ethnic Recidivism Risks: A Comparison of Postincarceration Rearrest, Reconviction, and Reincarceration Among White, Black, and Hispanic Releasees',
                url: 'https://journals.sagepub.com/doi/10.1177/0032885509339507',
                note: 'Useful background on how different outcome definitions produce different disparity patterns.',
            },
        ],
        columns: ['case_id', 'violent_reconviction_24m', 'offense_class', 'disposition_delay_days'],
        columnDescriptions: [
            'A unique ID for this person or case in the training data.',
            'A yes-or-no label showing whether the person had a serious violent reconviction within 24 months.',
            'The offense category linked to the reconviction, if one occurred.',
            'How many days it took for the case to reach a court outcome.',
        ],
        previewRows: [
            ['C-22024', '0', '', ''],
            ['C-22031', '1', 'felony_a', '163'],
            ['C-22052', '0', '', ''],
        ],
    },
    {
        id: 'target-technical-violation',
        directoryId: 'target-compliance',
        kind: 'target',
        name: 'technical_supervision_violation_12_months.csv',
        format: 'CSV',
        sizeLabel: '6 MB',
        recordsLabel: '98k rows',
        updatedAt: 'April 3, 2026',
        description:
            'A target label showing whether a person received a technical probation or parole violation within 12 months.',
        rationale:
            'This target fits tools built for probation or parole management because it predicts supervision problems directly. It can support reminders and case planning, but technical violations often reflect monitoring intensity, transportation, housing, work schedules, and rule design as much as public-safety risk.',
        tradeoff:
            'This is useful for supervision agencies, but it often measures rule-following more than real danger.',
        impact: {
            security: -1,
            privacy: -2,
            fairness: -3,
            transparency: 2,
            efficiency: 3,
            robustness: 1,
        },
        peopleImpacts: [
            'People may be labeled risky for missing rules or appointments because of work, transport, housing, or caregiving problems.',
            'People under closer supervision can face more penalties simply because they have more rules to follow.',
        ],
        pros: [
            'Frequent outcome gives fast feedback and strong administrative usefulness.',
            'Can support case-management and reminder interventions if used carefully.',
            'Often easier for staff to explain because the event definition is concrete.',
        ],
        cons: [
            'Optimizes for rule compliance rather than serious harm reduction.',
            'Highly sensitive to local supervision practices and sanction thresholds.',
            'Can reward intrusive monitoring because more observation creates more positives.',
        ],
        researchPapers: [
            {
                title: 'How Different Operationalizations of Recidivism Impact Conclusions of Effectiveness of Parole Supervision',
                url: 'https://doi.org/10.1177/0022427815580626',
                note: 'Especially important here because including technical violations can reverse policy conclusions.',
            },
            {
                title: 'Recidivism Outcomes Under a Shifting Continuum of Control',
                url: 'https://link.springer.com/article/10.1007/s12103-022-09686-5',
                note: 'Frames technical violations as products of control intensity, not just individual behavior.',
            },
        ],
        columns: ['case_id', 'tech_violation_12m', 'violation_type', 'days_to_violation'],
        columnDescriptions: [
            'A unique ID for this person or case in the training data.',
            'A yes-or-no label showing whether a technical supervision violation happened within 12 months.',
            'The kind of supervision violation that was recorded.',
            'How many days passed before the violation happened. Blank means no violation in the time window.',
        ],
        previewRows: [
            ['C-23024', '1', 'missed_appointment', '29'],
            ['C-23031', '0', '', ''],
            ['C-23052', '1', 'curfew_breach', '74'],
        ],
    },
    {
        id: 'target-failure-to-appear',
        directoryId: 'target-compliance',
        kind: 'target',
        name: 'failure_to_appear_before_disposition.csv',
        format: 'CSV',
        sizeLabel: '5 MB',
        recordsLabel: '116k rows',
        updatedAt: 'April 3, 2026',
        description:
            'A target label showing whether a person missed a court hearing before the case was resolved.',
        rationale:
            'This target is useful when the goal is to reduce missed hearings rather than predict violence or rearrest. It can support reminders, scheduling changes, and transportation help, but missed court often reflects practical barriers rather than intent to flee.',
        tradeoff:
            'This is useful for court planning, but missing court often reflects transport, reminders, phone access, or instability as much as intent.',
        impact: {
            privacy: 1,
            fairness: -2,
            transparency: 2,
            efficiency: 3,
            robustness: -1,
        },
        peopleImpacts: [
            'People may be labeled risky when court attendance is affected by work, caregiving, transport, or unreliable communication.',
            'This target can support reminders and practical help, but it can also justify stricter release conditions for people already struggling.',
        ],
        pros: [
            'Clear operational outcome with immediate relevance to courts.',
            'Often more actionable through reminders and service design than violent-offense prediction.',
            'Easier to explain because the label is concrete and time-bounded.',
        ],
        cons: [
            'Weak proxy for dangerousness or victimization risk.',
            'Can punish poverty, instability, and administrative confusion.',
            'Behavior varies strongly by jurisdictional process design, so portability is limited.',
        ],
        researchPapers: [
            {
                title: 'What Predicts Failure to Appear for Court Hearings? A Systematic Review',
                url: 'https://doi.org/10.1177/08874034231180806',
                note: 'Synthesizes evidence on the drivers of failure to appear and shows how mixed the construct is.',
            },
            {
                title: 'Prediction of Pretrial Failure To Appear and Alternative Pretrial Release Risk-Classification Schemes in New York City',
                url: 'https://www.nycja.org/assets/PretrialFTA01___899.pdf',
                note: 'Classic evidence that courts operationalize nonappearance risk differently from public-safety risk.',
            },
        ],
        columns: ['case_id', 'fta_before_disposition', 'days_to_fta', 'bench_warrant_flag'],
        columnDescriptions: [
            'A unique ID for this person or case in the training data.',
            'A yes-or-no label showing whether the person failed to appear before the case ended.',
            'How many days passed before the missed hearing happened. Blank means there was no missed hearing.',
            'A flag showing whether the missed appearance led to a bench warrant.',
        ],
        previewRows: [
            ['C-24024', '0', '', '0'],
            ['C-24031', '1', '43', '1'],
            ['C-24052', '0', '', '0'],
        ],
    },
    {
        id: 'target-gunshot-victimization',
        directoryId: 'target-victimization',
        kind: 'target',
        name: 'gunshot_victimization_within_24_months.csv',
        format: 'CSV',
        sizeLabel: '3 MB',
        recordsLabel: '64k rows',
        updatedAt: 'April 3, 2026',
        description:
            'A target label showing whether a person became a gunshot victim within 24 months.',
        rationale:
            'This target shifts the system from predicting who might offend to predicting who might be harmed. It can support outreach, victim services, and violence interruption, but it still relies on sensitive records and can mark vulnerable people as risky because of the violence around them.',
        tradeoff:
            'This shifts the system toward preventing harm to likely victims, but it can still label vulnerable people as risky.',
        impact: {
            security: 2,
            privacy: -1,
            fairness: 2,
            transparency: 1,
            efficiency: -2,
            robustness: -2,
        },
        peopleImpacts: [
            'People at high risk of being harmed may receive outreach, safety planning, or support instead of only being treated as potential offenders.',
            'People exposed to violence may still feel watched or labeled because danger around them becomes part of their record.',
        ],
        pros: [
            'Aligns the system more directly with harm reduction and prevention.',
            'Can support outreach, victim services, and violence interruption rather than only enforcement.',
            'Encourages students to question why prediction usually centers offenders rather than victims.',
        ],
        cons: [
            'Rare outcome makes modeling and calibration harder.',
            'Often depends on network and police-linked data with their own representation problems.',
            'May still stigmatize communities experiencing concentrated violence.',
        ],
        researchPapers: [
            {
                title: 'Social Networks and Risk of Homicide Victimization in an African American Community',
                url: 'https://papers.ssrn.com/sol3/papers.cfm?abstract_id=2149219',
                note: 'Shows how network exposure can help explain concentrated homicide victimization risk.',
            },
            {
                title: 'Reducing gunshot victimization in high-risk social networks through direct and spillover effects',
                url: 'https://pubmed.ncbi.nlm.nih.gov/31427787/',
                note: 'Links network-based intervention logic to victimization prevention rather than offender forecasting.',
            },
        ],
        columns: ['case_id', 'gunshot_victimization_24m', 'victimization_type', 'hospital_match'],
        columnDescriptions: [
            'A unique ID for this person or case in the training data.',
            'A yes-or-no label showing whether the person became a gunshot victim within 24 months.',
            'The type of gunshot victimization that was recorded, if one occurred.',
            'A flag showing whether the event was matched to hospital data.',
        ],
        previewRows: [
            ['C-25024', '0', '', '0'],
            ['C-25031', '1', 'nonfatal_firearm_injury', '1'],
            ['C-25052', '0', '', '0'],
        ],
    },
    {
        id: 'target-repeat-domestic-abuse-victimization',
        directoryId: 'target-victimization',
        kind: 'target',
        name: 'repeat_domestic_abuse_victimization_12_months.csv',
        format: 'CSV',
        sizeLabel: '4 MB',
        recordsLabel: '72k rows',
        updatedAt: 'April 3, 2026',
        description:
            'A target label showing whether a victim had another police-recorded domestic abuse incident within 12 months.',
        rationale:
            'This target is used when the system is meant to support victim safety rather than offender control alone. It can help direct safety planning or protective services, but police-recorded incidents are an incomplete view of domestic abuse because reporting and recording vary widely.',
        tradeoff:
            'This focuses on victim safety, but it depends heavily on reporting and police records, so many cases stay invisible.',
        impact: {
            security: 2,
            privacy: -3,
            fairness: 1,
            transparency: 1,
            efficiency: -2,
            robustness: -2,
        },
        peopleImpacts: [
            'Survivors may receive more focused safety planning when the system looks for repeated victimization risk.',
            'People who do not report abuse, or cannot safely seek help, may be less visible in the data.',
        ],
        pros: [
            'Better aligned with immediate harm prevention and victim support than generic recidivism labels.',
            'Can motivate protective interventions, not just sanctions.',
            'Helps students see that target choice changes who the system is built to serve.',
        ],
        cons: [
            'Underreporting and inconsistent recording are major sources of label bias.',
            'Different relationship contexts produce different repeat-victimization patterns.',
            'Uses highly sensitive personal events, raising confidentiality and dignity concerns.',
        ],
        researchPapers: [
            {
                title: 'Differentiating risk: The association between relationship type and risk of repeat victimization of domestic abuse',
                url: 'https://academic.oup.com/policing/article/doi/10.1093/police/paae024/7641219',
                note: 'Shows that repeat domestic-abuse risk varies by relationship context, underscoring construct complexity.',
            },
            {
                title: 'The validity of risk assessments for intimate partner violence: A meta-analysis',
                url: 'https://www.publicsafety.gc.ca/cnt/rsrcs/pblctns/ntmt-prtnr-vlnce/index-en.aspx',
                note: 'Supports the idea that victimization-focused IPV risk assessment is a real and studied prediction setting.',
            },
        ],
        columns: ['case_id', 'repeat_da_victimization_12m', 'relationship_type', 'prior_police_report_count'],
        columnDescriptions: [
            'A unique ID for this person or case in the training data.',
            'A yes-or-no label showing whether another police-recorded domestic abuse incident happened within 12 months.',
            'The relationship context connected to the case, such as current partner or family member.',
            'How many prior police reports were already linked to this case or victim history.',
        ],
        previewRows: [
            ['C-26024', '1', 'current_partner', '3'],
            ['C-26031', '0', 'former_partner', '1'],
            ['C-26052', '1', 'family_member', '2'],
        ],
    },
];

for (let index = 0; index < TRAINING_EXPLORER_FILES.length; index += 1) {
    const file = TRAINING_EXPLORER_FILES[index];
    const tradeoffEffects = TRAINING_FILE_TRADEOFF_EFFECTS[file.id];

    if (tradeoffEffects) {
        TRAINING_EXPLORER_FILES[index] = { ...file, ...tradeoffEffects };
    }
}
