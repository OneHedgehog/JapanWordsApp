# Design

## Context

Builds on `02-learning-engine-storage` (`checkSpeechAnswer`) and `04-practice-choice-romaji` (`PracticeScreen`). See `proposal.md` for motivation and `specs/practice-pronunciation/spec.md` for behavioral requirements.

Constraints: minimal code, happy-path only (no `try`/`catch`), no unit tests.

## Goals / Non-Goals

**Goals:**
- Minimal `SpeechInput.tsx` component using `expo-speech-recognition` (`ExpoSpeechRecognitionModule` + `useSpeechRecognitionEvent`) with `lang: 'ja-JP'` and `interimResults: true`.
- Seamless per-card fallback to Stage 2 romaji typing via a local `useTypingFallback` boolean state.

**Non-Goals:**
- Phonetic/pitch-accent scoring or audio recording storage.
- Russian speech recognition (pronunciation is Japanese-only).

## Decisions

- **Single-tap Start/Stop `ja-JP` recognition via `expo-speech-recognition`**: Requests permissions on first tap via `ExpoSpeechRecognitionModule.requestPermissionsAsync()`, starts recognition with `{ lang: 'ja-JP', interimResults: true }`, shows live transcript, and evaluates on the final `result` event using `checkSpeechAnswer()`.
- **Per-card `useTypingFallback` flag**: Resets automatically whenever the next word is picked, keeping the user's Stage 3 status untouched when they temporarily can't speak.

## Risks / Trade-offs

- **Requires Expo Dev Build (`cd frontend && npx expo run:ios` / `npx expo run:android`)** → Native speech recognition modules are not bundled in Expo Go; `frontend/app.json` plugin configuration from `01` ensures `prebuild` adds iOS/Android permissions automatically.
