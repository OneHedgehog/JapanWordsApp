# Design

## Context

Builds on `01-scaffold-data-contract` and `02-learning-engine-storage`. See `proposal.md` for motivation and `specs/lessons-list/spec.md` for behavioral requirements.

Constraints: minimal code, 2 screens total, happy-path only (no `try`/`catch`), no unit tests.

## Goals / Non-Goals

**Goals:**
- Single clean `LessonsScreen.tsx` using built-in React Native `FlatList`, `RefreshControl`, `Switch`, and `Pressable`.
- State-based 2-screen switching in `frontend/App.tsx` (no `react-navigation` or `expo-router` boilerplate).

**Non-Goals:**
- Word-list browsing or manual per-word reset UI.
- Practice card interaction (covered in `04` and `05`).

## Decisions

- **React state screen switching in `frontend/App.tsx` instead of a router**: With only 2 screens (`LessonsScreen` and `PracticeScreen`), a single `activeSession` state variable (`{ title: string; words: WordEntry[] } | null`) saves dependencies and boilerplate.
- **Load all lessons from manifest on mount/refresh**: Keeps `Practice All Lessons` and per-lesson mastery counts instant from memory and matches how cached GCS JSON files will behave later.
- **Built-in Android status bar inset via `StatusBar.currentHeight`**: React Native's built-in `SafeAreaView` only applies top insets on iOS; adding `Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) : 0` keeps the header clear of the Android status bar without adding `react-native-safe-area-context`.

## Risks / Trade-offs

- **No deep linking or multi-screen history stack** → Acceptable for a 2-screen personal learning app; easy to add Expo Router later if the app grows.
