# Tasks

## 1. Japanese Speech Input Component

- [ ] 1.1 Create `frontend/src/components/SpeechInput.tsx` wrapping `expo-speech-recognition` (`ExpoSpeechRecognitionModule` + `useSpeechRecognitionEvent`) with `lang: 'ja-JP'`, `interimResults: true`, permission request on tap, live transcript display, and a `Can't speak now (type instead)` button (happy-path only, no `try`/`catch`); verify `cd frontend && npx tsc --noEmit` passes

## 2. Wire Stage 3 into Practice Screen

- [ ] 2.1 Add `Stage.JapanesePronunciation` to `PRACTICE_STAGES` in `frontend/src/engine/learning.ts` and update `frontend/src/screens/PracticeScreen.tsx` to render `SpeechInput` for Stage 3 (and Mastered review) cards, evaluate final transcripts with `checkSpeechAnswer()`, display heard transcript + `JapaneseWord` TTS feedback, and support per-card fallback to romaji typing without penalizing stage/streak; verify `cd frontend && npx tsc --noEmit` passes and verify Stage 3 speech recognition + typing fallback in an Expo Dev Build
