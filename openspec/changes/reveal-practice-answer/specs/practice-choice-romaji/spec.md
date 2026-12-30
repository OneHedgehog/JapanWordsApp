# Spec Delta

## ADDED Requirements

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
