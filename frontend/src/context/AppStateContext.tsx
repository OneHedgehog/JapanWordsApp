import React, { createContext, useContext } from 'react';
import { E2EChoiceDirection } from '../e2e/e2eHarness';
import { NotificationPermissionState } from '../notifications/reminders';
import {
  AppSettings,
  Lesson,
  PracticeReminder,
  WordEntry,
  WordProgress,
} from '../types';

export interface AppStateContextValue {
  lessons: Lesson[];
  allWords: WordEntry[];
  progress: Record<string, WordProgress>;
  settings: AppSettings;
  currentLesson: Lesson | null;
  permissionState: NotificationPermissionState;
  refreshing: boolean;
  forcedChoiceDirection: E2EChoiceDirection | null;
  e2eSeedVersion: number;
  setProgress: React.Dispatch<React.SetStateAction<Record<string, WordProgress>>>;
  onRefresh: () => void;
  onToggleFurigana: (value: boolean) => void;
  onSetCurrentLesson: (lesson: Lesson) => void;
  onMarkVisitedLessonIfActive: (lesson: Lesson) => void;
  onRemindersChange: (nextReminders: PracticeReminder[]) => void;
  onRequestPermission: () => void;
  onResetWord: (wordId: string) => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export const AppStateProvider = AppStateContext.Provider;

export function useAppState(): AppStateContextValue {
  const value = useContext(AppStateContext);
  if (!value) {
    throw new Error('useAppState must be used within an AppStateProvider');
  }
  return value;
}
