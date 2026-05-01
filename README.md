# Save Tomorrow

Save Tomorrow is an educational simulation game about building and deploying a predictive AI system under social, political, and ethical pressure.

Players configure an ML pipeline, inspect the tradeoffs created by their choices, and decide whether to redesign the system or accept its consequences.

## Overview

The game places the player inside a retro desktop environment where they are asked to build Sentinel AI, a fictional predictive system intended to respond to public safety concerns.

The goal is not to teach model training as a technical coding task. Instead, the game helps learners see how choices about data, prediction targets, preprocessing, and model design can affect values such as security, privacy, fairness, transparency, efficiency, and robustness.

## Gameplay Flow

1. The player starts from the `Save Tomorrow` boot screen.
2. Mission Control introduces the scenario and unlocks ML Studio.
3. In ML Studio, the player selects feature files, a target file, preprocessing techniques, and a model.
4. The player trains and deploys the system.
5. Mission Control opens an impact report showing real-world consequences of the selected choices.
6. The player can redesign the system or accept it and write a justification.
7. After submission, the game plays a short conclusion screen and returns to the initial boot screen for another run.

## Main Features

- Retro desktop interface with windows, taskbar, start menu, and app icons.
- Mission Control briefing and deployment report flow.
- ML Studio pipeline builder for configuring a fictional AI system.
- Feature, target, preprocessing, and model selection windows.
- Value profile system showing how choices shift social and technical priorities.
- Tradeoff and description panels designed for nontechnical learners.
- Real-world impact report based on the player's selected system.
- Closed-loop ending where the player writes a justification and can start again.

## Tech Stack

- Next.js
- React
- TypeScript
- CSS

## Getting Started

Install dependencies:

```bash
npm install
```

Run the development server:

```bash
npm run dev
```

Open the app:

```text
http://localhost:3000
```

Build for production:

```bash
npm run build
```

Start the production build:

```bash
npm run start
```

Run linting:

```bash
npm run lint
```

## Project Structure

```text
public/
  icons/                 App and desktop icons.

src/app/
  components/            Main UI components for the desktop, windows, Mission Control, and ML Studio.
  lib/                   Data, scoring logic, pipeline definitions, sound helpers, and ML Studio content.
  globals.css            Global styling for the retro desktop, ML Studio, and Mission Control.
  page.tsx               App entry point.
```

Key files:

- `src/app/components/Desktop.tsx` controls the desktop shell, app windows, game state, and closed-loop ending.
- `src/app/components/MissionControl.tsx` handles the briefing, impact report, redesign/accept flow, and justification screen.
- `src/app/components/MLStudio.tsx` contains the interactive ML pipeline experience.
- `src/app/lib/trainingExplorerData.ts` defines feature and target files.
- `src/app/lib/mlNodeTemplates.ts` defines preprocessing and model options.
- `src/app/lib/mlStudioCore.ts` contains shared pipeline, value profile, and deployment report logic.

## Educational Purpose

Save Tomorrow is designed for learners who may not have a technical machine learning background. It uses a fictional public safety scenario to make abstract ML design choices easier to discuss.

The game focuses on questions such as:

- What does the system learn to predict?
- Which people are represented or missed by the data?
- Which values improve, and which values get worse?
- When does a model become easier or harder to explain?
- What does it mean to justify deployment after seeing real-world impacts?

## Development Notes

This is an interactive simulation. It does not train a real machine learning model or make real predictions.

Most learner-facing content is data-driven. To update the educational material, start with:

- `src/app/lib/trainingExplorerData.ts`
- `src/app/lib/mlNodeTemplates.ts`
- `src/app/lib/trainingFileTradeoffEffects.ts`
- `src/app/lib/nodeOptionTradeoffEffects.ts`

The value profile and deployment impact report are generated from the selected files, preprocessing techniques, and model choices.

## Future Improvements

Possible next steps:

- Add more scenarios beyond Sentinel AI.
- Save or display the player's written justification after the loop ends.
- Add classroom discussion prompts after each run.
- Expand accessibility testing for keyboard and screen reader use.
- Add more visual feedback for how each choice changes the final value profile.
