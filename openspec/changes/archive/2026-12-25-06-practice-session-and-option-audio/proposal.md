# Proposal

## Why

Practice currently runs as an endless loop with no session length, remaining-words counter, time estimate, or lesson completion feedback. Stepping all 30 lesson words breadth-first across 3 stages (including the not-yet-built Stage 3 speech stage) with a 3-answer streak requires 270 correct answers before a single lesson completes—keeping progress at `0 / 30 mastered` until answer #241. Additionally, Japanese multiple-choice options (`RU -> JP`) have no pronunciation audio after answering.

## What Changes

- Update `frontend/src/engine/learning.ts` to drive transitions from `PRACTICE_STAGES = [Stage.MultipleChoice, Stage.RomajiTyping]` with `PROMOTION_STREAK = 2` (`4` correct answers per word today; `6` once Stage 3 Speech is added in `05`), demote `Stage.Mastered` back to the highest active stage on `2` consecutive misses, compute remaining mastery steps, and schedule words from an active batch (`ACTIVE_BATCH_SIZE = 5`) with a repeat cooldown (`RECENT_WORD_COOLDOWN = 2`).
- Update `frontend/src/screens/PracticeScreen.tsx` to run bounded `16`-card sessions (`SESSION_TARGET_CARDS = 16`, or exact remaining steps when a lesson is within `16` steps of completion) with mandatory resolution of any words missed during the session, a progress bar showing remaining cards and estimated time (`"X left · ~Y min"`), and **Session Complete!** / **Lesson Complete!** summary views.
- Enable post-answer `ja-JP` TTS speaker buttons on all four Japanese option cards in `RU -> JP` multiple choice (hidden prior to answering so audio does not reveal kanji readings when furigana is off), with compact speaker sizing in `frontend/src/components/JapaneseWord.tsx`, while keeping `JP -> RU` prompt audio manual-tap only.
- Update `frontend/src/screens/LessonsScreen.tsx` to display remaining unmastered word counts on in-progress lessons and a `Completed ✓` badge on completed lessons (`mastered === total`), where tapping launches a `16`-card Romaji review session.

## Capabilities

### New Capabilities
<!-- None -->

### Modified Capabilities
- `learning-engine`: Driven by `PRACTICE_STAGES` and `PROMOTION_STREAK = 2`, active-batch word scheduling with repeat cooldown, `Mastered` demotion on 2 consecutive misses, and remaining-step calculation.
- `lessons-list`: Defines Lesson Completed (`mastered === total && total > 0`) with a `Completed ✓` badge, remaining word counts, and review session launch on completed lessons.
- `practice-choice-romaji`: Adds `16`-card bounded sessions with progress bar, remaining count, time estimate, mandatory resolution of session mistakes, Session/Lesson Complete summaries, and post-answer `🔊` buttons on `RU -> JP` Japanese options.

## Impact

- Modified files: `frontend/src/engine/learning.ts`, `frontend/src/components/JapaneseWord.tsx`, `frontend/src/screens/PracticeScreen.tsx`, `frontend/src/screens/LessonsScreen.tsx`.
- Synced specs on apply: `openspec/specs/learning-engine/spec.md`, `openspec/specs/lessons-list/spec.md`, `openspec/specs/practice-choice-romaji/spec.md`.
- Coordinates cleanly with `05-practice-pronunciation` (which simply appends `Stage.JapanesePronunciation` to `PRACTICE_STAGES`).
