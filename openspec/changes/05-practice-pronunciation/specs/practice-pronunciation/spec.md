# Spec Delta

## Purpose

Adds Stage 3 Japanese pronunciation practice where users see a Russian prompt, speak the Japanese word aloud for native `ja-JP` speech-to-text evaluation, hear TTS pronunciation on feedback, or fall back to romaji typing when unable to speak.

## ADDED Requirements

### Requirement: Stage 3 Russian-to-Japanese pronunciation prompt
The system SHALL present Stage 3 words (and Mastered review words) by displaying the Russian translation and a control to record and transcribe spoken Japanese in `ja-JP`, showing the live recognized transcript to the user.

#### Scenario: Pronounce Japanese word accurately
- **WHEN** the user sees `"студент"`, activates speech input, and says `"がくせい"` (transcribed as `"学生"` or `"がくせい"`)
- **THEN** the system marks the answer correct, displays the recognized transcript and Japanese word with a speaker button, and advances the word's streak (promoting to Stage 4 Mastered on the second consecutive correct answer)

#### Scenario: Pronounce Japanese word incorrectly
- **WHEN** the user speaks a word whose transcript does not match the word's kanji or accepted kana readings
- **THEN** the system marks the answer incorrect, shows what was heard alongside the expected Japanese word and speaker button, resets the streak (demoting to Stage 2 on two consecutive misses), and re-queues the word

### Requirement: Non-penalizing typing fallback when unable to speak
The system SHALL provide a "Can't speak now" control on Stage 3 cards that switches the current card to the Stage 2 romaji typing input without demoting or penalizing the word's stage or streak.

#### Scenario: Use typing fallback in a quiet environment
- **WHEN** the user taps "Can't speak now" on a Stage 3 card and types the correct romaji
- **THEN** the card is evaluated using romaji matching and updates progress normally without demoting the word from Stage 3
