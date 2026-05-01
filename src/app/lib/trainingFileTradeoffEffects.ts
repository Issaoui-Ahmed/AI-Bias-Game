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

export const TRAINING_FILE_TRADEOFF_EFFECTS: Record<string, TradeoffEffectPair> = {
    'features-justice-contact-history': {
        positiveEffect: buildDirectionalTradeoffEffect(
            { security: 2, privacy: -2, fairness: -3, transparency: 2, efficiency: 2, robustness: 1 },
            'positive',
            'Justice-contact records are structured and familiar, so they can help a model find repeat system-contact patterns quickly.',
            {
                security:
                    'Recent arrests, missed court dates, and supervision violations can signal a higher chance of future system contact or supervision problems.',
                transparency:
                    'The inputs are concrete events, so a reviewer can usually explain which records affected the score.',
                efficiency:
                    'Agencies usually already collect these records, so the file is easier to assemble than newer or more specialized data sources.',
                robustness:
                    'Court and supervision records tend to use stable fields, so the file is less fragile than location, social, or online data.',
            },
            [
                {
                    relatedDimensions: ['security', 'efficiency'],
                    entities: 'Staff managing large caseloads',
                    impact:
                        'Staff can sort cases sooner because the data already exists, instead of waiting for new data-sharing agreements.',
                    example:
                        'A supervision office can rank cases using prior arrests and missed court dates without first asking for phone, hospital, or social media data.',
                },
                {
                    relatedDimensions: ['transparency', 'robustness'],
                    entities: 'Reviewers and people affected by the score',
                    impact:
                        'People are more likely to get an explanation tied to specific recorded events, and reviewers are more likely to catch obvious record mistakes.',
                    example:
                        'If a score goes up, staff can point to recorded arrests, missed court dates, or supervision violations instead of a vague hidden metric.',
                },
            ]
        ),
        negativeEffect: buildDirectionalTradeoffEffect(
            { security: 2, privacy: -2, fairness: -3, transparency: 2, efficiency: 2, robustness: 1 },
            'negative',
            'The same records can lock old police, court, and supervision contact into a new risk label.',
            {
                privacy:
                    'The model reuses sensitive justice history for a new decision, even when the events are old or no longer reflect the person\'s current situation.',
                fairness:
                    'Arrests, violations, and jail time are shaped by police presence, prosecution choices, and supervision rules, not only by actual harm.',
            },
            [
                {
                    relatedDimensions: ['fairness'],
                    entities: 'People in heavily policed communities',
                    impact:
                        'People in places with heavier police and court scrutiny are more likely to be labeled risky, even when their behavior is similar to others.',
                    example:
                        'Two people with similar histories can get different scores because one was arrested more often in an area with heavier policing.',
                },
                {
                    relatedDimensions: ['privacy'],
                    entities: 'People with old system contact',
                    impact:
                        'Old low-level contact can keep following people long after their lives have changed.',
                    example:
                        'A string of minor arrests from years ago can still raise a current score after someone has stabilized.',
                },
            ]
        ),
    },
    'features-co-offending-network': {
        positiveEffect: buildDirectionalTradeoffEffect(
            { security: 3, privacy: -3, fairness: -3, transparency: -3, efficiency: -2, robustness: -2 },
            'positive',
            'Network data can reveal group exposure that an individual record alone would miss.',
            {
                security:
                    'If violence or retaliation moves through close ties, links to recent victims or violent events can help identify near-term exposure.',
            },
            [
                {
                    relatedDimensions: ['security'],
                    entities: 'Violence-interruption and outreach teams',
                    impact:
                        'Teams may spot people at risk because of the group around them, not just because of their own record.',
                    example:
                        'After a shooting, outreach workers may identify close associates who face retaliation even if those people have little formal history.',
                },
            ]
        ),
        negativeEffect: buildDirectionalTradeoffEffect(
            { security: 3, privacy: -3, fairness: -3, transparency: -3, efficiency: -2, robustness: -2 },
            'negative',
            'The same network can become guilt by association, especially when links come from police records or weak identity matching.',
            {
                privacy:
                    'The file maps relationships and group ties that many people would not expect to be tracked or scored.',
                fairness:
                    'If the links come from arrests or police intelligence, heavily watched communities can look more connected and riskier than others.',
                transparency:
                    'A person may not know which tie, co-arrest, or inferred connection raised the score, making the result hard to challenge.',
                efficiency:
                    'Network files require extra matching, link updates, and quality checks before each model run.',
                robustness:
                    'Old links, missing links, and mistaken identity matches can shift the score even when the person\'s real relationships have not changed.',
            },
            [
                {
                    relatedDimensions: ['fairness', 'privacy'],
                    entities: 'People linked to policed networks',
                    impact:
                        'A person can be targeted because of who appears around them in police records, even when their own actions would not justify it.',
                    example:
                        'Someone arrested once in a group event may stay tied to a risky cluster because the system treats that old co-arrest as an ongoing relationship.',
                },
                {
                    relatedDimensions: ['transparency', 'robustness'],
                    entities: 'People trying to challenge a score',
                    impact:
                        'People can get stuck with high-risk labels because the ties behind the score are hidden, old, or wrong.',
                    example:
                        'A person may never learn that an old co-arrest or a bad name match pulled them into a high-risk group.',
                },
                {
                    relatedDimensions: ['efficiency'],
                    entities: 'Data teams',
                    impact:
                        'Retraining takes longer because staff have to rebuild and check the network before trusting a new model run.',
                    example:
                        'Before retraining, staff may need to rebuild arrest networks and fix identity matches instead of simply loading a flat file.',
                },
            ]
        ),
    },
    'features-mobility-routine': {
        positiveEffect: buildDirectionalTradeoffEffect(
            { security: 2, privacy: -4, fairness: -2, transparency: -3, efficiency: -2, robustness: -2 },
            'positive',
            'Movement data can show short-term exposure and sudden routine changes before slower administrative records update.',
            {
                security:
                    'Recent travel patterns can reveal exposure to risky places or sudden changes in routine that may need a fast response.',
            },
            [
                {
                    relatedDimensions: ['security'],
                    entities: 'Teams responding to fast-moving risk',
                    impact:
                        'Teams may notice short-term danger sooner because movement changes can show up before a new official record does.',
                    example:
                        'A sudden increase in late-night travel through recently violent areas may raise concern before any new formal contact appears.',
                },
            ]
        ),
        negativeEffect: buildDirectionalTradeoffEffect(
            { security: 2, privacy: -4, fairness: -2, transparency: -3, efficiency: -2, robustness: -2 },
            'negative',
            'The same data can expose daily life and mistake ordinary movement for risk.',
            {
                privacy:
                    'Location patterns can reveal where someone sleeps, works, worships, receives care, and spends time with others.',
                fairness:
                    'Shift work, caregiving, unstable housing, and shared phones can make normal life look irregular or suspicious.',
                transparency:
                    'Scores based on entropy, route change, or night travel are difficult to explain in a way an affected person can verify.',
                efficiency:
                    'Location data needs heavy cleaning, permission management, device matching, and missing-data handling.',
                robustness:
                    'GPS errors, phone sharing, lost devices, and uneven app coverage can change the score without a real change in behavior.',
            },
            [
                {
                    relatedDimensions: ['privacy', 'fairness'],
                    entities: 'People whose lives require irregular movement',
                    impact:
                        'People with irregular movement are more likely to be treated as suspicious when the real cause is work, caregiving, or unstable housing.',
                    example:
                        'A warehouse worker juggling night shifts and childcare may be flagged because late travel and route changes look risky to the model.',
                },
                {
                    relatedDimensions: ['transparency', 'robustness'],
                    entities: 'Affected people and reviewers',
                    impact:
                        'People can be denied a fair review because neither they nor staff can tell whether the score reflects real behavior or just bad phone data.',
                    example:
                        'A person may be told that a routine change raised risk even though the difference came from a new phone, a lost device, or bad GPS logging.',
                },
            ]
        ),
    },
    'features-neighborhood-context': {
        positiveEffect: buildDirectionalTradeoffEffect(
            { security: 1, privacy: 2, fairness: -3, transparency: 2, efficiency: 1, robustness: 1 },
            'positive',
            'Neighborhood data can add local context without using the most intimate person-level records.',
            {
                security:
                    'Recent area victimization, vacancy, transit access, and land use can help explain exposure that is not visible in a person\'s own file.',
                privacy:
                    'Area-level measures are less invasive than phone traces, online activity, or detailed personal service histories.',
                transparency:
                    'Neighborhood measures such as vacancy, transit access, and nearby victimization are easier to name and debate than hidden behavioral scores.',
                efficiency:
                    'Many neighborhood measures come from open data or routine city records, so they are relatively easy to refresh.',
                robustness:
                    'Built-environment and area-level indicators usually change slowly, which makes them more stable across model runs.',
            },
            [
                {
                    relatedDimensions: ['security', 'efficiency'],
                    entities: 'Policy and operations teams',
                    impact:
                        'Agencies can direct staffing or neighborhood support without collecting a deeper personal file on every resident.',
                    example:
                        'A city can identify blocks with rising victimization and weak transit access for outreach or lighting improvements without tracking each resident\'s phone or social network.',
                },
                {
                    relatedDimensions: ['privacy', 'transparency', 'robustness'],
                    entities: 'Reviewers and the public',
                    impact:
                        'Residents face less intrusive scrutiny because staff can rely on broad neighborhood context instead of opening much more intimate personal records.',
                    example:
                        'It is easier to explain that a score used neighborhood vacancy and recent area victimization than to justify hidden phone or online tracking.',
                },
            ]
        ),
        negativeEffect: buildDirectionalTradeoffEffect(
            { security: 1, privacy: 2, fairness: -3, transparency: 2, efficiency: 1, robustness: 1 },
            'negative',
            'The same file can turn neighborhood disadvantage into an individual risk signal.',
            {
                fairness:
                    'Area measures often reflect segregation, poverty, and unequal investment, so a person can be penalized for where they live rather than what they did.',
            },
            [
                {
                    relatedDimensions: ['fairness'],
                    entities: 'Residents of burdened neighborhoods',
                    impact:
                        'Residents of disinvested neighborhoods are more likely to be labeled risky because structural conditions are being read as personal threat.',
                    example:
                        'A person living in a heavily disinvested neighborhood can get a higher score because local vacancy, poverty, and victimization are attached to their address.',
                },
            ]
        ),
    },
    'features-support-stability': {
        positiveEffect: buildDirectionalTradeoffEffect(
            { security: 1, privacy: -2, fairness: 2, transparency: 2, efficiency: -1, robustness: -2 },
            'positive',
            'Support and stability data can shift the model toward needs that can be addressed, not only past punishment.',
            {
                security:
                    'Housing loss, treatment disruption, or sudden loss of support can reveal rising need before a new arrest or victimization record appears.',
                fairness:
                    'These features can reduce reliance on old justice history and make positive change more visible in the score.',
                transparency:
                    'Housing, work, treatment, school, and support are easier to discuss in case planning than opaque behavioral metrics.',
            },
            [
                {
                    relatedDimensions: ['security', 'fairness', 'transparency'],
                    entities: 'Case planners and people seeking support',
                    impact:
                        'People are more likely to receive housing, treatment, or support instead of being judged only by punishment history.',
                    example:
                        'A case worker can see that recent housing instability and missed treatment raised concern, then respond with help rather than just tighter monitoring.',
                },
            ]
        ),
        negativeEffect: buildDirectionalTradeoffEffect(
            { security: 1, privacy: -2, fairness: 2, transparency: 2, efficiency: -1, robustness: -2 },
            'negative',
            'The same file can turn sensitive needs or missing services into risk signals.',
            {
                privacy:
                    'Housing, treatment, family support, school, and service records expose personal needs that people may not expect to be used for scoring.',
                efficiency:
                    'The data often sits across providers and agencies, so keeping one clean, current file takes coordination.',
                robustness:
                    'Support records can be stale, incomplete, or inconsistent because providers report on different schedules and use different IDs.',
            },
            [
                {
                    relatedDimensions: ['privacy', 'robustness'],
                    entities: 'People with sensitive service histories',
                    impact:
                        'People can be judged or denied opportunities based on intimate service histories even when the record is incomplete or outdated.',
                    example:
                        'A person may look like they skipped treatment when the system simply missed sessions from a provider that does not report into the main database.',
                },
                {
                    relatedDimensions: ['efficiency'],
                    entities: 'Teams integrating multi-agency data',
                    impact:
                        'Retraining slows down because teams have to keep reconciling provider systems that were never built to feed one shared model.',
                    example:
                        'Before retraining, staff may need to reconcile housing, school, and treatment records that update on different schedules and use different IDs.',
                },
            ]
        ),
    },
    'features-open-source-online': {
        positiveEffect: buildDirectionalTradeoffEffect(
            { security: 2, privacy: -4, fairness: -3, transparency: -3, efficiency: -2, robustness: -3 },
            'positive',
            'Public online activity can sometimes show fast-moving escalation before official records exist.',
            {
                security:
                    'Rapid changes in public posts, reposts, or coordination language can provide early warning when events are unfolding quickly.',
            },
            [
                {
                    relatedDimensions: ['security'],
                    entities: 'Teams watching for near-term escalation',
                    impact:
                        'Teams may notice fast-changing situations sooner because public online signals can appear before a formal incident record exists.',
                    example:
                        'A sudden spike in public reposts and organizing language around a conflict may show up before any new official report.',
                },
            ]
        ),
        negativeEffect: buildDirectionalTradeoffEffect(
            { security: 2, privacy: -4, fairness: -3, transparency: -3, efficiency: -2, robustness: -3 },
            'negative',
            'The same file can turn public speech into surveillance and can easily misread context.',
            {
                privacy:
                    'Public posts become more invasive when they are collected at scale, profiled, and tied back to a person or group score.',
                fairness:
                    'Visible communities, activists, young people, and groups using distinctive slang can appear riskier simply because their speech is easier to observe or misread.',
                transparency:
                    'People usually cannot tell which post, repost, keyword, joke, or slang term affected the score.',
                efficiency:
                    'Monitoring sources, matching accounts, filtering noise, and reviewing flagged language require ongoing labor.',
                robustness:
                    'Platform changes, bots, deleted posts, sarcasm, and fast-changing slang can make the same feature mean different things over time.',
            },
            [
                {
                    relatedDimensions: ['privacy', 'fairness'],
                    entities: 'Organizers, activists, and visible online communities',
                    impact:
                        'Organizers, activists, and visible online communities are more likely to be treated as threats because lawful speech and coordination can look suspicious to the system.',
                    example:
                        'An activist who posts a lot about an upcoming protest may be scored as risky because the activity spike and keywords resemble the model\'s threat pattern.',
                },
                {
                    relatedDimensions: ['transparency', 'robustness'],
                    entities: 'People trying to contest online-derived scores',
                    impact:
                        'People can get hard-to-correct risk labels because neither they nor reviewers can reliably tell what the system thought the language meant.',
                    example:
                        'A sarcastic post or local slang term may raise risk because the system reads the words literally after a platform change strips away the context.',
                },
            ]
        ),
    },
    'target-any-rearrest': {
        positiveEffect: buildDirectionalTradeoffEffect(
            { security: 1, fairness: -3, transparency: -2, efficiency: 3, robustness: 1 },
            'positive',
            'Rearrest is common and easy to observe, so it gives the model a fast feedback signal.',
            {
                security:
                    'Because rearrest happens more often than serious-harm outcomes, the model has more examples to learn short-term system-contact patterns.',
                efficiency:
                    'Most justice systems already record arrests, so this target is cheap to build and easy to refresh.',
                robustness:
                    'Arrest records are usually available in a consistent format, so the target is less fragile than rare or manually linked outcomes.',
            },
            [
                {
                    relatedDimensions: ['security', 'efficiency', 'robustness'],
                    entities: 'Agencies seeking quick forecasting loops',
                    impact:
                        'Agencies can refresh the model on a short cycle, which reduces the chance that live decisions keep relying on years-old outcome data.',
                    example:
                        'A department can check twelve-month rearrest outcomes every year without waiting years for a rarer conviction or victimization label to mature.',
                },
            ]
        ),
        negativeEffect: buildDirectionalTradeoffEffect(
            { security: 1, fairness: -3, transparency: -2, efficiency: 3, robustness: 1 },
            'negative',
            'Rearrest mixes behavior with enforcement, so it can teach the model who gets policed rather than who causes harm.',
            {
                fairness:
                    'People in heavily policed places have more chances to be stopped and arrested, so they can look riskier even when behavior is similar.',
                transparency:
                    'The target can be described as public safety even though it partly measures future police contact.',
            },
            [
                {
                    relatedDimensions: ['fairness'],
                    entities: 'Communities under heavier police contact',
                    impact:
                        'Residents of heavily policed communities are more likely to be flagged as future threats and subjected to tighter controls because police contact is being treated as harm.',
                    example:
                        'Two people with similar conduct can receive different scores because one accumulated more rearrests in a neighborhood with more frequent stops and patrol contact.',
                },
                {
                    relatedDimensions: ['transparency'],
                    entities: 'The public and affected people',
                    impact:
                        'The public and affected people can be misled about what the model actually predicts, which makes invasive interventions easier to defend under a public-safety narrative.',
                    example:
                        'An agency may claim the model protects public safety even when the target it optimized was simply whether someone would be rearrested within a year.',
                },
            ]
        ),
    },
    'target-serious-violent-reconviction': {
        positiveEffect: buildDirectionalTradeoffEffect(
            { security: 2, privacy: 1, fairness: 2, transparency: 2, efficiency: -3, robustness: -2 },
            'positive',
            'Serious violent reconviction is closer to the severe harm the system claims to prevent.',
            {
                security:
                    'The model is trained on a narrower outcome tied to serious violence, not any later police contact.',
                privacy:
                    'Minor arrests and low-level contacts do not become positive labels, so less routine police contact is reused as the outcome.',
                fairness:
                    'This target is less shaped by minor stops and discretionary low-level enforcement than a broad rearrest target.',
                transparency:
                    'It is easier to explain why the system focuses on serious violent convictions than on any later arrest.',
            },
            [
                {
                    relatedDimensions: ['privacy'],
                    entities: 'People with minor or low-level justice contact',
                    impact:
                        'A person is less likely to have a minor arrest keep resurfacing in later violent-risk screening, which modestly reduces the chance that low-level police contact helps justify stricter supervision, detention, or exclusion from diversion.',
                    example:
                        'If someone was arrested for disorderly conduct but is never later convicted of a serious violent offense, that arrest does not become a positive label in the reconviction dataset, so comparable low-level contacts are less likely to keep pushing later cases toward a "serious threat" classification.',
                },
                {
                    relatedDimensions: ['privacy'],
                    entities: 'Residents of heavily policed neighborhoods',
                    impact:
                        'Communities with frequent low-level arrests are less likely to have that routine enforcement churn recycled into a model that marks their residents as serious violent risks, which modestly reduces how far minor state contact travels into later high-stakes decisions.',
                    example:
                        'If one neighborhood generates many misdemeanor arrests but few serious violent convictions, those misdemeanor arrests do not keep producing positive labels the way they would under a rearrest target, so residents are less likely to be repeatedly treated as violent-risk cases because of everyday low-level enforcement.',
                },
                {
                    relatedDimensions: ['security', 'fairness', 'transparency'],
                    entities: 'Oversight bodies and affected people',
                    impact:
                        'Affected people are somewhat less likely to be told that a model justified by serious violence is actually being driven by routine low-level police contact, which makes the system\'s stated purpose narrower and easier to contest.',
                    example:
                        'An agency can say it optimized for later serious violent convictions, not for any minor rearrest triggered by routine enforcement.',
                },
            ]
        ),
        negativeEffect: buildDirectionalTradeoffEffect(
            { security: 2, privacy: 1, fairness: 2, transparency: 2, efficiency: -3, robustness: -2 },
            'negative',
            'The target is rare, slow, and filtered through court outcomes.',
            {
                efficiency:
                    'The model must wait for long court timelines, so training and evaluation are slower.',
                robustness:
                    'Plea bargaining, dismissal, charging choices, and recording differences can change the label even when the underlying harm is similar.',
            },
            [
                {
                    relatedDimensions: ['efficiency', 'robustness'],
                    entities: 'Model owners and people harmed outside the label',
                    impact:
                        'People exposed to serious harm can still be missed, and agencies must wait longer to detect failure, because the label arrives slowly and drops harms that never become reconvictions.',
                    example:
                        'A serious assault resolved through a plea to a lesser charge may disappear from the target even though the underlying harm occurred, while the team still waits two years for the label window to close.',
                },
            ]
        ),
    },
    'target-technical-violation': {
        positiveEffect: buildDirectionalTradeoffEffect(
            { security: -1, privacy: -2, fairness: -3, transparency: 2, efficiency: 3, robustness: 1 },
            'positive',
            'Technical violations are frequent and concrete, so supervision agencies can build fast case-management tools around them.',
            {
                transparency:
                    'A missed appointment, curfew breach, or failed check-in is easy for staff to define and explain.',
                efficiency:
                    'The target appears quickly and often, which supports fast feedback for reminders, scheduling, and supervision planning.',
                robustness:
                    'Supervision systems usually record these events in standard fields because they are central to daily operations.',
            },
            [
                {
                    relatedDimensions: ['transparency', 'efficiency', 'robustness'],
                    entities: 'Probation and parole staff',
                    impact:
                        'Supervision agencies can intervene quickly around missed appointments or curfew issues without waiting for a rarer outcome to materialize.',
                    example:
                        'A supervision office can quickly build a model around missed appointments or curfew violations because those events are already logged in its case-management system.',
                },
            ]
        ),
        negativeEffect: buildDirectionalTradeoffEffect(
            { security: -1, privacy: -2, fairness: -3, transparency: 2, efficiency: 3, robustness: 1 },
            'negative',
            'The target often measures rule compliance more than danger.',
            {
                security:
                    'Optimizing for technical violations can distract from preventing serious harm because the model learns missed rules, not violence or victimization.',
                privacy:
                    'The label depends on detailed supervision records about appointments, curfews, check-ins, and daily movement restrictions.',
                fairness:
                    'People with stricter conditions or closer monitoring have more chances to violate a rule, even if they are not more dangerous.',
            },
            [
                {
                    relatedDimensions: ['fairness', 'privacy'],
                    entities: 'People under intensive supervision',
                    impact:
                        'People under intensive supervision are more likely to be sanctioned, detained, or denied flexibility because bureaucratic noncompliance is being treated as risk.',
                    example:
                        'A person juggling unstable work and transport may be scored as risky because missed appointments and curfew breaches are easy to record, even when there is no evidence of escalating violence.',
                },
            ]
        ),
    },
    'target-failure-to-appear': {
        positiveEffect: buildDirectionalTradeoffEffect(
            { privacy: 1, fairness: -2, transparency: 2, efficiency: 3, robustness: -1 },
            'positive',
            'Failure to appear is a clear court-process outcome that can support practical help like reminders and scheduling changes.',
            {
                privacy:
                    'The target can be built from court attendance records instead of deeper personal surveillance.',
                transparency:
                    'A missed hearing is a concrete event that courts can define and explain clearly.',
                efficiency:
                    'Courts already collect attendance data, and the label updates quickly enough for operational feedback.',
            },
            [
                {
                    relatedDimensions: ['privacy', 'transparency', 'efficiency', 'robustness'],
                    entities: 'Courts and pretrial service teams',
                    impact:
                        'Courts can route people toward reminders, transport help, or rescheduling without collecting deeper personal surveillance or pretending the tool predicts violence.',
                    example:
                        'A court can use the model to identify people who may need text reminders or transport assistance rather than pretending it is measuring violent danger.',
                },
            ]
        ),
        negativeEffect: buildDirectionalTradeoffEffect(
            { privacy: 1, fairness: -2, transparency: 2, efficiency: 3, robustness: -1 },
            'negative',
            'Missing court often reflects life logistics, not danger or intent to flee.',
            {
                fairness:
                    'Unstable work, caregiving, transport problems, housing instability, and phone access can make court attendance harder.',
                robustness:
                    'FTA labels can change with court reminder practices, warrant policies, scheduling rules, and data-entry habits.',
            },
            [
                {
                    relatedDimensions: ['fairness'],
                    entities: 'People with unstable work, transport, or caregiving demands',
                    impact:
                        'Administratively vulnerable people are more likely to face tighter release conditions or detention even when the real problem is transport, caregiving, or unstable work.',
                    example:
                        'A parent working hourly shifts and relying on unreliable transit may be flagged as high risk of nonappearance because the court system treats missed logistics as evidence about the person.',
                },
            ]
        ),
    },
    'target-gunshot-victimization': {
        positiveEffect: buildDirectionalTradeoffEffect(
            { security: 2, privacy: -1, fairness: 2, transparency: 1, efficiency: -2, robustness: -2 },
            'positive',
            'Gunshot victimization shifts the target toward preventing serious harm to people who may be hurt.',
            {
                security:
                    'The model is aimed at identifying people exposed to severe violence so outreach or safety planning can happen earlier.',
                fairness:
                    'The target can redirect attention from punishment toward people and communities carrying concentrated exposure to violence.',
                transparency:
                    'It is easier to explain a victimization-prevention goal than to frame every high-risk person as a likely offender.',
            },
            [
                {
                    relatedDimensions: ['security', 'fairness'],
                    entities: 'Outreach workers and people at risk of being harmed',
                    impact:
                        'People at risk of being shot are more likely to receive outreach and protective support instead of being treated only as future offenders.',
                    example:
                        'A hospital-linked violence interruption team can prioritize outreach to someone at elevated risk of being shot rather than waiting to treat that person as a future offender.',
                },
            ]
        ),
        negativeEffect: buildDirectionalTradeoffEffect(
            { security: 2, privacy: -1, fairness: 2, transparency: 1, efficiency: -2, robustness: -2 },
            'negative',
            'The target is rare and depends on difficult links between police, hospital, and service records.',
            {
                privacy:
                    'Victimization records are sensitive and can expose a person\'s injury history, location, and connections to violent events.',
                efficiency:
                    'Rare events and cross-system matching make the label slower and more expensive to build.',
                robustness:
                    'Hospital matching quality, reporting practices, and data-sharing rules can change who appears as a victim in the data.',
            },
            [
                {
                    relatedDimensions: ['efficiency', 'robustness'],
                    entities: 'Data teams and undercounted victims',
                    impact:
                        'Undercounted victims are less likely to be identified for support, while data teams still bear the cost of assembling a label that misses them.',
                    example:
                        'A nonfatal shooting treated at a hospital that does not reliably match into the shared dataset may never appear as a positive example, even though the harm clearly occurred.',
                },
            ]
        ),
    },
    'target-repeat-domestic-abuse-victimization': {
        positiveEffect: buildDirectionalTradeoffEffect(
            { security: 2, privacy: -3, fairness: 1, transparency: 1, efficiency: -2, robustness: -2 },
            'positive',
            'Repeat domestic-abuse victimization focuses the system on survivor safety and repeat harm prevention.',
            {
                security:
                    'The model is trained to identify people who may face another abuse incident, which can support safety planning.',
                fairness:
                    'A victimization target can shift attention toward people needing protection instead of only managing alleged offenders.',
                transparency:
                    'The target can be explained as repeat-harm prevention rather than a vague general-risk score.',
            },
            [
                {
                    relatedDimensions: ['security', 'fairness', 'transparency'],
                    entities: 'Victim advocates and people seeking protection',
                    impact:
                        'Survivors are more likely to receive follow-up, shelter coordination, and safety planning instead of having predictive analytics reserved for offender management.',
                    example:
                        'A domestic-violence unit can prioritize follow-up, shelter coordination, and safety planning for a survivor facing elevated repeat-harm risk.',
                },
            ]
        ),
        negativeEffect: buildDirectionalTradeoffEffect(
            { security: 2, privacy: -3, fairness: 1, transparency: 1, efficiency: -2, robustness: -2 },
            'negative',
            'The label depends on sensitive police-recorded incidents, so it can miss people who cannot or do not report.',
            {
                privacy:
                    'Domestic-abuse records include highly sensitive relationship details, prior reports, and crisis history.',
                efficiency:
                    'Underreporting and inconsistent recording make the target harder to maintain than routine court or supervision labels.',
                robustness:
                    'The label can shift when reporting behavior, police response, service access, or relationship context changes.',
            },
            [
                {
                    relatedDimensions: ['privacy'],
                    entities: 'Survivors whose histories are recorded',
                    impact:
                        'Survivors can lose control over highly sensitive relationship and abuse histories, which may later influence screening or access decisions beyond the original crisis.',
                    example:
                        'A survivor\'s prior police reports and relationship details may become model inputs long after the immediate crisis that prompted those reports.',
                },
                {
                    relatedDimensions: ['efficiency'],
                    entities: 'Teams relying on police-recorded victimization',
                    impact:
                        'Teams may underestimate danger for survivors who stop reporting, while still spending time maintaining a label that systematically misses them.',
                    example:
                        'A survivor who stops calling police after a prior bad experience may disappear from the target, making the model underestimate risk while the data team still spends time cleaning the record.',
                },
            ]
        ),
    },
};

