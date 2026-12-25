# Tasks

## 1. Expo TypeScript Project Scaffold

- [x] 1.1 Initialize minimal Expo TypeScript project (`frontend/package.json`, `frontend/tsconfig.json`, `frontend/app.json`, `frontend/App.tsx`) and verify `cd frontend && npx tsc --noEmit` succeeds
- [x] 1.2 Install runtime dependencies (`wanakana`, `@react-native-async-storage/async-storage`, `expo-speech`, `expo-speech-recognition`) and configure `expo-speech-recognition` plugin permissions in `frontend/app.json`; verify `cd frontend && npx expo config` parses cleanly

## 2. Shared Data Contract & Mock Lesson 1 Repository

- [x] 2.1 Create `frontend/src/types.ts` defining `Manifest`, `LessonSummary`, `Lesson`, `WordEntry`, `Stage`, `WordProgress`, `AppSettings`, and `LessonRepository`; verify `cd frontend && npx tsc --noEmit` passes
- [x] 2.2 Create `frontend/src/data/mockLessons.ts` implementing `LessonRepository` with all 30 vocabulary entries from `Слова 1 урока Карточки.pdf` as `lesson-01` (happy-path only, no `try`/`catch`); verify `cd frontend && npx tsc --noEmit` passes and all 30 entries conform to `WordEntry`
