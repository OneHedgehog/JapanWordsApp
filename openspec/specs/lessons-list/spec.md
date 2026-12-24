# lessons-list Specification

## Purpose

Provides the home screen where users view available Japanese vocabulary lessons, monitor mastery progress, toggle furigana visibility, refresh lesson data, and start practicing a single lesson or all lessons together.

## Requirements

### Requirement: Display lessons with mastery progress
The system SHALL display every lesson returned by the lesson repository with its title, the count of mastered words out of total words (`X / N mastered`), the count of unmastered words remaining when in progress (`Y left`), a visual progress bar reflecting mastery ratio, and a `Completed ✓` status badge when all words in the lesson are mastered (`total > 0 && mastered === total`).

#### Scenario: Render Lesson 1 with initial progress
- **WHEN** the user opens the home screen with no prior progress
- **THEN** Lesson 1 is shown with `0 / 30 mastered · 30 left` and a 0% progress bar

#### Scenario: Reflect updated mastery after practice
- **WHEN** the user returns to the home screen after mastering 4 words in Lesson 1
- **THEN** the lesson card displays `4 / 30 mastered · 26 left` and an updated progress bar

#### Scenario: Mark lesson Completed when all words reach Mastered
- **WHEN** all 30 words in Lesson 1 have reached `Stage.Mastered`
- **THEN** the lesson card displays a `Completed ✓` badge, `30 / 30 mastered · Tap to review`, and a 100% progress bar

### Requirement: Launch single-lesson or all-lessons practice
The system SHALL allow the user to tap an in-progress lesson card to start a bounded learning session for that lesson, tap a `Completed ✓` lesson card to start a bounded review session in the highest active stage (`Stage.RomajiTyping`), or tap "Practice All Lessons" to practice words aggregated across all loaded lessons.

#### Scenario: Start single lesson practice
- **WHEN** the user taps an in-progress lesson card
- **THEN** the app transitions to a bounded learning session scoped to that lesson's words

#### Scenario: Start review session on a completed lesson
- **WHEN** the user taps a lesson card marked `Completed ✓`
- **THEN** the app transitions to a bounded review session presenting that lesson's mastered words in `Stage.RomajiTyping`

#### Scenario: Start combined practice across all lessons
- **WHEN** the user taps "Practice All Lessons"
- **THEN** the app transitions to a bounded practice session containing words from all loaded lessons

### Requirement: Global furigana visibility toggle
The system SHALL provide a furigana toggle on the home screen that updates and persists the user's furigana preference locally.

#### Scenario: Toggle furigana off
- **WHEN** the user switches the "Show Furigana" toggle off
- **THEN** the preference is saved locally and passed to practice sessions

### Requirement: Pull-to-refresh lesson reload
The system SHALL support pull-to-refresh on the lessons list to reload the manifest and lessons from the lesson repository.

#### Scenario: Pull to refresh lessons list
- **WHEN** the user pulls down on the lessons list
- **THEN** the list reloads lessons from the repository and updates the displayed entries

### Requirement: Safe area and status bar clearance
The system SHALL offset the screen content below the device status bar and safe area insets on both iOS and Android so the header does not overlap system status icons or clock.

#### Scenario: Render header on Android devices with status bar
- **WHEN** the user opens the home screen on an Android device
- **THEN** the "Japanese Words" header is positioned below the system status bar without intersecting the clock or notification icons
