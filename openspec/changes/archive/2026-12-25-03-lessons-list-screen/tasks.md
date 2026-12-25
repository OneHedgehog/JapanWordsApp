# Tasks

## 1. Lessons List Screen

- [x] 1.1 Create `frontend/src/screens/LessonsScreen.tsx` rendering the header with a persistent `Show Furigana` switch, a `Practice All Lessons` button, and a `FlatList` of lesson cards with mastery counts, progress bars, and `RefreshControl` pull-to-refresh (happy-path only, no `try`/`catch`); verify `cd frontend && npx tsc --noEmit` passes

## 2. Root Screen Wiring

- [x] 2.1 Update `frontend/App.tsx` to load lessons via `mockLessons`, load persisted progress and `showFurigana` from `frontend/src/storage/progress.ts`, and switch between `LessonsScreen` and an active session placeholder; verify `cd frontend && npx tsc --noEmit` passes and the home screen renders Lesson 1 (`0 / 30 mastered`) in Expo
