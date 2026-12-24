# Tasks

## 1. Learning Engine & Active-Batch Scheduling

- [x] 1.1 Update `frontend/src/engine/learning.ts` to export `PRACTICE_STAGES` (`[Stage.MultipleChoice, Stage.RomajiTyping]`), `PROMOTION_STREAK = 2`, `DEMOTION_MISS_STREAK = 2`, `ACTIVE_BATCH_SIZE = 5`, `RECENT_WORD_COOLDOWN = 2`, and `SESSION_TARGET_CARDS = 16`, update `recordAnswer()` to promote/demote across `PRACTICE_STAGES` (including `Stage.Mastered -> Stage.RomajiTyping` on 2 consecutive misses), add `remainingStepsForWord()` and `countRemainingLessonSteps()`, and update `pickNextWord()` for 5-word active-batch focus with 2-card cooldown; verify `cd frontend && npx tsc --noEmit` passes

## 2. Option Audio, Session Progress & Completion UI

- [x] 2.1 Update `frontend/src/components/JapaneseWord.tsx` with compact speaker button sizing (`speakerButtonCompact`, `speakerIconCompact`) when `compact` is true so revealing `🔊` on option cards after answering causes no vertical layout shift
- [x] 2.2 Update `frontend/src/screens/PracticeScreen.tsx` to track `16`-card bounded sessions with unresolved-mistake resolution, render the session progress bar and `"X left · ~Y min"` time estimate, reveal un-nested `🔊` buttons on all 4 `RU -> JP` Japanese options after answering, and show **Session Complete!** / **Lesson Complete!** summary views; verify `cd frontend && npx tsc --noEmit` passes
- [x] 2.3 Update `frontend/src/screens/LessonsScreen.tsx` to show remaining unmastered counts (`Y left`) on in-progress lessons and a `Completed ✓` badge (`Tap to review`) when `mastered === total`; verify `cd frontend && npx tsc --noEmit` passes and verify session flow, option audio, and lesson completion in Expo

## 3. Spec Sync

- [x] 3.1 Sync delta specs from `openspec/changes/06-practice-session-and-option-audio/specs/` into `openspec/specs/learning-engine/spec.md`, `openspec/specs/lessons-list/spec.md`, and `openspec/specs/practice-choice-romaji/spec.md`
