# Spec Delta

## Purpose

Provides the home screen where users view available Japanese vocabulary lessons, monitor mastery progress, toggle furigana visibility, refresh lesson data, and start practicing a single lesson or all lessons together.

## ADDED Requirements

### Requirement: Display lessons with mastery progress
The system SHALL display every lesson returned by the lesson repository with its title, the count of mastered words out of total words (`X / N mastered`), and a visual progress bar reflecting mastery ratio.

#### Scenario: Render Lesson 1 with initial progress
- **WHEN** the user opens the home screen with no prior progress
- **THEN** Lesson 1 is shown with `0 / 30 mastered` and a 0% progress bar

#### Scenario: Reflect updated mastery after practice
- **WHEN** the user returns to the home screen after mastering words in a lesson
- **THEN** the lesson card displays the updated mastered count and progress bar

### Requirement: Launch single-lesson or all-lessons practice
The system SHALL allow the user to tap any lesson card to start a practice session for that lesson, or tap a "Practice All Lessons" button to practice words aggregated across all loaded lessons.

#### Scenario: Start single lesson practice
- **WHEN** the user taps a lesson card
- **THEN** the app transitions to a practice session scoped to that lesson's words

#### Scenario: Start combined practice across all lessons
- **WHEN** the user taps "Practice All Lessons"
- **THEN** the app transitions to a practice session containing words from all loaded lessons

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
