# app-navigation Specification

## Purpose

Defines native stack navigation across the app's screens (`Lessons`, `Practice`, `Words`, `Settings`), including native transitions, hardware/gesture back behavior, header configuration, and imperative navigation for notification taps and E2E resets.

## ADDED Requirements

### Requirement: Native stack navigation across app screens
The system SHALL manage screen transitions using `@react-navigation/native` and `@react-navigation/native-stack` (`react-native-screens`) with `Lessons` as the initial route and `Practice`, `Words`, and `Settings` as stack routes using serializable route parameters. Pushing a route SHALL keep `Lessons` mounted underneath so returning preserves list state and scroll position.

#### Scenario: Navigate from Lessons to Practice, Words, or Settings
- **WHEN** the user opens a lesson practice, word list, or settings from `Lessons`
- **THEN** the target route pushes onto the native stack with native transition animation while `Lessons` remains mounted underneath

#### Scenario: Return via native back gesture or Android hardware back
- **WHEN** the user triggers the iOS swipe-back gesture or Android hardware/gesture back on `Practice`, `Words`, or `Settings` (outside the reminder editor)
- **THEN** the top route pops from the native stack and returns to `Lessons`

### Requirement: Native OS headers on Words and Settings
The system SHALL display native stack headers (`headerShown: true`) on `Words` and `Settings`, and keep custom in-screen headers (`headerShown: false`) on `Lessons` and `Practice`. While the inline reminder editor is open in `Settings`, the native header MUST be hidden and swipe-back disabled so the editor's own header and Android back handler control dismissal.

#### Scenario: Render native header on Words screen
- **WHEN** the user opens `Words` for a lesson or `All Words`
- **THEN** a native stack header displays the screen title, mastery summary count, and a back control that pops to `Lessons`

#### Scenario: Render native header on Settings screen and hide during reminder editing
- **WHEN** the user opens `Settings` and then opens the reminder editor
- **THEN** `Settings` displays a native stack header with title `Settings` and a back control, and hides the native header while the reminder editor is active

### Requirement: Imperative navigation for notification taps and E2E resets
The system SHALL route practice notification taps through a shared navigation ref to the `Practice` stack screen with the target lesson or all-lessons parameters, and SHALL reset the navigation stack to `Lessons` when an E2E preset or deep-link seed is applied.

#### Scenario: Open Practice from a reminder notification tap
- **WHEN** the user taps a scheduled reminder notification targeting the current lesson or all lessons
- **THEN** the navigation ref navigates to `Practice` with the corresponding serializable route parameters

#### Scenario: Reset stack to Lessons on E2E seed
- **WHEN** an E2E preset or deep-link seed is applied while on any screen
- **THEN** the navigation stack resets to `Lessons` as the sole root route
