# Design

## Context

Greenfield repository (`JapanWordsApp`) with OpenSpec initialized. See `proposal.md` for motivation and `specs/lesson-data-contract/spec.md` for behavioral requirements.

Project-wide technical constraints:
- React Native (Expo) + TypeScript targeting iOS and Android.
- Produce as little code as possible.
- Happy-path only: no `try`/`catch` blocks or defensive error-handling scaffolding.
- No unit test framework or test files.

## Goals / Non-Goals

**Goals:**
- Minimal Expo TypeScript scaffold ready for features 2–5.
- Stable TypeScript types in `frontend/src/types.ts` that double as the JSON contract for the future GCP GCS + Gemini pipeline.
- Drop-in `LessonRepository` interface implemented by `frontend/src/data/mockLessons.ts` with all 30 words from Lesson 1 PDF.

**Non-Goals:**
- Remote GCS fetching, caching, or GCP Cloud Run Function implementation (deferred to a later change).
- Learning logic, AsyncStorage persistence, or UI screens (covered in subsequent changes `02`–`05`).
- Extracting or hosting PDF slide illustrations (text-only cards).

## Decisions

- **Expo managed workflow + Dev Client plugins (`frontend/app.json`)**: Chosen over bare React Native CLI to minimize boilerplate while still supporting native Japanese speech recognition (`expo-speech-recognition`) in Stage 3.
- **Flat `kana` furigana string instead of ruby character offsets**: Displaying `word.kanji ?? word.kana` with `word.kana` above it when `word.kanji !== null` keeps the JSON contract simple for Gemini extraction and keeps rendering to a few lines of JSX.
- **`readings: string[]` separate from `kana`**: Handles slash-separated alternatives like `だれ/どなた` cleanly without runtime string splitting hacks.
- **Repository abstraction (`LessonRepository`)**: Exposes `getManifest(): Promise<Manifest>` and `getLesson(id: string): Promise<Lesson>` so `mockLessons.ts` can later be swapped for `gcsLessons.ts` with a one-line import change.

## Risks / Trade-offs

- **Mock data hand-populated for Lesson 1** → Directly transcribed from all 30 slides of `Слова 1 урока Карточки.pdf` so real edge cases (katakana, mixed kanji/katakana `アメリカ人`, duplicate Russian `先生`/`教師`, slash variants `だれ/どなた`) are exercised immediately.
- **Happy-path only (no `try`/`catch`)** → Keeps codebase minimal as requested; error handling can be layered in once remote networking is introduced.
