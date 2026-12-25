export interface Manifest {
  version: number;
  updatedAt: string;
  lessons: LessonSummary[];
}

export interface LessonSummary {
  id: string;
  title: string;
  wordCount: number;
  updatedAt: string;
  url: string;
}

export interface Lesson {
  id: string;
  title: string;
  words: WordEntry[];
}

export interface WordEntry {
  id: string;
  kanji: string | null;
  kana: string;
  readings: string[];
  romaji: string;
  ru: string;
}

export enum Stage {
  MultipleChoice = 1,
  RomajiTyping = 2,
  JapanesePronunciation = 3,
  Mastered = 4,
}

export interface WordProgress {
  stage: Stage;
  streak: number;
  missStreak: number;
  introduced?: boolean;
}

export enum Weekday {
  Sunday = 1,
  Monday = 2,
  Tuesday = 3,
  Wednesday = 4,
  Thursday = 5,
  Friday = 6,
  Saturday = 7,
}

export const ORDERED_WEEKDAYS: readonly Weekday[] = [
  Weekday.Monday,
  Weekday.Tuesday,
  Weekday.Wednesday,
  Weekday.Thursday,
  Weekday.Friday,
  Weekday.Saturday,
  Weekday.Sunday,
];

export enum NotificationTarget {
  CurrentLesson = 'current-lesson',
  AllLessons = 'all-lessons',
}

export const DEFAULT_REMINDER_HOURS: readonly number[] = [10, 16, 22];
export const DEFAULT_REMINDER_MINUTE = 0;
export const DAYS_IN_WEEK = 7;
export const HOURS_IN_DAY = 24;
export const MINUTES_IN_HOUR = 60;

export interface PracticeReminder {
  id: string;
  hour: number;
  minute: number;
  enabled: boolean;
  weekdays: Weekday[];
  date: string | null;
}

export interface AppSettings {
  showFurigana: boolean;
  currentLessonId: string | null;
  reminders: PracticeReminder[];
  notificationPermissionPrompted: boolean;
}

export interface LessonRepository {
  getManifest(): Promise<Manifest>;
  getLesson(id: string): Promise<Lesson>;
}
