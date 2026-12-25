# Spec Delta

## Purpose

Defines the per-word mastery state machine, answer evaluation rules for multiple-choice, romaji typing, and Japanese pronunciation, session word scheduling, and local persistence of progress and display preferences.

## ADDED Requirements

### Requirement: Per-word stage progression and demotion
The system SHALL track each word independently across four named `Stage` enum values (`Stage.MultipleChoice = 1`, `Stage.RomajiTyping = 2`, `Stage.JapanesePronunciation = 3`, `Stage.Mastered = 4`), using named constants for progression and demotion thresholds (`PROMOTION_STREAK = 3`, `DEMOTION_MISS_STREAK = 2`). Three consecutive correct answers MUST promote a word by one stage and reset its streak. A wrong answer MUST reset its streak to zero; two consecutive wrong answers MUST demote a word by one stage when above `Stage.MultipleChoice` and reset its miss streak.

#### Scenario: Promote word after three consecutive correct answers
- **WHEN** a word at Stage 1 with a streak of 2 is answered correctly
- **THEN** the word advances to Stage 2 with streak 0 and miss streak 0

#### Scenario: Mark word mastered from Stage 3
- **WHEN** a word at Stage 3 with a streak of 2 is answered correctly
- **THEN** the word advances to Stage 4 (Mastered) with streak 0

#### Scenario: Demote word after two consecutive misses
- **WHEN** a word at Stage 2 with a miss streak of 1 is answered incorrectly
- **THEN** the word demotes to Stage 1 with streak 0 and miss streak 0

#### Scenario: Floor demotion at Stage 1
- **WHEN** a word at Stage 1 is answered incorrectly twice in a row
- **THEN** the word remains at Stage 1 with streak 0

### Requirement: Deduplicated multiple-choice distractors
The system SHALL generate four shuffled answer choices for Stage 1 (the target word plus three distractors) and MUST ensure no two choices share the same Russian translation.

#### Scenario: Exclude duplicate Russian meanings from distractors
- **WHEN** choices are built for a word whose Russian translation matches another word in the deck (such as `先生` and `教師` both translating to `учитель/преподаватель`)
- **THEN** the four returned choices include the target word and three distractors with distinct Russian translations

### Requirement: Flexible romaji answer evaluation
The system SHALL accept a typed romaji answer when its normalized kana form matches any accepted reading of the word, ignoring letter case, whitespace, and Hepburn/Kunrei spelling differences.

#### Scenario: Accept Hepburn and Kunrei variants
- **WHEN** the user types `watashi` or `watasi` for `わたし`, or `ano hito` or `anohito` for `あの人`
- **THEN** the system evaluates the answer as correct

#### Scenario: Accept alternative readings for slash words
- **WHEN** the user types `dare` or `donata` for `だれ/どなた`
- **THEN** the system evaluates the answer as correct

### Requirement: Japanese speech transcript evaluation
The system SHALL accept a Japanese speech-to-text transcript when, after stripping punctuation and whitespace, it matches the word's kanji form or any of its accepted kana readings.

#### Scenario: Match spoken kanji or kana transcript
- **WHEN** speech recognition returns `先生` or `せんせい` for `先生`
- **THEN** the system evaluates the spoken answer as correct

### Requirement: Session word scheduling
The system SHALL prioritize due re-queued missed words first, then non-mastered words (lowest stage and streak first), and fall back to mastered words only when all words in the deck are mastered.

#### Scenario: Serve re-queued missed word ahead of new words
- **WHEN** a previously missed word is due in the re-queue list
- **THEN** the scheduler selects that missed word as the next card

### Requirement: Local persistence of progress and preferences
The system SHALL persist per-word mastery progress and the global furigana visibility preference locally on the device across app restarts without requiring user accounts.

#### Scenario: Restore progress and furigana toggle after restart
- **WHEN** the application launches after saving word progress and toggling furigana off
- **THEN** the saved per-word progress map and furigana preference are restored
