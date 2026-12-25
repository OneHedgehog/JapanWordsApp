# Proposal

## Why

Once a learner reliably recalls and types a Japanese word in kana/romaji (Stage 2), Stage 3 completes the active recall loop by asking them to pronounce the word in Japanese from the Russian prompt using native speech recognition—while still offering a non-penalizing fallback to Stage 2 typing when they cannot speak aloud.

## What Changes

- Enable `Stage.JapanesePronunciation` in `PRACTICE_STAGES` in `frontend/src/engine/learning.ts` so words progress through all three active stages (`Stage.MultipleChoice` → `Stage.RomajiTyping` → `Stage.JapanesePronunciation` → `Stage.Mastered`), updating total mastery steps, mastery percentages, mastered-word demotion target, and completed-lesson review stage.
- Enhance `checkSpeechAnswer()` in `frontend/src/engine/learning.ts` to handle optional bracketed kanji segments (e.g., `大変[な]`, `[公園を〜]散歩します`) and evaluate multiple ASR transcript candidates.
- Create `frontend/src/components/SpeechInput.tsx` wrapping `expo-speech-recognition` (`ja-JP`) with permission requests, a Start/Stop Speak button, live recognized transcript display, clean recognition stop on unmount/fallback, and a **"Can't speak now (type instead)"** fallback.
- Wire `SpeechInput` into `frontend/src/screens/PracticeScreen.tsx` for `Stage.JapanesePronunciation` and `Stage.Mastered` review cards, integrating with bounded sessions (`cardsLeft`, `unresolvedIds`, `requeue`, `Next`/`Finish`, completion summary), auto-playing `ja-JP` feedback TTS after stopping recognition, showing the heard transcript alongside `JapaneseWord`, and falling back per-card to the full Stage 2 kana-IME typing UI.

## Capabilities

### New Capabilities
- `practice-pronunciation`: Adds Stage 3 Japanese pronunciation practice from Russian prompts using native `ja-JP` speech-to-text, multi-candidate transcript evaluation, feedback with heard transcript and auto-play `ja-JP` TTS, bounded session integration, and a non-penalizing "Can't speak now" fallback to Stage 2 kana-IME typing.

### Modified Capabilities
- `learning-engine`: Activates `Stage.JapanesePronunciation` in `PRACTICE_STAGES` (3 active stages, 6 steps to master, updated mastery percentages, mastered demotion target updated to `Stage.JapanesePronunciation`) and extends `checkSpeechAnswer()` for optional bracketed kanji segments and candidate lists.
- `lessons-list`: Completed-lesson review sessions now run in the highest active stage (`Stage.JapanesePronunciation`).

## Impact

- New files: `frontend/src/components/SpeechInput.tsx`.
- Modified files: `frontend/src/engine/learning.ts`, `frontend/src/screens/PracticeScreen.tsx`.
- Already compatible (no code changes needed): `frontend/src/screens/WordsScreen.tsx` already maps `Stage.JapanesePronunciation` to the `Pronunciation` badge and derives mastery percentages from `wordMasteryPercent()`.
- Native permissions (already configured in `frontend/app.json` in `01`): iOS microphone & speech recognition, Android `RECORD_AUDIO`.
- Depends on completed changes `02-learning-engine-storage`, `04-practice-choice-romaji`, and `06-practice-session-and-option-audio`.
