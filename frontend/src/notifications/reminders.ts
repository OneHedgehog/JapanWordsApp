import { requireOptionalNativeModule } from 'expo';
import { Linking, Platform } from 'react-native';
import { IS_E2E_ENABLED } from '../e2e/e2eHarness';
import { countLessonMastered } from '../engine/currentLesson';
import { parseReminderDateTimestamp } from '../storage/progress';
import {
  DAYS_IN_WEEK,
  Lesson,
  NotificationTarget,
  ORDERED_WEEKDAYS,
  PracticeReminder,
  Weekday,
  WordProgress,
} from '../types';

const NATIVE_SCHEDULER_MODULE = 'ExpoNotificationScheduler';
const NATIVE_EMITTER_MODULE = 'ExpoNotificationsEmitter';
const REMINDER_CHANNEL_ID = 'practice-reminders';
const REMINDER_CHANNEL_NAME = 'Practice Reminders';
const NOTIFICATION_TITLE = 'Japanese Practice';
const SINGLE_WORD_COUNT = 1;
const EMPTY_COUNT = 0;
const TIME_PAD_LENGTH = 2;
const REMINDER_SYNC_DEBOUNCE_MS = 400;

export const WEEKDAY_SHORT_LABELS: Record<Weekday, string> = {
  [Weekday.Monday]: 'Mon',
  [Weekday.Tuesday]: 'Tue',
  [Weekday.Wednesday]: 'Wed',
  [Weekday.Thursday]: 'Thu',
  [Weekday.Friday]: 'Fri',
  [Weekday.Saturday]: 'Sat',
  [Weekday.Sunday]: 'Sun',
};

export enum NotificationPermissionState {
  Granted = 'granted',
  Denied = 'denied',
  Undetermined = 'undetermined',
  Unavailable = 'unavailable',
}

export interface ParsedNotificationTap {
  responseId: string;
  target: NotificationTarget;
  lessonId: string | null;
}

export interface ReminderSyncParams {
  reminders: PracticeReminder[];
  currentLesson: Lesson | null;
  progress: Record<string, WordProgress>;
}

type NotificationsPackage = typeof import('expo-notifications');

const notificationsPackage: NotificationsPackage | null =
  Platform.OS !== 'web' &&
  Boolean(requireOptionalNativeModule(NATIVE_SCHEDULER_MODULE)) &&
  Boolean(requireOptionalNativeModule(NATIVE_EMITTER_MODULE))
    ? (require('expo-notifications') as NotificationsPackage)
    : null;

if (notificationsPackage) {
  notificationsPackage.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export function formatTime24h(hour: number, minute: number): string {
  const hh = String(hour).padStart(TIME_PAD_LENGTH, '0');
  const mm = String(minute).padStart(TIME_PAD_LENGTH, '0');
  return `${hh}:${mm}`;
}

export function formatDateIsoLocal(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + SINGLE_WORD_COUNT).padStart(TIME_PAD_LENGTH, '0');
  const day = String(date.getDate()).padStart(TIME_PAD_LENGTH, '0');
  return `${year}-${month}-${day}`;
}

export function resolveNextOccurrenceDateIso(
  hour: number,
  minute: number,
  now: Date = new Date(),
): string {
  const candidate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    hour,
    minute,
    EMPTY_COUNT,
    EMPTY_COUNT,
  );
  if (candidate.getTime() <= now.getTime()) {
    candidate.setDate(candidate.getDate() + SINGLE_WORD_COUNT);
  }
  return formatDateIsoLocal(candidate);
}

export function formatReminderSchedule(reminder: PracticeReminder): string {
  if (reminder.date !== null) {
    return reminder.date;
  }
  if (reminder.weekdays.length === DAYS_IN_WEEK) {
    return 'Every day';
  }
  const ordered = ORDERED_WEEKDAYS.filter((day) => reminder.weekdays.includes(day));
  if (ordered.length === EMPTY_COUNT) {
    return 'One time';
  }
  return ordered.map((day) => WEEKDAY_SHORT_LABELS[day]).join(', ');
}

export function isNotificationsSupported(): boolean {
  return notificationsPackage !== null;
}

export async function getNotificationPermissionState(): Promise<NotificationPermissionState> {
  if (!notificationsPackage) {
    return NotificationPermissionState.Unavailable;
  }
  const status = await notificationsPackage.getPermissionsAsync();
  if (status.granted) {
    return NotificationPermissionState.Granted;
  }
  return status.canAskAgain
    ? NotificationPermissionState.Undetermined
    : NotificationPermissionState.Denied;
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (!notificationsPackage) {
    return NotificationPermissionState.Unavailable;
  }
  const current = await notificationsPackage.getPermissionsAsync();
  if (current.granted) {
    return NotificationPermissionState.Granted;
  }
  if (!current.canAskAgain) {
    await Linking.openSettings();
    return NotificationPermissionState.Denied;
  }
  const requested = await notificationsPackage.requestPermissionsAsync();
  if (requested.granted) {
    return NotificationPermissionState.Granted;
  }
  return requested.canAskAgain
    ? NotificationPermissionState.Undetermined
    : NotificationPermissionState.Denied;
}

async function ensureAndroidChannel(pkg: NotificationsPackage): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }
  await pkg.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
    name: REMINDER_CHANNEL_NAME,
    importance: pkg.AndroidImportance.HIGH,
  });
}

function buildNotificationPayload(
  currentLesson: Lesson | null,
  progress: Record<string, WordProgress>,
): {
  title: string;
  body: string;
  data: Record<string, string>;
} {
  if (!currentLesson) {
    return {
      title: NOTIFICATION_TITLE,
      body: 'All lessons mastered — tap to review your vocabulary',
      data: {
        target: NotificationTarget.AllLessons,
      },
    };
  }

  const mastered = countLessonMastered(currentLesson, progress);
  const remaining = Math.max(currentLesson.words.length - mastered, EMPTY_COUNT);
  const wordLabel = remaining === SINGLE_WORD_COUNT ? 'word' : 'words';

  return {
    title: NOTIFICATION_TITLE,
    body: `${currentLesson.title} — ${remaining} ${wordLabel} left to master`,
    data: {
      target: NotificationTarget.CurrentLesson,
      lessonId: currentLesson.id,
    },
  };
}

async function performReminderSync({
  reminders,
  currentLesson,
  progress,
}: ReminderSyncParams): Promise<void> {
  if (!notificationsPackage || IS_E2E_ENABLED) {
    return;
  }

  const permission = await notificationsPackage.getPermissionsAsync();
  if (!permission.granted) {
    return;
  }

  await ensureAndroidChannel(notificationsPackage);
  await notificationsPackage.cancelAllScheduledNotificationsAsync();

  const content = buildNotificationPayload(currentLesson, progress);
  const { SchedulableTriggerInputTypes } = notificationsPackage;
  const now = new Date();

  for (const reminder of reminders) {
    if (!reminder.enabled) {
      continue;
    }

    if (reminder.date !== null) {
      const targetDate = parseReminderDateTimestamp(
        reminder.date,
        reminder.hour,
        reminder.minute,
      );
      if (targetDate && targetDate.getTime() > now.getTime()) {
        await notificationsPackage.scheduleNotificationAsync({
          content,
          trigger: {
            type: SchedulableTriggerInputTypes.DATE,
            date: targetDate,
            channelId: REMINDER_CHANNEL_ID,
          },
        });
      }
      continue;
    }

    if (reminder.weekdays.length === DAYS_IN_WEEK) {
      await notificationsPackage.scheduleNotificationAsync({
        content,
        trigger: {
          type: SchedulableTriggerInputTypes.DAILY,
          hour: reminder.hour,
          minute: reminder.minute,
          channelId: REMINDER_CHANNEL_ID,
        },
      });
      continue;
    }

    for (const weekday of reminder.weekdays) {
      await notificationsPackage.scheduleNotificationAsync({
        content,
        trigger: {
          type: SchedulableTriggerInputTypes.WEEKLY,
          weekday,
          hour: reminder.hour,
          minute: reminder.minute,
          channelId: REMINDER_CHANNEL_ID,
        },
      });
    }
  }
}

let syncChain: Promise<void> = Promise.resolve();
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

export function syncScheduledReminders(params: ReminderSyncParams): Promise<void> {
  if (debounceTimer !== null) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  syncChain = syncChain.then(() => performReminderSync(params));
  return syncChain;
}

export function scheduleDebouncedReminderSync(params: ReminderSyncParams): void {
  if (debounceTimer !== null) {
    clearTimeout(debounceTimer);
  }
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    syncChain = syncChain.then(() => performReminderSync(params));
  }, REMINDER_SYNC_DEBOUNCE_MS);
}

function parseNotificationResponse(
  response: import('expo-notifications').NotificationResponse | null,
): ParsedNotificationTap | null {
  if (!response) {
    return null;
  }
  const rawData = response.notification.request.content.data as
    | Record<string, unknown>
    | undefined;
  const targetValue = rawData?.target;
  if (
    targetValue !== NotificationTarget.CurrentLesson &&
    targetValue !== NotificationTarget.AllLessons
  ) {
    return null;
  }
  const lessonId = typeof rawData?.lessonId === 'string' ? rawData.lessonId : null;
  return {
    responseId: response.notification.request.identifier,
    target: targetValue,
    lessonId,
  };
}

export function consumeInitialNotificationTap(): ParsedNotificationTap | null {
  if (!notificationsPackage) {
    return null;
  }
  const parsed = parseNotificationResponse(notificationsPackage.getLastNotificationResponse());
  if (parsed) {
    notificationsPackage.clearLastNotificationResponse();
  }
  return parsed;
}

export function subscribeToNotificationTaps(
  onTap: (tap: ParsedNotificationTap) => void,
): () => void {
  if (!notificationsPackage) {
    return () => {};
  }
  const subscription = notificationsPackage.addNotificationResponseReceivedListener(
    (response) => {
      const parsed = parseNotificationResponse(response);
      if (parsed) {
        notificationsPackage.clearLastNotificationResponse();
        onTap(parsed);
      }
    },
  );
  return () => {
    subscription.remove();
  };
}
