# Spec Delta

## Purpose

Provides the Settings screen for global display preferences and configurable 24-hour local practice notifications that announce the learner's current lesson and open directly into practicing it.

## ADDED Requirements

### Requirement: Settings screen header and furigana preference
The system SHALL provide a Settings screen with a minimal top bar containing a back action and title, and SHALL display a "Show Furigana" toggle that updates and persists the user's global furigana visibility preference locally.

#### Scenario: Return from Settings to home screen
- **WHEN** the user taps the back button in the Settings screen header
- **THEN** the application returns to the home lessons list screen

#### Scenario: Toggle furigana visibility in Settings
- **WHEN** the user switches the "Show Furigana" toggle off on the Settings screen
- **THEN** the preference is saved locally and applied across practice and words views

### Requirement: Default 24-hour practice reminders
On first launch when no saved reminder settings exist, the system SHALL seed three enabled daily repeating reminders at `10:00`, `16:00`, and `22:00` formatted in 24-hour `HH:MM` notation without time-of-day period labels.

#### Scenario: Seed default reminders on fresh install
- **WHEN** the application initializes with no previously saved reminder configuration
- **THEN** the Settings screen lists three enabled reminders at `10:00`, `16:00`, and `22:00` repeating `Every day`

### Requirement: Reminder list management
The system SHALL allow the user to add new reminders, edit existing reminders, toggle individual reminders enabled or disabled, and delete reminders from the Settings screen, persisting all changes locally.

#### Scenario: Toggle an existing reminder off
- **WHEN** the user switches the `22:00` reminder toggle off
- **THEN** the `22:00` reminder is persisted as disabled and its scheduled OS notification is canceled while other enabled reminders remain scheduled

#### Scenario: Delete a reminder from the list
- **WHEN** the user deletes the `16:00` reminder
- **THEN** the reminder is removed from persisted settings and its scheduled OS notification is canceled

#### Scenario: Add a new 24-hour reminder
- **WHEN** the user adds a reminder set to `08:30` and saves it
- **THEN** the `08:30` reminder appears in 24-hour format in the reminders list, is persisted locally, and is scheduled with the OS

### Requirement: Combined weekday repeat and specific date scheduling
When adding or editing a reminder, the system SHALL allow selecting a 24-hour time alongside either repeating weekdays or a one-time calendar date. Selecting all seven weekdays SHALL display `Every day`; selecting one to six weekdays SHALL display those weekdays; selecting a calendar date (or zero weekdays, defaulting to the next occurrence today or tomorrow) SHALL clear weekday selection, schedule a one-time reminder, and disable it once fired.

#### Scenario: Configure repeating weekday reminder
- **WHEN** the user selects Monday, Wednesday, and Friday for a `10:00` reminder and saves
- **THEN** the reminder displays `10:00` with `Mon, Wed, Fri` and schedules weekly repeating notifications for those three days

#### Scenario: Switch from repeating weekdays to a specific date
- **WHEN** the user picks a specific calendar date while weekdays are selected
- **THEN** the weekday selection is cleared, the reminder displays the chosen date, and a one-time notification is scheduled for that date and time

#### Scenario: Auto-disable one-time date reminder after firing
- **WHEN** a one-time date reminder's scheduled timestamp is in the past when the app loads or returns to foreground
- **THEN** the reminder's enabled state transitions to disabled

### Requirement: Keyboard-safe reminder editor layout
When adding or editing a reminder, the system SHALL present the reminder editor in a keyboard-avoiding layout (`padding` viewport resize) with a fixed top action bar so all controls remain scrollable above the on-screen keyboard, and interacting with non-text schedule controls (including the `Pick another calendar date` accordion) SHALL dismiss the keyboard and scroll expanded date controls into unobstructed view.

#### Scenario: Edit 24-hour time while soft keyboard is open
- **WHEN** the user focuses the hour or minute input in the reminder editor and the on-screen keyboard appears
- **THEN** the Cancel/Save header and 24-hour time inputs remain visible above the keyboard, controls respond on the first tap, and the scrollable viewport ends above the keyboard so `Pick another calendar date` and other options are not covered

#### Scenario: Open calendar date accordion while keyboard is open
- **WHEN** the on-screen keyboard is open from editing the reminder time and the user taps `Pick another calendar date`
- **THEN** the keyboard dismisses, the calendar accordion expands, and the month calendar grid scrolls into unobstructed view

### Requirement: Notification permission prompt and status banner
The system SHALL request operating-system notification permission once on initial startup when reminders are enabled, and SHALL display a permission status banner with an enable action on the Settings screen whenever notification permission is not granted.

#### Scenario: Prompt once for notification permission on startup
- **WHEN** the user launches the application for the first time with default enabled reminders
- **THEN** the application requests OS notification permission once and records that the startup prompt has occurred

#### Scenario: Show enable banner in Settings when permission is denied
- **WHEN** the user opens the Settings screen while OS notification permission is denied or undetermined
- **THEN** the Settings screen displays a banner indicating notifications are off with an action to request or open notification permissions

### Requirement: Current-lesson notification content and tap navigation
The system SHALL synchronize scheduled local notifications whenever reminder settings, current lesson selection, or word mastery progress changes so each notification names the current lesson and remaining unmastered word count (or all-lessons review when all lessons are mastered), and tapping a delivered notification SHALL open directly into a practice session for that lesson.

#### Scenario: Refresh scheduled notification copy after mastering words
- **WHEN** the user masters words in their current lesson (Lesson 13) leaving 14 unmastered words
- **THEN** enabled scheduled notifications update their body copy to reference Lesson 13 and 14 words remaining

#### Scenario: Tap notification to start practicing the current lesson
- **WHEN** the user taps a delivered practice reminder notification referencing Lesson 13
- **THEN** the application opens directly to the practice session scoped to Lesson 13

#### Scenario: Fall back to all-lessons review when every lesson is completed
- **WHEN** all loaded lessons have reached 100% mastery
- **THEN** scheduled reminder notifications invite the user to review all lessons and tapping one opens combined all-lessons practice
