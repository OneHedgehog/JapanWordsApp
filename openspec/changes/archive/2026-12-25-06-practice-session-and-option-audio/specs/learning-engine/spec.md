# Spec Delta

## MODIFIED Requirements

### Requirement: Per-word stage progression and demotion
The system SHALL track each word independently across the `Stage` enum (`Stage.MultipleChoice = 1`, `Stage.RomajiTyping = 2`, `Stage.JapanesePronunciation = 3`, `Stage.Mastered = 4`), stepping through the ordered `PRACTICE_STAGES` list (`[Stage.MultipleChoice, Stage.RomajiTyping]` until `Stage.JapanesePronunciation` is enabled) using named constants (`PROMOTION_STREAK = 2`, `DEMOTION_MISS_STREAK = 2`). Two consecutive correct answers MUST promote a word to the next stage in `PRACTICE_STAGES`—or to `Stage.Mastered` after the final active practice stage—and reset its streak and miss streak. A wrong answer MUST reset its streak to zero; two consecutive wrong answers MUST demote a word to the previous stage in `PRACTICE_STAGES` (including demoting `Stage.Mastered` back to the final stage in `PRACTICE_STAGES`), floored at `PRACTICE_STAGES[0]` (`Stage.MultipleChoice`), and reset its miss streak.

#### Scenario: Promote word after two consecutive correct answers
- **WHEN** a word at `Stage.MultipleChoice` with a streak of 1 is answered correctly
- **THEN** the word advances to `Stage.RomajiTyping` with streak 0 and miss streak 0

#### Scenario: Mark word mastered from final active practice stage
- **WHEN** a word at the final stage in `PRACTICE_STAGES` (`Stage.RomajiTyping`) with a streak of 1 is answered correctly
- **THEN** the word advances to `Stage.Mastered` with streak 0 and miss streak 0

#### Scenario: Demote word after two consecutive misses
- **WHEN** a word at `Stage.RomajiTyping` with a miss streak of 1 is answered incorrectly
- **THEN** the word demotes to `Stage.MultipleChoice` with streak 0 and miss streak 0

#### Scenario: Demote mastered word during review after two consecutive misses
- **WHEN** a word at `Stage.Mastered` with a miss streak of 1 is answered incorrectly during review
- **THEN** the word demotes to the final stage in `PRACTICE_STAGES` (`Stage.RomajiTyping`) with streak 0 and miss streak 0 so it can be re-learned

#### Scenario: Floor demotion at Stage 1
- **WHEN** a word at `Stage.MultipleChoice` is answered incorrectly twice in a row
- **THEN** the word remains at `Stage.MultipleChoice` with streak 0 and miss streak 0

### Requirement: Session word scheduling
The system SHALL prioritize due re-queued or unresolved missed words first, then select from an active batch of up to `ACTIVE_BATCH_SIZE = 5` non-mastered words (taking already-started words ahead of untouched words in lesson order), exclude up to the last `RECENT_WORD_COOLDOWN = 4` shown words (gracefully shrinking the window when fewer unmastered words remain) so all active-batch words rotate before repeating, prioritize highest active stage and streak within the eligible active batch so words graduate steadily to `Stage.Mastered`, and fall back to random `Stage.Mastered` words (respecting the repeat cooldown) only when all words in the deck are mastered.

#### Scenario: Serve re-queued missed word ahead of new words
- **WHEN** a previously missed word is due in the re-queue list
- **THEN** the scheduler selects that missed word as the next card

#### Scenario: Focus on active batch without back-to-back repeats
- **WHEN** a 30-word lesson has multiple unmastered words in its 5-word active batch
- **THEN** the scheduler rotates among the active batch without serving the same word on consecutive cards

#### Scenario: Graduate started words within the active batch
- **WHEN** the active batch contains started words at `Stage.RomajiTyping` alongside untouched words at `Stage.MultipleChoice` (and the started words are not in cooldown)
- **THEN** the scheduler selects the higher-stage started word so words reach `Stage.Mastered` within the session

## ADDED Requirements

### Requirement: Remaining mastery step calculation
The system SHALL calculate the remaining consecutive correct answers required for a word (and summed across a deck) to reach `Stage.Mastered` across `PRACTICE_STAGES`, returning `0` for `Stage.Mastered` words.

#### Scenario: Compute remaining steps for unmastered and mastered words
- **WHEN** `PRACTICE_STAGES` has 2 stages (`Choice`, `Romaji`) with `PROMOTION_STREAK = 2`
- **THEN** an untouched `Stage.MultipleChoice` word requires `4` steps, a `Stage.RomajiTyping` word with streak `1` requires `1` step, and a `Stage.Mastered` word requires `0` steps
