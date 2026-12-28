# Design: React Navigation Native Stack

## Context

`frontend/App.tsx` currently owns all app state (`lessons`, `progress`, `settings`, `permissionState`, `refreshing`, E2E harness state) and renders one screen at a time via `activeScreen` state. All navigation is 1 level deep from `Lessons` to `Practice`, `Words`, or `Settings`.

## Goals / Non-Goals

- **Goals**:
  - Replace manual `activeScreen` conditional rendering with `@react-navigation/native` + `@react-navigation/native-stack` (`react-native-screens`).
  - Keep `LessonsScreen` mounted beneath pushed routes so scroll position is preserved and return transitions are smooth.
  - Enable native iOS swipe-back gestures and Android hardware/gesture back handling on all pushed screens.
  - Use native OS headers (`headerShown: true`) on `Words` and `Settings`, while keeping custom in-screen headers (`headerShown: false`) on `Lessons` and `Practice`.
  - Keep the inline reminder editor inside `SettingsScreen`, temporarily hiding the native header and disabling swipe-back while `isEditing` is true.
  - Support imperative navigation for notification taps (`navigationRef.navigate`) and E2E seed resets (`navigationRef.reset`).

- **Non-Goals**:
  - Migrating to Expo Router / file-based routing.
  - Extracting the reminder editor into its own stack route.
  - Redesigning screen bodies or changing learning engine logic.

## Decisions

### 1. Typed Native Stack + Serializable Route Params
Define `RootStackParamList` in `frontend/src/navigation/types.ts`:
- `Lessons: undefined`
- `Practice: { mode: 'lesson'; lessonId: string } | { mode: 'all' }`
- `Words: { mode: 'lesson'; lessonId: string } | { mode: 'all' }`
- `Settings: undefined`

Passing only lightweight serializable params (`mode`, `lessonId`) follows React Navigation best practices and ensures screens always resolve up-to-date lesson words from `AppStateContext`.

### 2. Shared `AppStateContext`
Move app-wide state and action callbacks (`lessons`, `allWords`, `progress`, `settings`, `currentLesson`, `permissionState`, `refreshing`, `forcedChoiceDirection`, `e2eSeedVersion`, handlers) into `AppStateContext` so screens consume them directly without prop-drilling through navigator wrappers.

### 3. Native Headers on `Words` and `Settings`
- `Lessons` and `Practice` use `headerShown: false` and retain their existing `SafeAreaView` + custom headers (`Lessons` header/hero and `Practice` stage badge + streak dots).
- `Words` and `Settings` use `headerShown: true` with native stack headers configured via `options` / `navigation.setOptions`:
  - `Words`: native header showing the lesson/`All Words` title, mastery count subtitle, and back button (`testID="words-back-button"`, `testID="words-title"`, `testID="words-summary-count"`). Screen body drops the top safe-area edge (`edges={['left', 'right', 'bottom']}`, or `['left', 'right']` when `IS_E2E_ENABLED`).
  - `Settings`: native header showing `Settings` and back button (`testID="settings-back-button"`, `testID="settings-title"`). When the inline reminder editor is open (`isEditing === true`), `SettingsScreen` sets `headerShown: false` and `gestureEnabled: false` via `navigation.setOptions`, allowing its own `editorHeader` and `BackHandler` to manage editor dismissal cleanly.

### 4. Imperative Navigation via `navigationRef`
Create a typed `navigationRef = createNavigationContainerRef<RootStackParamList>()`:
- **Notification tap**: when `hydrated` and `navigationRef.isReady()`, navigate to `Practice` with `{ mode: 'lesson', lessonId }` or `{ mode: 'all' }`.
- **E2E seed reset**: when applying an E2E preset or URL seed, reset the stack to `[{ name: 'Lessons' }]` via `navigationRef.reset` (when ready) so E2E flows always start from a clean root stack.

### 5. Native Dependencies & Expo Prebuild / CI
Installing `react-native-screens` with Expo SDK 58 (`npx expo install`) selects the SDK-compatible version. Expo autolinking picks up `react-native-screens` automatically on both Android and iOS builds.
