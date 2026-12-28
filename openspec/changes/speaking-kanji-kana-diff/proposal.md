# Proposal: Render Both Kanji and Kana in Speaking Feedback & Kana Diff

## Why

During Stage 3 Japanese pronunciation practice, native iOS/Android speech recognition (`ja-JP`) frequently returns kanji transcripts (e.g. `明日`, `大きい`, `図書館`) without a pure-kana alternative. Previously, `resolveSpokenKana()` only checked the current lesson's vocabulary and fell back to the raw kanji string, causing the `"Heard:"` line to display only kanji and the `"Character diff"` box to diff kanji characters against the target word's kana reading. Learners could not see how their spoken kanji sounded in kana or compare kana-to-kana differences.

## What Changes

- Bundle a compact, offline Japanese kanji-to-kana reading map (derived from `jmdict-eng-common` + `kanjidic2`) and implement a synchronous longest-match-first kanji-to-kana converter (`convertKanjiToKana`) in `frontend/src/engine/kanjiToKana.ts`.
- Extend speech transcript resolution in `frontend/src/engine/learning.ts` (`resolveSpokenTranscript`) to search across all loaded lessons (`allWords`), ASR pure-kana alternatives, and the offline kanji-to-kana converter, returning both the display string (`"kanji (kana)"` whenever kanji is heard and a distinct kana reading is resolved, or plain kana when no kanji is present) and the pure kana string (`kana`) for diffing.
- Update `frontend/src/screens/PracticeScreen.tsx` to store both `heardTranscript` (display) and `heardKana` (diff input) on `CardState`, pass `allWords` for transcript resolution, show `"kanji (kana)"` in `"Heard:"`, and compute `"Character diff"` from `heardKana`.

## Capabilities

### New Capabilities
- `speech-feedback-display`: Renders both kanji and resolved kana in Stage 3 speech feedback (`Heard: "kanji (kana)"`) while keeping the character diff in kana.

### Modified Capabilities
- `learning-engine`: Adds offline kanji-to-kana conversion and structured spoken transcript resolution (`display` + `kana`) across all app lessons, ASR alternatives, and the offline reading dictionary.

## Impact

- `frontend/src/data/kanjiReadings.json` (new compact offline reading map)
- `frontend/src/engine/kanjiToKana.ts` (new offline kanji-to-kana converter)
- `frontend/src/engine/learning.ts` (new `resolveSpokenTranscript`, updated `resolveSpokenKana` fallback)
- `frontend/src/screens/PracticeScreen.tsx` (pass `allWords`, store `heardKana`, render `Heard: "kanji (kana)"` and kana `Character diff`)
- Pure-kana transcripts (including existing E2E simulated speech) remain unchanged (`Heard: "<kana>"` with identical diff tokens).
