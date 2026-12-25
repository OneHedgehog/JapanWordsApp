import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AppSettings,
  DEFAULT_REMINDER_HOURS,
  DEFAULT_REMINDER_MINUTE,
  HOURS_IN_DAY,
  MINUTES_IN_HOUR,
  ORDERED_WEEKDAYS,
  PracticeReminder,
  Weekday,
  WordProgress,
} from '../types';

const PROGRESS_KEY = 'progress';
const SETTINGS_KEY = 'settings';
const DATE_SEGMENT_COUNT = 3;
const MONTH_INDEX_OFFSET = 1;
const ZERO_TIME_PART = 0;

export function createDefaultReminders(): PracticeReminder[] {
  return DEFAULT_REMINDER_HOURS.map((hour) => ({
    id: `default-${hour}`,
    hour,
    minute: DEFAULT_REMINDER_MINUTE,
    enabled: true,
    weekdays: [...ORDERED_WEEKDAYS],
    date: null,
  }));
}

export function createDefaultSettings(): AppSettings {
  return {
    showFurigana: true,
    currentLessonId: null,
    reminders: createDefaultReminders(),
    notificationPermissionPrompted: false,
  };
}

export function parseReminderDateTimestamp(
  dateStr: string,
  hour: number,
  minute: number,
): Date | null {
  const parts = dateStr.split('-').map((part) => Number(part));
  if (parts.length !== DATE_SEGMENT_COUNT || parts.some((num) => !Number.isInteger(num))) {
    return null;
  }
  const [year, month, day] = parts;
  const target = new Date(
    year,
    month - MONTH_INDEX_OFFSET,
    day,
    hour,
    minute,
    ZERO_TIME_PART,
    ZERO_TIME_PART,
  );
  if (
    Number.isNaN(target.getTime()) ||
    target.getFullYear() !== year ||
    target.getMonth() !== month - MONTH_INDEX_OFFSET ||
    target.getDate() !== day
  ) {
    return null;
  }
  return target;
}

export function disableExpiredOneTimeReminders(
  reminders: PracticeReminder[],
  now: Date = new Date(),
): { reminders: PracticeReminder[]; changed: boolean } {
  let changed = false;
  const nextReminders = reminders.map((reminder) => {
    if (!reminder.enabled || reminder.date === null) {
      return reminder;
    }
    const target = parseReminderDateTimestamp(reminder.date, reminder.hour, reminder.minute);
    if (!target || target.getTime() <= now.getTime()) {
      changed = true;
      return { ...reminder, enabled: false };
    }
    return reminder;
  });
  return { reminders: nextReminders, changed };
}

function isValidWeekday(value: unknown): value is Weekday {
  return typeof value === 'number' && ORDERED_WEEKDAYS.includes(value as Weekday);
}

function normalizeReminder(raw: Partial<PracticeReminder>, index: number): PracticeReminder {
  const hour =
    typeof raw.hour === 'number' &&
    Number.isInteger(raw.hour) &&
    raw.hour >= ZERO_TIME_PART &&
    raw.hour < HOURS_IN_DAY
      ? raw.hour
      : DEFAULT_REMINDER_HOURS[ZERO_TIME_PART];
  const minute =
    typeof raw.minute === 'number' &&
    Number.isInteger(raw.minute) &&
    raw.minute >= ZERO_TIME_PART &&
    raw.minute < MINUTES_IN_HOUR
      ? raw.minute
      : DEFAULT_REMINDER_MINUTE;
  const weekdays = Array.isArray(raw.weekdays)
    ? ORDERED_WEEKDAYS.filter((day) => raw.weekdays?.some((item) => isValidWeekday(item) && item === day))
    : [];
  const date = typeof raw.date === 'string' && raw.date.length > ZERO_TIME_PART ? raw.date : null;

  return {
    id: typeof raw.id === 'string' && raw.id.length > ZERO_TIME_PART ? raw.id : `reminder-${index}`,
    hour,
    minute,
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : true,
    weekdays: date !== null ? [] : weekdays.length > ZERO_TIME_PART ? weekdays : [...ORDERED_WEEKDAYS],
    date,
  };
}

function normalizeSettings(raw: Partial<AppSettings> | null): AppSettings {
  const defaults = createDefaultSettings();
  if (!raw) {
    return defaults;
  }
  return {
    showFurigana:
      typeof raw.showFurigana === 'boolean' ? raw.showFurigana : defaults.showFurigana,
    currentLessonId:
      typeof raw.currentLessonId === 'string' ? raw.currentLessonId : null,
    reminders: Array.isArray(raw.reminders)
      ? raw.reminders.map((item, idx) => normalizeReminder(item, idx))
      : defaults.reminders,
    notificationPermissionPrompted: raw.notificationPermissionPrompted === true,
  };
}

export async function loadProgress(): Promise<Record<string, WordProgress>> {
  const raw = await AsyncStorage.getItem(PROGRESS_KEY);
  return raw ? (JSON.parse(raw) as Record<string, WordProgress>) : {};
}

export async function saveProgress(progress: Record<string, WordProgress>): Promise<void> {
  await AsyncStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
}

export async function loadSettings(): Promise<AppSettings> {
  const raw = await AsyncStorage.getItem(SETTINGS_KEY);
  const parsed = raw ? (JSON.parse(raw) as Partial<AppSettings>) : null;
  const normalized = normalizeSettings(parsed);
  const { reminders, changed } = disableExpiredOneTimeReminders(normalized.reminders);
  const finalSettings: AppSettings = changed ? { ...normalized, reminders } : normalized;
  if (raw && changed) {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(finalSettings));
  }
  return finalSettings;
}

export async function saveSettings(settings: Partial<AppSettings>): Promise<void> {
  const raw = await AsyncStorage.getItem(SETTINGS_KEY);
  const existing = normalizeSettings(raw ? (JSON.parse(raw) as Partial<AppSettings>) : null);
  const merged: AppSettings = { ...existing, ...settings };
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
}
