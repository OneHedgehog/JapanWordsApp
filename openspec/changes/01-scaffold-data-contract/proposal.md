# Proposal

## Why

Before building learning flows or UI screens for the Japanese vocabulary app, we need a minimal Expo React Native TypeScript project scaffold and an agreed JSON data contract (`Manifest`, `Lesson`, `WordEntry`) backed by mock Lesson 1 data. Establishing this contract up front lets the mobile app start completely offline with mock data while staying ready to swap in a remote GCS + Gemini pipeline later without changing app logic.

## What Changes

- Scaffold a minimal Expo (TypeScript) app targeting iOS and Android with required runtime dependencies (`wanakana`, `@react-native-async-storage/async-storage`, `expo-speech`, `expo-speech-recognition`).
- Define shared TypeScript types and the JSON data contract (`Manifest`, `LessonSummary`, `Lesson`, `WordEntry`, `Stage`, `WordProgress`, `AppSettings`, `LessonRepository`) in `frontend/src/types.ts`.
- Add a mock `LessonRepository` implementation (`frontend/src/data/mockLessons.ts`) populated with all 30 vocabulary entries from `Слова 1 урока Карточки.pdf` as `lesson-01`.
- Enforce project-wide implementation constraints: minimal code, happy-path only (no `try`/`catch` blocks), and no unit test framework.

## Capabilities

### New Capabilities
- `lesson-data-contract`: Defines the shared JSON schema (`Manifest`, `Lesson`, `WordEntry`), the `LessonRepository` abstraction, and the initial mock repository containing Lesson 1 vocabulary.

### Modified Capabilities
<!-- None -->

## Impact

- New files: `frontend/package.json`, `frontend/tsconfig.json`, `frontend/app.json`, `frontend/App.tsx`, `frontend/src/types.ts`, `frontend/src/data/mockLessons.ts`.
- Dependencies: `expo`, `react`, `react-native`, `typescript`, `wanakana`, `@react-native-async-storage/async-storage`, `expo-speech`, `expo-speech-recognition`.
- Future impact: The GCP PDF-to-JSON pipeline will produce JSON matching `Manifest` and `Lesson` so a future `gcsLessons.ts` can replace `mockLessons.ts` behind `LessonRepository`.
