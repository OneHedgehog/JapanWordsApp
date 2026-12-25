# Design

## Context

`JapanWordsApp` is an offline-first Expo (`expo-dev-client`, SDK 58) application using simple state-driven screen routing in `frontend/App.tsx` (`ActiveScreen` union) and `AsyncStorage` persistence in `frontend/src/storage/progress.ts`. See `proposal.md` for product motivation and `specs/` for behavioral requirements. Follows `openspec/config.yaml` conventions (descriptive enums and named constants instead of magic numbers/literals).

## Goals / Non-Goals

**Goals:**
- Deterministic, pure resolution and auto-advancement of the learner's current lesson across out-of-order study.
- Zero-backend local OS notification scheduling (`DAILY`, `WEEKLY`, and `DATE` triggers) via `expo-notifications`, kept fresh whenever in-app progress or settings change.
- Self-contained 24-hour time and weekday/calendar-date reminder editor inside `SettingsScreen.tsx` without fragile third-party native picker dependencies.
- Graceful optional native-module guard so web or unbuilt binaries remain usable without crashing on import.

**Non-Goals:**
- Remote push notification servers (FCM/APNs backend) or user accounts.
- Background JS execution when notifications fire while the app is closed (not needed since lesson state only mutates while the app is open).

## Decisions

### 1. Current Lesson Resolution & Auto-Advance (`frontend/src/engine/currentLesson.ts`)
- Store `currentLessonId: string | null` inside `AppSettings`.
- `resolveCurrentLesson(lessons, progress, currentLessonId)`:
  1. If `currentLessonId` matches a loaded lesson that is **not yet 100% mastered** (`mastered < total`), return that lesson.
  2. If `currentLessonId` matches a loaded lesson that **is now 100% mastered**, search forward from its index in manifest order (wrapping around to index `0`) for the next uncompleted lesson (`mastered < total`).
  3. Otherwise (unset or invalid `currentLessonId`), return the first uncompleted lesson in manifest order, or `null` when all loaded lessons are 100% mastered.
- Whenever `progress` updates in `App.tsx` and causes the previously pinned `currentLessonId` to reach `100%` mastery, persist the newly resolved next uncompleted lesson's `id` into `AppSettings.currentLessonId` so auto-advancement is durable.
- *Alternative considered*: Implicitly updating `currentLessonId` to whichever lesson was most recently opened. Rejected because briefly reviewing a completed lesson (e.g., Lesson 1) would unintentionally hijack an out-of-order target lesson (e.g., Lesson 13).

### 2. Unified Reminder Data Model (`frontend/src/types.ts`)
- Represent weekdays with a descriptive enum matching `expo-notifications` weekday numbering (`Weekday.Sunday = 1` .. `Weekday.Saturday = 7`, displayed in UI order Monday–Sunday via `ORDERED_WEEKDAYS`) and named constants (`DEFAULT_REMINDER_HOURS = [10, 16, 22]`, `DEFAULT_REMINDER_MINUTE = 0`, `DAYS_IN_WEEK = 7`, `HOURS_IN_DAY = 24`, `MINUTES_IN_HOUR = 60`).
- `PracticeReminder`:
  ```ts
  export interface PracticeReminder {
    id: string;
    hour: number;       // 0..23
    minute: number;     // 0..59
    enabled: boolean;
    weekdays: Weekday[]; // 7 = Every day, 1..6 = specific weekdays, [] when one-time date
    date: string | null; // ISO YYYY-MM-DD when one-time date mode is active; null when repeating
  }
  ```
- Mutual exclusion invariant enforced in the editor:
  - Toggling weekdays when `weekdays.length > 0` sets `date: null`.
  - Deselecting the last weekday automatically populates `date` with today's `YYYY-MM-DD` (if `HH:MM` is still in the future) or tomorrow's `YYYY-MM-DD`.
  - Picking a calendar date sets `date: 'YYYY-MM-DD'` and clears `weekdays: []`.
- On app load and `AppState` foreground resume, prune/auto-disable any enabled one-time reminder (`date !== null`) whose local `YYYY-MM-DDTHH:MM` timestamp is `<= Date.now()`.

### 3. Local Notification Synchronization & Deep-Link Tap (`frontend/src/notifications/reminders.ts`)
- Guard `expo-notifications` access using `Platform.OS !== 'web'` and `requireOptionalNativeModule('ExpoNotificationScheduler')` / `requireOptionalNativeModule('ExpoNotificationsEmitter')` before requiring `expo-notifications` (same pattern as `SpeechInput.tsx`) so web and unbuilt Expo Go binaries degrade gracefully.
- Configure foreground presentation via `setNotificationHandler` so reminders still surface if triggered while the app is open.
- **Re-sync strategy**: Since at most a handful of user reminders exist, `syncScheduledReminders({ reminders, currentLesson, progress })` cancels previously scheduled notifications (`cancelAllScheduledNotificationsAsync()`) and schedules active triggers for each `enabled` reminder:
  - `weekdays.length === DAYS_IN_WEEK` → 1 `DAILY` trigger (`{ hour, minute }`).
  - `1 <= weekdays.length < DAYS_IN_WEEK` → `weekdays.length` `WEEKLY` triggers (`{ weekday, hour, minute }`).
  - `date !== null` (and target timestamp `> Date.now()`) → 1 `DATE` trigger (`{ date: targetDate }`).
  - On Android, ensure a default notification channel (`practice-reminders`, `AndroidImportance.HIGH`) is registered.
- **Notification payload & copy**:
  - When `currentLesson` is non-null: title `"Japanese Practice"`, body `"${currentLesson.title}: ${remaining} words left to master"`, `data: { target: NotificationTarget.CurrentLesson, lessonId: currentLesson.id }`.
  - When all lessons are completed (`currentLesson === null`): body `"All lessons mastered — tap for a quick review"`, `data: { target: NotificationTarget.AllLessons }`.
- **Tap handling in `App.tsx`**:
  - Listen to `addNotificationResponseReceivedListener` and inspect `getLastNotificationResponse()` once `lessons` finish loading on cold start (clearing handled responses and tracking handled response IDs so the same tap does not re-trigger).
  - Navigate `activeScreen` directly to `{ kind: 'practice', title: lesson.title, words: lesson.words }` (or combined `All Lessons` practice when `target === NotificationTarget.AllLessons`).

### 4. Pure React Native 24h Time & Calendar Picker in `SettingsScreen.tsx`
- Add `{ kind: 'settings' }` to `ActiveScreen` in `App.tsx`.
- Build the Add/Edit Reminder modal inside `SettingsScreen.tsx` with pure React Native controls:
  - 24-hour `HH` (`00–23`) and `MM` (`00–59`, with `-1 / +1` and `-5 / +5` or direct numeric input / steppers) controls formatted strictly in 24-hour `HH:MM`.
  - Seven weekday pills (`Mon`–`Sun`) plus an inline month calendar / date selector for `YYYY-MM-DD` (preventing past dates).
- *Rationale*: Avoids adding `@react-native-community/datetimepicker`, keeping native module surface minimal (`expo-notifications` only) and guaranteeing identical 24-hour formatting regardless of device 12h/24h locale quirks.

## Risks / Trade-offs

- **[Native module requires dev-client rebuild]** → Adding `expo-notifications` and Android 13+ `android.permission.POST_NOTIFICATIONS` in `frontend/app.json` requires rebuilding the native client (`cd frontend && npx expo run:android` / `npx expo run:ios`). Mitigation: Optional native-module guard prevents runtime crashes on web or stale binaries and surfaces a clear status indicator in `SettingsScreen`.
- **[Static OS repeating notification text if user ignores reminders for multiple days]** → Because `currentLesson` and remaining word count do not change while the app is closed, the static copy scheduled during the last session remains accurate every day until the user next practices.
- **[High-frequency re-scheduling during active practice]** → Re-scheduling OS notifications on every single card answer could cause unnecessary bridge chatter. Mitigation: Debounce or coalesce `syncScheduledReminders` calls (e.g., `REMINDER_SYNC_DEBOUNCE_MS = 500`) in `App.tsx` when `progress` or `settings` changes.
