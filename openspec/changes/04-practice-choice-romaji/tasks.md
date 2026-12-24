# Tasks

## 1. Japanese Word & TTS Component

- [x] 1.1 Create `frontend/src/components/JapaneseWord.tsx` rendering `word.kanji ?? word.kana`, conditional `word.kana` furigana above kanji when `showFurigana` is true, and a speaker button calling `Speech.speak(word.kanji ?? word.kana, { language: 'ja-JP' })`; verify `cd frontend && npx tsc --noEmit` passes

## 2. Practice Screen (Stage 1 & Stage 2)

- [x] 2.1 Create `frontend/src/screens/PracticeScreen.tsx` implementing the top bar (Back, stage badge, streak dots), Stage 1 bidirectional multiple choice (4 deduplicated choices via `buildChoices`), Stage 2 Russian-to-romaji `TextInput` (evaluated via `checkRomajiAnswer`), missed-word re-queuing 2–3 cards later, and immediate persistence via `progress.ts` (happy-path only, no `try`/`catch`); verify `cd frontend && npx tsc --noEmit` passes
- [x] 2.2 Wire `PracticeScreen` into `frontend/App.tsx` replacing the placeholder session view; verify in Expo that Stage 1 -> Stage 2 progression (3 consecutive correct), demotion (2 consecutive misses), furigana toggle, and Japanese TTS playback all work end-to-end
