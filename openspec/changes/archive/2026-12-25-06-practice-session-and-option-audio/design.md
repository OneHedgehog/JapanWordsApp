# Design

## Context

Builds on `02-learning-engine-storage`, `03-lessons-list-screen`, and `04-practice-choice-romaji`, and coordinates with pending `05-practice-pronunciation`. See `proposal.md` for motivation and `specs/` for behavioral deltas.

Constraints: descriptive enums/named constants instead of raw literals (`openspec/config.yaml`), minimal code, pure TypeScript engine, happy-path only (no `try`/`catch`), no unit tests.

## Goals / Non-Goals

**Goals:**
- Driven `PRACTICE_STAGES = [Stage.MultipleChoice, Stage.RomajiTyping]` + `PROMOTION_STREAK = 2` (`4` answers/word today; `6` when `05` appends `Stage.JapanesePronunciation`).
- Active-batch scheduling (`ACTIVE_BATCH_SIZE = 5`, `RECENT_WORD_COOLDOWN = 2`) so up to `4` full words reach `Stage.Mastered` per `16`-card session without back-to-back repeats.
- Bounded `16`-card sessions (`SESSION_TARGET_CARDS = 16`) with progress bar, `"X left · ~Y min"` time estimate (`SECONDS_PER_CARD_ESTIMATE = 8`), mandatory clearing of session mistakes (`unresolvedIds`), and **Session Complete!** / **Lesson Complete!** views.
- Post-answer `🔊` buttons on all 4 `RU -> JP` Japanese choice cards without nested interactive `Pressable` elements.
- `Completed ✓` badge on `LessonsScreen` (`mastered === total`) launching a `16`-card Romaji review session where `2` consecutive misses demote `Stage.Mastered -> Stage.RomajiTyping`.

**Non-Goals:**
- Implementing Stage 3 microphone speech recognition (remains scoped to `05-practice-pronunciation`).
- Auto-playing TTS audio on card display or answer submission (playback stays manual-tap only).

## Decisions

- **`PRACTICE_STAGES` array for promotion, demotion, and step counts**: Walking `[Stage.MultipleChoice, Stage.RomajiTyping]` avoids skipping or stranding words on inactive `Stage.JapanesePronunciation (3)` during both `Stage.RomajiTyping -> Stage.Mastered` promotion and `Stage.Mastered -> Stage.RomajiTyping` demotion, while making `05-practice-pronunciation` a one-line stage addition.
- **Unresolved-mistakes floor on `cardsLeft`**: Computing `cardsLeft = Math.max(baseRemaining, unresolvedIds.length)` (and passing `unresolvedIds` into `dueIds` once `baseRemaining === 0`) guarantees every mistake made in a session is answered right at least once before completion without extra state machines.
- **Final-stretch dynamic target (`initialRemainingSteps <= SESSION_TARGET_CARDS`)**: When a lesson starts within `16` steps of full mastery, binding `baseRemaining` to `liveRemainingSteps` ensures a minor slip on the last few words keeps the session open until **Lesson Complete!** instead of stopping 1 card shy.
- **Swap outer `<Pressable>` to `<View>` once `answered` on `RU -> JP` choices**: Before answering, `showSpeaker` is `false` (only outer `<Pressable>` exists); after answering, choices are locked so an outer `<View>` wraps `<JapaneseWord showSpeaker compact />` (only inner speaker `<Pressable>` exists), avoiding disabled-parent/nested-`Pressable` event swallowing across iOS, Android, and Web.

## Risks / Trade-offs

- **Previously persisted `streak === 2` or `Stage.JapanesePronunciation` entries in `AsyncStorage`** → Normalizing unknown stage indices to the last `PRACTICE_STAGES` entry and clamping `Math.max(PROMOTION_STREAK - progress.streak, 1)` handles existing local data cleanly without storage migration.
