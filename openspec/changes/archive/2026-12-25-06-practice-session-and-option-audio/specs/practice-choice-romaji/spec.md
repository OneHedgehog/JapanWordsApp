# Spec Delta

## MODIFIED Requirements

### Requirement: Stage 1 bidirectional multiple-choice practice
The system SHALL present Stage 1 words as a 4-option multiple-choice prompt in a randomly chosen direction (`JP -> RU` or `RU -> JP`), show immediate visual feedback on selection, immediately play the `ja-JP` pronunciation of the selected option word (whether correct or incorrect), update and persist the word's progress, and re-queue missed words 2–3 cards later in the session. On `JP -> RU` prompts, the system SHALL automatically play the Japanese prompt word's `ja-JP` pronunciation as soon as the card appears and keep its speaker button visible for replay. On `RU -> JP` prompts, the four Japanese option cards SHALL hide their speaker buttons before an answer is selected (so audio cannot reveal kanji readings when furigana is off) and SHALL display working `ja-JP` speaker buttons on all four options once an answer is selected.

#### Scenario: Correct multiple-choice selection
- **WHEN** the user selects the matching translation among the four choices
- **THEN** the selected word's `ja-JP` pronunciation plays, the choice highlights as correct, the word's streak increments and is persisted, and the user can advance to the next card

#### Scenario: Incorrect multiple-choice selection
- **WHEN** the user selects a wrong choice
- **THEN** the selected option word's `ja-JP` pronunciation plays, the system highlights the wrong and correct choices, displays the target Japanese word with a speaker button, resets the word's streak, persists progress, and re-queues the word 2–3 cards later

#### Scenario: Reveal speaker buttons on Japanese options only after answering
- **WHEN** a `RU -> JP` multiple-choice card is shown before answering
- **THEN** no speaker buttons appear on the four Japanese options; once the user selects an option, all four Japanese options display speaker buttons that play each option's `ja-JP` pronunciation when tapped

#### Scenario: Auto-play Japanese prompt on JP to RU appearance
- **WHEN** a new `JP -> RU` multiple-choice card appears
- **THEN** the device automatically speaks the Japanese prompt word in `ja-JP`, and the speaker button remains available to replay it on tap

### Requirement: Session header with stage and streak status
The system SHALL display a back button to return to the lessons list, the active word's current stage label, its current streak progress (`0–2`), and a session progress strip showing deck mastery count (or `Review` mode), remaining session cards, a rough remaining time estimate (`"X left · ~Y min"` / `"< 1 min"` / `"Done"`), and a horizontal session progress bar.

#### Scenario: Return to lessons list
- **WHEN** the user taps the back button during a practice session
- **THEN** the app returns to the lessons list showing updated mastery counts

#### Scenario: Display remaining cards and estimated practice time
- **WHEN** the user is mid-session with 11 cards remaining
- **THEN** the progress strip displays the filled progress bar alongside `11 left · ~2 min`

## ADDED Requirements

### Requirement: Bounded practice session with mistake resolution and completion summary
The system SHALL scope each practice session to `SESSION_TARGET_CARDS = 16` correct answers (or the exact remaining steps needed to master the deck when `<= 16`, or `min(16, words.length)` in review mode). Only correct answers SHALL advance the completed counter, and every word answered incorrectly during the session MUST be answered correctly at least once before the session can end. When `0` cards remain, the primary feedback action SHALL read `Finish` and transition to a **Lesson Complete!** summary (when all words in a learning session have reached `Stage.Mastered`) or a **Session Complete!** summary (with options to continue/review or return to the lessons list).

#### Scenario: Complete a 16-card session batch
- **WHEN** the user completes 16 correct answers with no unresolved session mistakes while unmastered words remain in the lesson
- **THEN** tapping `Finish` displays the **Session Complete!** summary showing newly mastered progress and buttons to **Continue Practicing** or go **Back to Lessons**

#### Scenario: Require missed session words to be answered right before finishing
- **WHEN** the user misses a word near the end of a 16-card session
- **THEN** the session remains open (`cardsLeft >= 1`) and serves the unresolved missed word until the user answers it correctly at least once

#### Scenario: Finish immediately on Lesson Complete
- **WHEN** the user masters the final unmastered word in a lesson (with no unresolved session mistakes)
- **THEN** `cardsLeft` reaches `0` immediately and tapping `Finish` displays the **Lesson Complete!** summary
