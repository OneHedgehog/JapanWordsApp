# Tasks

## 1. Speech Input Reveal Control

- [x] 1.1 Add optional `onRevealAnswer` prop to `SpeechInput` (`frontend/src/components/SpeechInput.tsx`), stop active native speech recognition before invoking it, and render a `Show answer` button (`testID="reveal-answer-button"`) in both native and fallback views.

## 2. Practice Screen Reveal Flow

- [x] 2.1 Add `answerRevealed: boolean` to `CardState` in `frontend/src/screens/PracticeScreen.tsx` and implement `handleRevealAnswer` to auto-play `ja-JP` TTS, mark `answerRevealed: true`, and apply a standard mistake (`applyAnswer(false, null)`).
- [x] 2.2 Render the `Show answer` button (`testID="reveal-answer-button"`) below `Check` on unanswered typing cards (Stage 2 and Stage 3/Mastered typing fallback) and wire `onRevealAnswer={handleRevealAnswer}` into `SpeechInput`.
- [x] 2.3 Update typing and speaking feedback cards in `PracticeScreen.tsx` to display `Answer revealed` when `card.answerRevealed` is true and omit the character diff and heard transcript sections.

## 3. Verification

- [x] 3.1 Run `npm run typecheck` and `openspec validate reveal-practice-answer --strict` in the worktree to confirm zero TypeScript or spec errors.
