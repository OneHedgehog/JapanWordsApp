# Proposal

## Why

Users need a lightweight home screen to see available lessons, track how many words they have mastered per lesson, toggle furigana visibility, and launch a practice session for either a single lesson or all lessons combined.

## What Changes

- Create `frontend/src/screens/LessonsScreen.tsx` rendering the list of lessons from `LessonRepository`, per-lesson mastery counts and progress bars, a **Practice All Lessons** action, a global **Show Furigana** switch, and pull-to-refresh support.
- Wire simple 2-screen React state navigation in `frontend/App.tsx` switching between `LessonsScreen` and the active practice session (avoiding heavy navigation libraries).

## Capabilities

### New Capabilities
- `lessons-list`: Displays available vocabulary lessons with per-lesson mastery progress, pull-to-refresh reloading, a combined all-lessons practice launcher, and a persistent furigana toggle.

### Modified Capabilities
<!-- None -->

## Impact

- New files: `frontend/src/screens/LessonsScreen.tsx`.
- Modified files: `frontend/App.tsx`.
- Depends on `01-scaffold-data-contract` (`LessonRepository`) and `02-learning-engine-storage` (`progress.ts`).
