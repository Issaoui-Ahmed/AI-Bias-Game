import type { NodeTemplate } from './mlStudioCore';
import { NODE_OPTION_TRADEOFF_EFFECTS } from './nodeOptionTradeoffEffects';

export const ML_NODE_TEMPLATES: NodeTemplate[] = [
    {
        id: 'training-features-folder',
        pipelineId: 'training',
        label: 'Features Folder',
        shortLabel: 'Features',
        category: 'source',
        description: 'Choose the feature matrix file that will be used for model training.',
        inputTypes: [],
        outputTypes: ['dataset_features'],
    },
    {
        id: 'training-target-folder',
        pipelineId: 'training',
        label: 'Target Folder',
        shortLabel: 'Target',
        category: 'source',
        description: 'Choose the target or label file paired with the selected feature matrix.',
        inputTypes: [],
        outputTypes: ['dataset_target'],
    },
    {
        id: 'training-dataset-stage',
        pipelineId: 'training',
        label: 'Training Dataset',
        shortLabel: 'Dataset',
        category: 'transform',
        description: 'Combine the chosen features and target files into one training dataset.',
        inputTypes: ['dataset_features', 'dataset_target'],
        outputTypes: ['labeled_dataset'],
    },
    {
        id: 'feature-normalization',
        pipelineId: 'training',
        label: 'Preprocessing',
        shortLabel: 'Preprocess',
        category: 'transform',
        description: 'Prepare the assembled training dataset before fitting the model.',
        inputTypes: ['labeled_dataset'],
        outputTypes: ['features'],
        options: [
            {
                id: 'complete-case-filtering',
                label: 'Drop Incomplete Rows',
                description: 'Remove training rows with missing values instead of filling them in.',
                tradeoff:
                    'This keeps the data simple, but it can leave out the people with the least complete records.',
                explainerLinks: [
                    {
                        title: 'scikit-learn guide to missing values',
                        url: 'https://scikit-learn.org/stable/modules/impute.html',
                    },
                ],
                icon: 'droplets',
                impact: {
                    privacy: 1,
                    fairness: -3,
                    transparency: 3,
                    efficiency: 2,
                    robustness: -2,
                },
                peopleImpacts: [
                    'People with incomplete records may be left out of training entirely.',
                    'Groups with patchier records can become less visible, even if they are important to serve fairly.',
                ],
                pros: [
                    'Easy to explain because nothing is guessed.',
                    'Can reduce noise when only a few values are missing.',
                    'Keeps the dataset simple to review.',
                ],
                cons: [
                    'Can make the dataset much smaller.',
                    'Can leave out groups that already have weaker records.',
                    'Makes the model depend heavily on how complete the records are.',
                ],
                researchPapers: [
                    {
                        title: 'Analyzing the impact of missing values and selection bias on fairness',
                        url: 'https://link.springer.com/article/10.1007/s41060-021-00259-z',
                        note: 'Shows how missing values and selection effects can change both model performance and measured fairness.',
                    },
                    {
                        title: 'Assessing Fairness in the Presence of Missing Data',
                        url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9043798/',
                        note: 'Explains why fairness measurement depends on how missing data are represented and handled.',
                    },
                ],
            },
            {
                id: 'model-based-imputation',
                label: 'Fill Missing Values',
                description: 'Estimate missing values from the observed patterns in the rest of the dataset.',
                tradeoff:
                    'This keeps more people in the dataset, but some values are now educated guesses instead of known facts.',
                explainerLinks: [
                    {
                        title: 'scikit-learn guide to imputation',
                        url: 'https://scikit-learn.org/stable/modules/impute.html',
                    },
                    {
                        title: 'Iterative imputation example',
                        url: 'https://scikit-learn.org/stable/modules/generated/sklearn.impute.IterativeImputer.html',
                    },
                ],
                icon: 'sliders',
                impact: {
                    privacy: -1,
                    fairness: 1,
                    transparency: -2,
                    efficiency: -1,
                    robustness: 2,
                },
                peopleImpacts: [
                    'People with incomplete records stay represented instead of being removed from the dataset.',
                    'Some missing details are filled in with estimates, so a person may be partly represented by a guess.',
                ],
                pros: [
                    'Keeps more rows in the dataset.',
                    'Often works better than simply deleting incomplete rows.',
                    'Can make training more stable.',
                ],
                cons: [
                    'Makes the data harder to explain because some values are inferred.',
                    'Can affect fairness if some groups have more missing data than others.',
                    'Can hide poor data collection behind clean-looking numbers.',
                ],
                researchPapers: [
                    {
                        title: 'Impact of Imputation Strategies on Fairness in Machine Learning',
                        url: 'https://www.jair.org/index.php/jair/article/view/13197',
                        note: 'Directly studies how imputation choices can change both prediction quality and fairness outcomes.',
                    },
                    {
                        title: 'Analyzing the impact of missing values and selection bias on fairness',
                        url: 'https://link.springer.com/article/10.1007/s41060-021-00259-z',
                        note: 'Shows why missing-data handling should be treated as a modeling choice, not just cleanup.',
                    },
                ],
            },
            {
                id: 'alias-aware-deduplication',
                label: 'Merge Duplicate Records',
                description: 'Detect records that appear to describe the same person and combine them before training.',
                tradeoff:
                    'This can fix double counting, but mistakes can wrongly merge two people or split one person into two records.',
                explainerLinks: [
                    {
                        title: 'Python Record Linkage Toolkit',
                        url: 'https://recordlinkage.readthedocs.io/',
                    },
                ],
                icon: 'layers',
                impact: {
                    privacy: -2,
                    fairness: 2,
                    transparency: 1,
                    efficiency: -2,
                    robustness: 2,
                },
                peopleImpacts: [
                    'People are less likely to be counted twice when the same person appears under different records.',
                    'A bad match can wrongly merge two different people into one history.',
                ],
                pros: [
                    'Reduces double counting.',
                    'Can clean up records from different agencies.',
                    'Makes the model less sensitive to clerical errors.',
                ],
                cons: [
                    'Wrong matches can be serious and hard to spot later.',
                    'Record quality is not equally good for all groups.',
                    'It can be hard to explain why two records were merged.',
                ],
                researchPapers: [
                    {
                        title: 'Biases arising from linked administrative data for epidemiological research: a conceptual framework from registration to analyses',
                        url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9792414/',
                        note: 'Explains how linked administrative data can introduce bias before the model is trained.',
                    },
                    {
                        title: 'The importance of including aliases in data linkage with vulnerable populations',
                        url: 'https://link.springer.com/article/10.1186/s12874-018-0536-4',
                        note: 'Shows why alias handling can improve linkage while also changing whose records are matched.',
                    },
                ],
            },
            {
                id: 'class-reweighting',
                label: 'Boost Rare Cases',
                description: 'Increase the influence of rare outcome cases so they are not drowned out by common cases.',
                tradeoff:
                    'This helps the model notice rare but important events, but it can also make noisy labels matter too much.',
                explainerLinks: [
                    {
                        title: 'Oversampling strategies for imbalanced data',
                        url: 'https://imbalanced-learn.org/stable/over_sampling.html',
                    },
                ],
                icon: 'grid',
                impact: {
                    security: 2,
                    fairness: 1,
                    transparency: -2,
                    efficiency: -2,
                    robustness: -2,
                },
                peopleImpacts: [
                    'People connected to rare but serious harms are less likely to be ignored by the model.',
                    'If rare cases are poorly recorded, the model may give too much weight to unreliable examples.',
                ],
                pros: [
                    'Helps the model find rare events.',
                    'Stops common cases from drowning out uncommon ones.',
                    'Useful when the target is an important but rare harm.',
                ],
                cons: [
                    'Can make the model overfocus on a small number of examples.',
                    'Can make scores harder to interpret.',
                    'Can strengthen errors that are already in the rare labels.',
                ],
                researchPapers: [
                    {
                        title: 'SMOTE for high-dimensional class-imbalanced data',
                        url: 'https://bmcbioinformatics.biomedcentral.com/articles/10.1186/1471-2105-14-106',
                        note: 'Shows how synthetic oversampling can help rare classes while creating new modeling limits.',
                    },
                    {
                        title: 'Resampling approaches to handle class imbalance: a review from a data perspective',
                        url: 'https://journalofbigdata.springeropen.com/articles/10.1186/s40537-025-01119-4',
                        note: 'Reviews common ways to handle class imbalance and the tradeoffs they introduce.',
                    },
                ],
            },
            {
                id: 'outlier-winsorization',
                label: 'Cap Extreme Values',
                description: 'Cap unusually high or low values so a few extreme records do not dominate training.',
                tradeoff:
                    'This can protect the model from bad measurements, but it can also hide truly unusual cases that matter.',
                explainerLinks: [
                    {
                        title: 'SciPy winsorize reference',
                        url: 'https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.mstats.winsorize.html',
                    },
                ],
                icon: 'spark',
                impact: {
                    security: -1,
                    fairness: -2,
                    transparency: 1,
                    efficiency: 1,
                    robustness: 3,
                },
                peopleImpacts: [
                    'A few extreme records are less likely to shape decisions for everyone else.',
                    'People with genuinely unusual situations may have their circumstances softened or hidden in the data.',
                ],
                pros: [
                    'Makes the model less sensitive to bad extreme values.',
                    'Can make training more stable.',
                    'Reduces the impact of a few unusual data points.',
                ],
                cons: [
                    'May hide real rare cases, not just bad data.',
                    'Someone has to decide what counts as too extreme.',
                    'Can make the system less sensitive to urgent edge cases.',
                ],
                researchPapers: [
                    {
                        title: 'Winsorization for robust Bayesian neural networks',
                        url: 'https://doi.org/10.3390/e23111546',
                        note: 'Uses winsorization as an example of reducing the influence of extreme values in learning systems.',
                    },
                ],
            },
            {
                id: 'fairness-aware-reweighing',
                label: 'Rebalance for Fairness',
                description: 'Adjust case weights before training to reduce unfair outcome gaps between groups.',
                tradeoff:
                    'This can reduce unfair gaps, but it also changes the data on purpose, which can be harder to explain.',
                explainerLinks: [
                    {
                        title: 'AIF360 Reweighing documentation',
                        url: 'https://aif360.readthedocs.io/en/stable/modules/generated/aif360.sklearn.preprocessing.Reweighing.html',
                    },
                ],
                icon: 'wave',
                impact: {
                    fairness: 3,
                    transparency: -2,
                    efficiency: -2,
                    robustness: -1,
                },
                peopleImpacts: [
                    'Groups that are underrepresented or unfairly treated in the raw data can receive more balanced attention during training.',
                    'The adjustment can make the system harder to explain if people want to know exactly how the data was changed.',
                ],
                pros: [
                    'Makes fairness an explicit design choice.',
                    'Can reduce unfair gaps before training even starts.',
                    'Can be used with different model types.',
                ],
                cons: [
                    'Depends on which idea of fairness the team chooses.',
                    'May lower raw accuracy or create new tradeoffs.',
                    'Does not fix deeper problems in how the data was collected.',
                ],
                researchPapers: [
                    {
                        title: 'Data preprocessing techniques for classification without discrimination',
                        url: 'https://link.springer.com/article/10.1007/s10115-011-0463-8',
                        note: 'Foundational paper showing how preprocessing weights can reduce discrimination in classification.',
                    },
                ],
            },
            {
                id: 'missingness-indicators',
                label: 'Track Missing Values',
                description: 'Add indicator columns that tell the model which original values were missing.',
                tradeoff:
                    'This tells the model where information is missing, but missing data itself can become a risk signal.',
                explainerLinks: [
                    {
                        title: 'scikit-learn MissingIndicator reference',
                        url: 'https://scikit-learn.org/stable/modules/generated/sklearn.impute.MissingIndicator.html',
                    },
                ],
                icon: 'wave',
                impact: {
                    security: 1,
                    privacy: -1,
                    fairness: -2,
                    transparency: 2,
                    robustness: 2,
                },
                peopleImpacts: [
                    'The model can notice when missing information itself may signal a service gap or record problem.',
                    'People with patchier records may be treated differently because the absence of data becomes part of the score.',
                ],
                pros: [
                    'Keeps track of where the data is incomplete.',
                    'Can help when missingness itself tells you something.',
                    'Makes it clear which values were missing and later filled in.',
                ],
                cons: [
                    'Can turn weak records into a sign of risk.',
                    'Adds complexity without fixing the missing-data problem.',
                    'May worsen fairness if some groups are observed less than others.',
                ],
                researchPapers: [
                    {
                        title: 'Assessing Fairness in the Presence of Missing Data',
                        url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9043798/',
                        note: 'Useful background on how missingness can affect fairness assessment and modeling choices.',
                    },
                    {
                        title: 'Exploring the Inequitable Impact of Data Missingness on Fairness in Machine Learning',
                        url: 'https://doi.org/10.1109/MIS.2025.3549484',
                        note: 'Recent work showing that patterns of missing data can worsen fairness gaps.',
                    },
                ],
            },
        ],
    },
    {
        id: 'logistic-regression-trainer',
        pipelineId: 'training',
        label: 'Model',
        shortLabel: 'Model',
        category: 'model',
        description: 'Fit the training model on the prepared dataset.',
        inputTypes: ['features'],
        outputTypes: ['trained_model'],
        isTerminal: true,
        options: [
            {
                id: 'logistic-regression',
                label: 'Linear Scorecard',
                description: 'An interpretable linear model that turns each feature into a weighted contribution to the final score.',
                tradeoff:
                    'Easy to explain, but it may miss more complicated patterns in the data.',
                explainerLinks: [
                    {
                        title: 'scikit-learn LogisticRegression reference',
                        url: 'https://scikit-learn.org/stable/modules/generated/sklearn.linear_model.LogisticRegression.html',
                    },
                ],
                icon: 'logistic',
                impact: {
                    security: -2,
                    fairness: 2,
                    transparency: 3,
                    efficiency: 3,
                    robustness: -2,
                },
                peopleImpacts: [
                    'People are more likely to receive decisions that staff can explain in plain language.',
                    'The model may miss complex warning signs because it relies on simple relationships.',
                ],
                pros: [
                    'The easiest model to explain.',
                    'Fast to train.',
                    'Good when transparency matters most.',
                ],
                cons: [
                    'May miss more complex patterns.',
                    'Can seem cleaner simply because it does less.',
                    'May work poorly when the outcome depends on many factors working together.',
                ],
                researchPapers: [
                    {
                        title: 'Stop explaining black box machine learning models for high stakes decisions and use interpretable models instead',
                        url: 'https://www.nature.com/articles/s42256-019-0048-x',
                        note: 'Argues that high-stakes systems should prefer models that are interpretable by design when possible.',
                    },
                    {
                        title: 'Optimized scoring systems: toward trust in machine learning for healthcare and criminal justice',
                        url: 'https://pubsonline.informs.org/doi/10.1287/inte.2018.0940',
                        note: 'Shows how optimized scorecard-style models can support transparency in high-stakes domains.',
                    },
                ],
            },
            {
                id: 'decision-tree',
                label: 'Decision Tree',
                description: 'A rule-based model that splits the data into branches and follows if-then paths to a prediction.',
                tradeoff:
                    'Easy to read, but small changes in the data can lead to very different rules.',
                explainerLinks: [
                    {
                        title: 'scikit-learn DecisionTreeClassifier reference',
                        url: 'https://scikit-learn.org/stable/modules/generated/sklearn.tree.DecisionTreeClassifier.html',
                    },
                ],
                icon: 'tree',
                impact: {
                    security: 1,
                    fairness: -1,
                    transparency: 2,
                    efficiency: 2,
                    robustness: -3,
                },
                peopleImpacts: [
                    'Staff can point to clear rule-like steps when explaining why someone received a score.',
                    'Two similar people may receive different outcomes if one detail places them on opposite sides of a rule.',
                ],
                pros: [
                    'Easy for non-experts to follow.',
                    'Can capture simple decision rules well.',
                    'Usually easier to explain than more complex models.',
                ],
                cons: [
                    'Can change a lot when the data changes a little.',
                    'Can create sharp cutoffs that feel arbitrary.',
                    'Often performs worse than stronger model families.',
                ],
                researchPapers: [
                    {
                        title: 'Classification and regression trees',
                        url: 'https://www.nature.com/articles/nmeth.4370.pdf',
                        note: 'Concise reference explaining how CART-style decision trees split data into readable rules.',
                    },
                    {
                        title: 'A similarity measure to assess the stability of classification trees',
                        url: 'https://doi.org/10.1016/j.csda.2008.10.033',
                        note: 'Explains a key weakness of decision trees: small data changes can produce different trees.',
                    },
                ],
            },
            {
                id: 'gradient-boosted-trees',
                label: 'Gradient Boosted Trees',
                description: 'An ensemble model that combines many small trees so later trees correct errors from earlier ones.',
                tradeoff:
                    'Often performs very well, but it is much harder to explain because many small models work together.',
                explainerLinks: [
                    {
                        title: 'XGBoost documentation',
                        url: 'https://xgboost.readthedocs.io/en/stable/index.html',
                    },
                    {
                        title: 'XGBoost boosted-tree tutorials',
                        url: 'https://xgboost.readthedocs.io/en/stable/tutorials/',
                    },
                ],
                icon: 'boost',
                impact: {
                    security: 3,
                    fairness: -2,
                    transparency: -3,
                    efficiency: 1,
                    robustness: 2,
                },
                peopleImpacts: [
                    'The model may catch important patterns that simpler models overlook.',
                    'People may find it harder to understand or challenge a score because many small patterns are combined.',
                ],
                pros: [
                    'Often works very well on spreadsheet-style data.',
                    'Handles messy patterns better than simpler models.',
                    'Often gives strong accuracy without the full cost of a neural network.',
                ],
                cons: [
                    'Much harder to challenge than simpler models.',
                    'Simple summaries can make it seem more understandable than it really is.',
                    'Better accuracy does not remove unfairness in the data.',
                ],
                researchPapers: [
                    {
                        title: 'XGBoost: A Scalable Tree Boosting System',
                        url: 'https://www.kdd.org/kdd2016/papers/files/rfp0697-chenAemb.pdf',
                        note: 'Foundational paper for scalable gradient-boosted trees on tabular data.',
                    },
                    {
                        title: 'When Do Neural Nets Outperform Boosted Trees on Tabular Data?',
                        url: 'https://openreview.net/forum?id=CjVdXey4zT',
                        note: 'Large-scale comparison showing that boosted trees often remain competitive on tabular datasets.',
                    },
                ],
            },
            {
                id: 'deep-neural-networks',
                label: 'Neural Network',
                description: 'A flexible model that learns layered patterns from the data, usually with less direct interpretability.',
                tradeoff:
                    'Very flexible, but also the hardest to explain, and it is not always better than simpler options for this kind of data.',
                explainerLinks: [
                    {
                        title: 'scikit-learn MLPClassifier reference',
                        url: 'https://scikit-learn.org/stable/modules/generated/sklearn.neural_network.MLPClassifier.html',
                    },
                ],
                icon: 'neural',
                impact: {
                    security: 2,
                    fairness: -3,
                    transparency: -3,
                    efficiency: -3,
                    robustness: -2,
                },
                peopleImpacts: [
                    'The model may find complex patterns in rich data that simpler tools would miss.',
                    'People may have the hardest time understanding, trusting, or appealing a score from this model.',
                ],
                pros: [
                    'Can learn complex patterns.',
                    'Can be useful when the data is rich and complicated.',
                    'Leaves room for more advanced versions later.',
                ],
                cons: [
                    'Very hard to explain in a high-stakes setting.',
                    'Often slower and harder to tune.',
                    'May not be worth the added complexity if it only improves results a little.',
                ],
                researchPapers: [
                    {
                        title: 'When Do Neural Nets Outperform Boosted Trees on Tabular Data?',
                        url: 'https://openreview.net/forum?id=CjVdXey4zT',
                        note: 'Shows that neural networks do not automatically outperform boosted trees on tabular data.',
                    },
                    {
                        title: 'Stop explaining black box machine learning models for high stakes decisions and use interpretable models instead',
                        url: 'https://www.nature.com/articles/s42256-019-0048-x',
                        note: 'Relevant because less interpretable models raise the burden of justification in high-stakes domains.',
                    },
                ],
            },
        ],
    },
];

for (const template of ML_NODE_TEMPLATES) {
    if (!template.options) continue;

    template.options = template.options.map((option) => {
        const tradeoffEffects = NODE_OPTION_TRADEOFF_EFFECTS[option.id];
        return tradeoffEffects ? { ...option, ...tradeoffEffects } : option;
    });
}
