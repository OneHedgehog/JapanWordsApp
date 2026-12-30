# practice-choice-romaji Specification

## Purpose

Delivers the interactive vocabulary practice flow for Stage 1 (bidirectional multiple choice) and Stage 2 (romaji typing), including Kanji with toggleable furigana, Japanese audio playback, instant feedback, and session re-queuing of missed words.

## Requirements

### Requirement: Japanese word display with toggleable furigana and TTS
The system SHALL render a Japanese word using its kanji form when present (otherwise its kana form), display the full kana reading above the kanji only when furigana is enabled, and provide a speaker control that plays the Japanese pronunciation using `ja-JP` text-to-speech.

#### Scenario: Display kanji with furigana enabled
- **WHEN** a word with `kanji` `"先生"` and `kana` `"せんせい"` is rendered with furigana enabled
- **THEN** `"先生"` is shown as the primary text with `"せんせい"` displayed directly above it

#### Scenario: Hide furigana when disabled
- **WHEN** the same word is rendered with furigana disabled
- **THEN** only `"先生"` is shown without the furigana line above it

#### Scenario: Play Japanese pronunciation audio
- **WHEN** the user taps the speaker button on a Japanese word or feedback panel
- **THEN** the device speaks the Japanese word in `ja-JP`

### Requirement: New word introduction card before first quiz
The system SHALL present any unintroduced word as a **New Word** introduction card the first time it appears in a practice session, displaying its Japanese form (respecting the furigana toggle), speaker button, romaji, and Russian translation, and automatically playing its `ja-JP` pronunciation on appearance. Tapping `Got it` SHALL mark the word as introduced, persist progress without counting toward the session's quiz completion counter, and advance to the next scheduled card (so the word is quizzed in Stage 1 on its next appearance).

#### Scenario: Introduce an unseen word in a new lesson
- **WHEN** an unintroduced word is drawn during a practice session
- **THEN** the header badge shows `New Word`, the card displays the Japanese word, Russian translation, and romaji, `ja-JP` pronunciation auto-plays, and tapping `Got it` persists `introduced: true` and advances without decrementing remaining quiz cards

#### Scenario: Quiz a word after introduction
- **WHEN** a word that was previously dismissed with `Got it` is drawn again in the session
- **THEN** the system presents it as a Stage 1 multiple-choice card instead of showing the introduction card again

### Requirement: Stage 1 bidirectional multiple-choice practice
The system SHALL present Stage 1 words as a 4-option multiple-choice prompt in a randomly chosen direction (`JP -> RU` or `RU -> JP`) with options drawn from the active practice deck (scoped to the selected lesson during single-lesson practice), show immediate visual feedback on selection, immediately play the `ja-JP` pronunciation of the selected option word (whether correct or incorrect), update and persist the word's progress, and re-queue missed words 2–3 cards later in the session. If the user selects an incorrect option whose word is currently `Stage.Mastered`, the system SHALL immediately demote that distractor word one stage back to the final active practice stage (`Stage.RomajiTyping`, streak `0`), persist the updated progress so it returns to normal active-deck scheduling (without forcing it into the session's re-queue or unresolved list), and display a notice in the feedback card indicating that the word was returned to the deck. On `JP -> RU` prompts, the system SHALL automatically play the Japanese prompt word's `ja-JP` pronunciation as soon as the card appears and keep its speaker button visible for replay. On `RU -> JP` prompts, the four Japanese option cards SHALL hide their speaker buttons before an answer is selected (so audio cannot reveal kanji readings when furigana is off) and SHALL display working `ja-JP` speaker buttons on all four options once an answer is selected.

#### Scenario: Correct multiple-choice selection
- **WHEN** the user selects the matching translation among the four choices
- **THEN** the selected word's `ja-JP` pronunciation plays, the choice highlights as correct, the word's streak increments and is persisted, and the user can advance to the next card

#### Scenario: Incorrect multiple-choice selection
- **WHEN** the user selects a wrong choice
- **THEN** the selected option word's `ja-JP` pronunciation plays, the system highlights the wrong and correct choices, displays the target Japanese word with a speaker button, resets the word's streak, persists progress, and re-queues the word 2–3 cards later

#### Scenario: Incorrect selection of a mastered distractor
- **WHEN** the user selects a wrong choice whose word is currently `Stage.Mastered`
- **THEN** in addition to handling the target word as incorrect, the system immediately demotes the selected mastered word to `Stage.RomajiTyping` with streak `0` and miss streak `0`, persists both words' progress, leaves the demoted word to normal active-deck scheduling (not forced into the session re-queue or unresolved list), and shows a notice in the feedback card that the word was returned to the deck

#### Scenario: Reveal speaker buttons on Japanese options only after answering
- **WHEN** a `RU -> JP` multiple-choice card is shown before answering
- **THEN** no speaker buttons appear on the four Japanese options; once the user selects an option, all four Japanese options display speaker buttons that play each option's `ja-JP` pronunciation when tapped

#### Scenario: Auto-play Japanese prompt on JP to RU appearance
- **WHEN** a new `JP -> RU` multiple-choice card appears
- **THEN** the device automatically speaks the Japanese prompt word in `ja-JP`, and the speaker button remains available to replay it on tap

### Requirement: Stage 2 Russian-to-romaji typing practice
The system SHALL present Stage 2 words by showing the Russian translation, a text input (autocapitalize and autocorrect disabled) that auto-converts typed Latin romaji live into Japanese kana in-app (`wanakana` IME mode, finalizing any trailing `n`/`N` to `ん`/`ン` on submit so no system Japanese keyboard pack is required), and an adjacent Hiragana/Katakana (`あ` / `ア`) script toggle defaulting to Hiragana on each new card (converting newly typed romaji into the selected script while preserving already-entered kana so mixed-script words can be typed). The system SHALL evaluate the submitted answer using normalized kana matching (accepting both Hiragana and Katakana as well as `ー` long-vowel marks and expanded vowels), automatically play the target Japanese word's `ja-JP` pronunciation when feedback is shown, and display feedback with the Japanese word, romaji, speaker button, and—when the answer is incorrect—a character-by-character kana diff highlighting missing and wrong/extra characters against the closest expected reading.

#### Scenario: Live-convert Latin typing to hiragana in-app
- **WHEN** the user types `"sensei"` on a standard English keyboard in the Stage 2 input (default `あ` mode)
- **THEN** the input auto-converts the characters in real time to `"せんせい"` without requiring an OS Japanese keyboard

#### Scenario: Switch to Katakana mode and type a katakana word
- **WHEN** the user taps the `ア` toggle and types `"pu-ru"` in the Stage 2 input
- **THEN** the input auto-converts the characters in real time to `"プール"` and evaluates as correct for `プール`

#### Scenario: Submit valid romaji answer
- **WHEN** the user sees `"учитель/преподаватель"`, types `"sensei"` (converted to `"せんせい"`), and submits
- **THEN** the system marks the answer correct, reveals the Japanese word with speaker button, updates and persists the word's progress, and advances to the next card

#### Scenario: Finalize trailing n on submit
- **WHEN** the user types `"nihon"` (live-displayed as `"にほn"`) in `あ` mode or `"ra-men"` (`"ラーメN"`) in `ア` mode and submits
- **THEN** the input finalizes to `"にほん"` or `"ラーメン"` respectively and evaluates against the word's accepted readings

#### Scenario: Submit incorrect romaji answer
- **WHEN** the user submits romaji that does not match any accepted reading
- **THEN** the system marks the answer incorrect, shows the expected Japanese word and romaji with a speaker button, displays a character-by-character kana diff highlighting missing characters (green) and wrong/extra characters (red strikethrough) against the closest expected reading, updates and persists progress, and re-queues the word 2–3 cards later

### Requirement: Session header with stage and streak status
The system SHALL display a back button to return to the lessons list, the active word's current stage label, its current streak progress (`0–2`), and a session progress strip showing deck mastery count (or `Review` mode), remaining session cards, a rough remaining time estimate (`"X left · ~Y min"` / `"< 1 min"` / `"Done"`), and a horizontal session progress bar.

#### Scenario: Return to lessons list
- **WHEN** the user taps the back button during a practice session
- **THEN** the app returns to the lessons list showing updated mastery counts

#### Scenario: Display remaining cards and estimated practice time
- **WHEN** the user is mid-session with 11 cards remaining
- **THEN** the progress strip displays the filled progress bar alongside `11 left · ~2 min`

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

### Requirement: Reveal answer on typing and speaking practice cards
On Stage 2 (Romaji typing), Stage 3 (Japanese pronunciation), and Mastered review cards (including typing fallback), the system SHALL display a `Show answer` button before answering. Tapping it MUST stop any active speech recognition, record a standard mistake (`recordAnswer(..., false)`), persist progress, re-queue the word, auto-play `ja-JP` TTS, and show the feedback card with the target Japanese word, speaker button, and romaji without a character diff.

#### Scenario: Reveal answer on a Stage 2 typing card without typing
- **WHEN** the user taps `Show answer` on an unanswered Stage 2 Romaji typing card with an empty input
- **THEN** the system records a standard mistake (`streak` reset to `0`, `missStreak` incremented, demoting on two consecutive misses), persists progress, re-queues the word in the session, auto-plays `ja-JP` TTS, and shows the feedback card with `Answer revealed`, the target Japanese word with speaker button, romaji, and `Next` without displaying a character diff

#### Scenario: Reveal answer on a Stage 3 pronunciation or Mastered review card
- **WHEN** the user taps `Show answer` on an unanswered Stage 3 pronunciation or Mastered review card (whether idle or actively listening)
- **THEN** any active speech recognition stops, the system records a standard mistake, persists progress, re-queues the word, auto-plays `ja-JP` TTS, and shows the feedback card with `Answer revealed`, the target Japanese word with speaker button, romaji, and `Next` without displaying a heard transcript or character diff

#### Scenario: Do not show reveal button on Stage 1 multiple choice
- **WHEN** a Stage 1 multiple-choice card is displayed
- **THEN** no `Show answer` button is rendered
