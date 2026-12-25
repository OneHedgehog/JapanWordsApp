# Tasks

## 1. Pure TypeScript Learning Engine

- [x] 1.1 Create `frontend/src/engine/learning.ts` implementing `defaultProgress`, `recordAnswer` (3-streak promotion, 2-miss demotion), `buildChoices` (4 shuffled options, deduplicated by `ru`), `checkRomajiAnswer` (via `wanakana.toHiragana`), `checkSpeechAnswer` (matching kanji or normalized kana), and `pickNextWord` (re-queued missed words first, then non-mastered); verify `cd frontend && npx tsc --noEmit` passes

## 2. Local Persistence

- [x] 2.1 Create `frontend/src/storage/progress.ts` using `@react-native-async-storage/async-storage` to load/save `Record<string, WordProgress>` and `AppSettings` (`showFurigana`, default `true`) with happy-path logic only (no `try`/`catch`); verify `cd frontend && npx tsc --noEmit` passes
