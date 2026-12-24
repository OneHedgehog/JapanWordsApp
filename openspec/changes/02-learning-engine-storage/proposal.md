# Proposal

## Why

The app needs a deterministic per-word progression engine and local persistence layer before any UI screens are built. Keeping all stage transitions, distractor filtering, romaji/speech answer evaluation, and word queue scheduling in pure TypeScript keeps the app minimal and cleanly separated from UI rendering.

## What Changes

- Implement the per-word learning state machine (`stage: 1..4`, `streak`, `missStreak`) with 3-streak promotion and 2-consecutive-miss demotion.
- Implement Stage 1 distractor selection that prevents duplicate Russian translations from appearing in the same 4 choices.
- Implement romaji answer normalization (accepting Hepburn/Kunrei variants, spaces, katakana words, and slash alternatives) and Japanese speech transcript matching.
- Implement next-word selection prioritizing due re-queued missed words and non-mastered words.
- Add local persistence via `AsyncStorage` for per-word progress and the global furigana display preference (happy-path only, no `try`/`catch`, no unit tests).

## Capabilities

### New Capabilities
- `learning-engine`: Governs per-word mastery progression, distractor generation, romaji and Japanese speech answer evaluation, session word scheduling, and local persistence of progress and preferences.

### Modified Capabilities
<!-- None -->

## Impact

- New files: `frontend/src/engine/learning.ts`, `frontend/src/storage/progress.ts`.
- Depends on `frontend/src/types.ts` from `01-scaffold-data-contract`.
- Consumed by `LessonsScreen` (`03`) and `PracticeScreen` (`04`, `05`).
