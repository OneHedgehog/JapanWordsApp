import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppState } from '../context/AppStateContext';
import { IS_E2E_ENABLED } from '../e2e/e2eHarness';
import { FULL_PERCENT } from '../engine/learning';
import { RootStackParamList } from '../navigation/types';
import {
  NotificationPermissionState,
  WEEKDAY_SHORT_LABELS,
  formatDateIsoLocal,
  formatReminderSchedule,
  formatTime24h,
  resolveNextOccurrenceDateIso,
} from '../notifications/reminders';
import { parseReminderDateTimestamp } from '../storage/progress';
import {
  DAYS_IN_WEEK,
  DEFAULT_REMINDER_MINUTE,
  HOURS_IN_DAY,
  MINUTES_IN_HOUR,
  ORDERED_WEEKDAYS,
  PracticeReminder,
  Weekday,
} from '../types';

const EMPTY_COUNT = 0;
const SINGLE_STEP = 1;
const MINUTE_COARSE_STEP = 5;
const DEFAULT_NEW_REMINDER_HOUR = 12;
const TIME_INPUT_MAX_LENGTH = 2;
const CALENDAR_COLUMNS = 7;
const MONDAY_FIRST_JS_OFFSET = 6;
const FIRST_DAY_OF_MONTH = 1;
const EDITOR_BOTTOM_PADDING = 40;
const CALENDAR_SCROLL_DELAY_MS = 120;
const MONTH_NAMES: readonly string[] = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

interface EditorDraft {
  editingId: string | null;
  hour: number;
  minute: number;
  hourText: string;
  minuteText: string;
  weekdays: Weekday[];
  date: string | null;
  calendarYear: number;
  calendarMonth: number;
  showCalendar: boolean;
}

function wrapValue(value: number, maxExclusive: number): number {
  return ((value % maxExclusive) + maxExclusive) % maxExclusive;
}

function sortRemindersByTime(reminders: PracticeReminder[]): PracticeReminder[] {
  return [...reminders].sort(
    (a, b) => a.hour * MINUTES_IN_HOUR + a.minute - (b.hour * MINUTES_IN_HOUR + b.minute),
  );
}

function buildCalendarCells(year: number, month: number): (string | null)[] {
  const firstOfMonth = new Date(year, month, FIRST_DAY_OF_MONTH);
  const leadingBlanks = (firstOfMonth.getDay() + MONDAY_FIRST_JS_OFFSET) % CALENDAR_COLUMNS;
  const daysInMonth = new Date(year, month + SINGLE_STEP, EMPTY_COUNT).getDate();

  const cells: (string | null)[] = [];
  for (let i = EMPTY_COUNT; i < leadingBlanks; i += SINGLE_STEP) {
    cells.push(null);
  }
  for (let day = FIRST_DAY_OF_MONTH; day <= daysInMonth; day += SINGLE_STEP) {
    cells.push(formatDateIsoLocal(new Date(year, month, day)));
  }
  while (cells.length % CALENDAR_COLUMNS !== EMPTY_COUNT) {
    cells.push(null);
  }
  return cells;
}

function createDraftFromReminder(reminder: PracticeReminder | null): EditorDraft {
  const now = new Date();
  const hour = reminder ? reminder.hour : DEFAULT_NEW_REMINDER_HOUR;
  const minute = reminder ? reminder.minute : DEFAULT_REMINDER_MINUTE;
  const date = reminder ? reminder.date : null;
  const weekdays = reminder ? [...reminder.weekdays] : [...ORDERED_WEEKDAYS];

  const initialCalDate =
    date !== null ? (parseReminderDateTimestamp(date, hour, minute) ?? now) : now;

  return {
    editingId: reminder ? reminder.id : null,
    hour,
    minute,
    hourText: String(hour).padStart(TIME_INPUT_MAX_LENGTH, '0'),
    minuteText: String(minute).padStart(TIME_INPUT_MAX_LENGTH, '0'),
    weekdays,
    date,
    calendarYear: initialCalDate.getFullYear(),
    calendarMonth: initialCalDate.getMonth(),
    showCalendar: date !== null,
  };
}

export function SettingsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList, 'Settings'>>();
  const {
    settings,
    permissionState,
    onToggleFurigana,
    onRemindersChange,
    onRequestPermission,
  } = useAppState();
  const { showFurigana, reminders } = settings;
  const [draft, setDraft] = useState<EditorDraft | null>(null);
  const editorScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  const isEditing = draft !== null;

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: !isEditing,
      gestureEnabled: !isEditing,
      headerBackVisible: false,
      headerStyle: { backgroundColor: '#ffffff' },
      headerLeft: () => (
        <Pressable
          testID="settings-back-button"
          hitSlop={8}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
        >
          <Text style={styles.backText}>← Back</Text>
        </Pressable>
      ),
      headerTitle: () => (
        <Text testID="settings-title" style={styles.titleText}>
          Settings
        </Text>
      ),
    });
  }, [navigation, isEditing]);

  useEffect(() => {
    if (!isEditing) {
      return;
    }
    const backSub = BackHandler.addEventListener('hardwareBackPress', () => {
      Keyboard.dismiss();
      setDraft(null);
      return true;
    });
    return () => {
      backSub.remove();
    };
  }, [isEditing]);

  const sortedReminders = useMemo(() => sortRemindersByTime(reminders), [reminders]);

  const handleCloseEditor = () => {
    Keyboard.dismiss();
    setDraft(null);
  };

  const handleToggleReminder = (target: PracticeReminder, enabled: boolean) => {
    const now = new Date();
    const next = reminders.map((item) => {
      if (item.id !== target.id) {
        return item;
      }
      if (enabled && item.date !== null) {
        const parsed = parseReminderDateTimestamp(item.date, item.hour, item.minute);
        if (!parsed || parsed.getTime() <= now.getTime()) {
          return {
            ...item,
            enabled: true,
            date: resolveNextOccurrenceDateIso(item.hour, item.minute, now),
          };
        }
      }
      return { ...item, enabled };
    });
    onRemindersChange(next);
  };

  const handleDeleteReminder = (reminderId: string) => {
    Keyboard.dismiss();
    onRemindersChange(reminders.filter((item) => item.id !== reminderId));
    if (draft?.editingId === reminderId) {
      setDraft(null);
    }
  };

  const openAddEditor = () => {
    setDraft(createDraftFromReminder(null));
  };

  const openEditEditor = (reminder: PracticeReminder) => {
    setDraft(createDraftFromReminder(reminder));
  };

  const updateDraftHour = (nextHour: number) => {
    if (!draft) {
      return;
    }
    Keyboard.dismiss();
    const wrapped = wrapValue(nextHour, HOURS_IN_DAY);
    setDraft({
      ...draft,
      hour: wrapped,
      hourText: String(wrapped).padStart(TIME_INPUT_MAX_LENGTH, '0'),
    });
  };

  const updateDraftMinute = (nextMinute: number) => {
    if (!draft) {
      return;
    }
    Keyboard.dismiss();
    const wrapped = wrapValue(nextMinute, MINUTES_IN_HOUR);
    setDraft({
      ...draft,
      minute: wrapped,
      minuteText: String(wrapped).padStart(TIME_INPUT_MAX_LENGTH, '0'),
    });
  };

  const handleHourTextChange = (rawText: string) => {
    if (!draft) {
      return;
    }
    const digits = rawText.replace(/[^0-9]/g, '');
    if (digits.length === EMPTY_COUNT) {
      setDraft({ ...draft, hourText: '' });
      return;
    }
    const parsed = Math.min(Number(digits), HOURS_IN_DAY - SINGLE_STEP);
    setDraft({ ...draft, hour: parsed, hourText: digits });
  };

  const handleMinuteTextChange = (rawText: string) => {
    if (!draft) {
      return;
    }
    const digits = rawText.replace(/[^0-9]/g, '');
    if (digits.length === EMPTY_COUNT) {
      setDraft({ ...draft, minuteText: '' });
      return;
    }
    const parsed = Math.min(Number(digits), MINUTES_IN_HOUR - SINGLE_STEP);
    setDraft({ ...draft, minute: parsed, minuteText: digits });
  };

  const handleBlurTimeFields = () => {
    if (!draft) {
      return;
    }
    setDraft({
      ...draft,
      hourText: String(draft.hour).padStart(TIME_INPUT_MAX_LENGTH, '0'),
      minuteText: String(draft.minute).padStart(TIME_INPUT_MAX_LENGTH, '0'),
    });
  };

  const handleToggleWeekday = (day: Weekday) => {
    if (!draft) {
      return;
    }
    Keyboard.dismiss();
    if (draft.date !== null) {
      setDraft({
        ...draft,
        weekdays: [day],
        date: null,
        showCalendar: false,
      });
      return;
    }

    const exists = draft.weekdays.includes(day);
    const nextWeekdays = exists
      ? draft.weekdays.filter((item) => item !== day)
      : ORDERED_WEEKDAYS.filter((item) => item === day || draft.weekdays.includes(item));

    if (nextWeekdays.length === EMPTY_COUNT) {
      const fallbackDate = resolveNextOccurrenceDateIso(draft.hour, draft.minute);
      const parsed = parseReminderDateTimestamp(fallbackDate, draft.hour, draft.minute) ?? new Date();
      setDraft({
        ...draft,
        weekdays: [],
        date: fallbackDate,
        calendarYear: parsed.getFullYear(),
        calendarMonth: parsed.getMonth(),
      });
      return;
    }

    setDraft({
      ...draft,
      weekdays: nextWeekdays,
      date: null,
    });
  };

  const handleSelectEveryDay = () => {
    if (!draft) {
      return;
    }
    Keyboard.dismiss();
    setDraft({
      ...draft,
      weekdays: [...ORDERED_WEEKDAYS],
      date: null,
      showCalendar: false,
    });
  };

  const handlePickSpecificDate = (isoDate: string) => {
    if (!draft) {
      return;
    }
    Keyboard.dismiss();
    const parsed = parseReminderDateTimestamp(isoDate, draft.hour, draft.minute);
    setDraft({
      ...draft,
      weekdays: [],
      date: isoDate,
      calendarYear: parsed ? parsed.getFullYear() : draft.calendarYear,
      calendarMonth: parsed ? parsed.getMonth() : draft.calendarMonth,
    });
  };

  const handleToggleCalendar = () => {
    if (!draft) {
      return;
    }
    const nextShowCalendar = !draft.showCalendar;
    Keyboard.dismiss();
    setDraft({ ...draft, showCalendar: nextShowCalendar });
    if (nextShowCalendar) {
      setTimeout(() => {
        editorScrollRef.current?.scrollToEnd({ animated: true });
      }, CALENDAR_SCROLL_DELAY_MS);
    }
  };

  const handleStepCalendarMonth = (delta: number) => {
    if (!draft) {
      return;
    }
    Keyboard.dismiss();
    const shifted = new Date(draft.calendarYear, draft.calendarMonth + delta, FIRST_DAY_OF_MONTH);
    setDraft({
      ...draft,
      calendarYear: shifted.getFullYear(),
      calendarMonth: shifted.getMonth(),
    });
  };

  const isDraftOneTimeInPast = useMemo(() => {
    if (!draft || draft.date === null) {
      return false;
    }
    const target = parseReminderDateTimestamp(draft.date, draft.hour, draft.minute);
    return !target || target.getTime() <= Date.now();
  }, [draft]);

  const handleSaveDraft = () => {
    if (!draft || isDraftOneTimeInPast) {
      return;
    }

    Keyboard.dismiss();

    const updatedItem: PracticeReminder = {
      id: draft.editingId ?? `reminder-${Date.now()}`,
      hour: draft.hour,
      minute: draft.minute,
      enabled: true,
      weekdays: draft.date !== null ? [] : [...draft.weekdays],
      date: draft.date,
    };

    const nextList =
      draft.editingId !== null
        ? reminders.map((item) => (item.id === draft.editingId ? updatedItem : item))
        : [...reminders, updatedItem];

    onRemindersChange(sortRemindersByTime(nextList));
    setDraft(null);
  };

  const renderPermissionBanner = () => {
    if (permissionState === NotificationPermissionState.Granted) {
      return null;
    }

    if (permissionState === NotificationPermissionState.Unavailable) {
      return (
        <View style={styles.infoBanner}>
          <Text style={styles.infoBannerText}>
            OS notifications require a native dev/release build and are unavailable in web or Expo Go.
          </Text>
        </View>
      );
    }

    return (
      <View style={styles.permissionBanner}>
        <View style={styles.permissionTextBlock}>
          <Text style={styles.permissionTitle}>Notifications are off</Text>
          <Text style={styles.permissionSubtitle}>
            Allow notifications so your scheduled practice reminders can alert you.
          </Text>
        </View>
        <Pressable
          style={({ pressed }) => [styles.permissionButton, pressed && styles.pressed]}
          onPress={onRequestPermission}
          accessibilityRole="button"
        >
          <Text style={styles.permissionButtonText}>Enable</Text>
        </Pressable>
      </View>
    );
  };

  if (draft) {
    const now = new Date();
    const todayIso = formatDateIsoLocal(now);
    const tomorrowDate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + SINGLE_STEP,
    );
    const tomorrowIso = formatDateIsoLocal(tomorrowDate);
    const calendarCells = buildCalendarCells(draft.calendarYear, draft.calendarMonth);
    const previewSchedule = formatReminderSchedule({
      id: 'preview',
      hour: draft.hour,
      minute: draft.minute,
      enabled: true,
      weekdays: draft.weekdays,
      date: draft.date,
    });

    return (
      <SafeAreaView
        edges={IS_E2E_ENABLED ? ['top', 'left', 'right'] : undefined}
        style={styles.container}
      >
        <View style={styles.editorHeader}>
          <Pressable
            testID="editor-cancel-button"
            style={({ pressed }) => [styles.editorHeaderBtn, pressed && styles.pressed]}
            onPress={handleCloseEditor}
            accessibilityRole="button"
          >
            <Text style={styles.editorCancelText}>Cancel</Text>
          </Pressable>
          <Text testID="editor-title" style={styles.editorTitle}>
            {draft.editingId !== null ? 'Edit Reminder' : 'New Reminder'}
          </Text>
          <Pressable
            testID="editor-save-button"
            style={({ pressed }) => [
              styles.editorHeaderBtn,
              isDraftOneTimeInPast && styles.disabledButton,
              pressed && !isDraftOneTimeInPast && styles.pressed,
            ]}
            disabled={isDraftOneTimeInPast}
            onPress={handleSaveDraft}
            accessibilityRole="button"
          >
            <Text
              style={[
                styles.editorSaveText,
                isDraftOneTimeInPast && styles.editorSaveTextDisabled,
              ]}
            >
              Save
            </Text>
          </Pressable>
        </View>

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={
            Platform.OS === 'ios' || Platform.OS === 'android' ? 'padding' : undefined
          }
        >
          <ScrollView
            testID="editor-scroll-view"
            ref={editorScrollRef}
            style={styles.flex}
            contentContainerStyle={styles.editorContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={!IS_E2E_ENABLED}
          >
            <Text style={styles.sectionLabel}>TIME (24H)</Text>
            <View style={styles.timePickerCard}>
              <View style={styles.timeColumn}>
                <Pressable
                  testID="editor-hour-inc"
                  style={({ pressed }) => [styles.stepButton, pressed && styles.pressed]}
                  onPress={() => updateDraftHour(draft.hour + SINGLE_STEP)}
                  accessibilityLabel="Increment hour"
                >
                  <Text style={styles.stepButtonText}>+1</Text>
                </Pressable>
                <TextInput
                  testID="editor-hour-input"
                  style={styles.timeInput}
                  value={draft.hourText}
                  onChangeText={handleHourTextChange}
                  onBlur={handleBlurTimeFields}
                  onSubmitEditing={() => Keyboard.dismiss()}
                  keyboardType="number-pad"
                  returnKeyType="done"
                  maxLength={TIME_INPUT_MAX_LENGTH}
                  selectTextOnFocus
                  accessibilityLabel="Hour (00-23)"
                />
                <Pressable
                  testID="editor-hour-dec"
                  style={({ pressed }) => [styles.stepButton, pressed && styles.pressed]}
                  onPress={() => updateDraftHour(draft.hour - SINGLE_STEP)}
                  accessibilityLabel="Decrement hour"
                >
                  <Text style={styles.stepButtonText}>-1</Text>
                </Pressable>
              </View>

              <Text style={styles.timeColon}>:</Text>

              <View style={styles.timeColumn}>
                <View style={styles.minuteStepperRow}>
                  <Pressable
                    testID="editor-minute-inc-1"
                    style={({ pressed }) => [styles.stepButtonSmall, pressed && styles.pressed]}
                    onPress={() => updateDraftMinute(draft.minute + SINGLE_STEP)}
                    accessibilityLabel="Increment minute by 1"
                  >
                    <Text style={styles.stepButtonText}>+1</Text>
                  </Pressable>
                  <Pressable
                    testID="editor-minute-inc-5"
                    style={({ pressed }) => [styles.stepButtonSmall, pressed && styles.pressed]}
                    onPress={() => updateDraftMinute(draft.minute + MINUTE_COARSE_STEP)}
                    accessibilityLabel="Increment minute by 5"
                  >
                    <Text style={styles.stepButtonText}>+5</Text>
                  </Pressable>
                </View>
                <TextInput
                  testID="editor-minute-input"
                  style={styles.timeInput}
                  value={draft.minuteText}
                  onChangeText={handleMinuteTextChange}
                  onBlur={handleBlurTimeFields}
                  onSubmitEditing={() => Keyboard.dismiss()}
                  keyboardType="number-pad"
                  returnKeyType="done"
                  maxLength={TIME_INPUT_MAX_LENGTH}
                  selectTextOnFocus
                  accessibilityLabel="Minute (00-59)"
                />
                <View style={styles.minuteStepperRow}>
                  <Pressable
                    testID="editor-minute-dec-1"
                    style={({ pressed }) => [styles.stepButtonSmall, pressed && styles.pressed]}
                    onPress={() => updateDraftMinute(draft.minute - SINGLE_STEP)}
                    accessibilityLabel="Decrement minute by 1"
                  >
                    <Text style={styles.stepButtonText}>-1</Text>
                  </Pressable>
                  <Pressable
                    testID="editor-minute-dec-5"
                    style={({ pressed }) => [styles.stepButtonSmall, pressed && styles.pressed]}
                    onPress={() => updateDraftMinute(draft.minute - MINUTE_COARSE_STEP)}
                    accessibilityLabel="Decrement minute by 5"
                  >
                    <Text style={styles.stepButtonText}>-5</Text>
                  </Pressable>
                </View>
              </View>
            </View>

            <View style={styles.scheduleHeaderRow}>
              <Text style={styles.sectionLabel}>REPEAT DAYS</Text>
              <Text testID="editor-schedule-preview" style={styles.schedulePreviewText}>
                {previewSchedule}
              </Text>
            </View>

            <View style={styles.weekdayRow}>
              {ORDERED_WEEKDAYS.map((day) => {
                const selected = draft.date === null && draft.weekdays.includes(day);
                return (
                  <Pressable
                    key={day}
                    testID={`editor-weekday-${WEEKDAY_SHORT_LABELS[day].toLowerCase()}`}
                    style={({ pressed }) => [
                      styles.weekdayPill,
                      selected && styles.weekdayPillSelected,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => handleToggleWeekday(day)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <Text
                      style={[
                        styles.weekdayPillText,
                        selected && styles.weekdayPillTextSelected,
                      ]}
                    >
                      {WEEKDAY_SHORT_LABELS[day]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {(draft.date !== null || draft.weekdays.length < DAYS_IN_WEEK) && (
              <Pressable
                testID="editor-select-every-day"
                style={({ pressed }) => [styles.everyDayChip, pressed && styles.pressed]}
                onPress={handleSelectEveryDay}
              >
                <Text style={styles.everyDayChipText}>Select Every day</Text>
              </Pressable>
            )}

            <Text style={styles.sectionLabel}>SPECIFIC DATE (ONE-TIME)</Text>
            <View style={styles.dateQuickRow}>
              <Pressable
                testID="editor-date-today"
                style={({ pressed }) => [
                  styles.dateQuickChip,
                  draft.date === todayIso && styles.dateQuickChipSelected,
                  pressed && styles.pressed,
                ]}
                onPress={() => handlePickSpecificDate(todayIso)}
              >
                <Text
                  style={[
                    styles.dateQuickChipText,
                    draft.date === todayIso && styles.dateQuickChipTextSelected,
                  ]}
                >
                  Today ({todayIso})
                </Text>
              </Pressable>

              <Pressable
                testID="editor-date-tomorrow"
                style={({ pressed }) => [
                  styles.dateQuickChip,
                  draft.date === tomorrowIso && styles.dateQuickChipSelected,
                  pressed && styles.pressed,
                ]}
                onPress={() => handlePickSpecificDate(tomorrowIso)}
              >
                <Text
                  style={[
                    styles.dateQuickChipText,
                    draft.date === tomorrowIso && styles.dateQuickChipTextSelected,
                  ]}
                >
                  Tomorrow ({tomorrowIso})
                </Text>
              </Pressable>
            </View>

            <Pressable
              testID="editor-calendar-toggle"
              style={({ pressed }) => [styles.calendarToggleButton, pressed && styles.pressed]}
              onPress={handleToggleCalendar}
            >
              <Text style={styles.calendarToggleText}>
                {draft.showCalendar ? 'Hide calendar ▲' : 'Pick another calendar date ▼'}
              </Text>
            </Pressable>

            {draft.showCalendar && (
              <View
                testID="editor-calendar-card"
                collapsable={false}
                style={styles.calendarCard}
              >
                <View style={styles.calendarHeader}>
                  <Pressable
                    testID="editor-calendar-prev-month"
                    style={({ pressed }) => [styles.calendarNavBtn, pressed && styles.pressed]}
                    onPress={() => handleStepCalendarMonth(-SINGLE_STEP)}
                  >
                    <Text style={styles.calendarNavText}>‹</Text>
                  </Pressable>
                  <Text testID="editor-calendar-month-title" style={styles.calendarMonthTitle}>
                    {MONTH_NAMES[draft.calendarMonth]} {draft.calendarYear}
                  </Text>
                  <Pressable
                    testID="editor-calendar-next-month"
                    style={({ pressed }) => [styles.calendarNavBtn, pressed && styles.pressed]}
                    onPress={() => handleStepCalendarMonth(SINGLE_STEP)}
                  >
                    <Text style={styles.calendarNavText}>›</Text>
                  </Pressable>
                </View>

                <View style={styles.calendarWeekHeader}>
                  {ORDERED_WEEKDAYS.map((day) => (
                    <Text key={day} style={styles.calendarWeekHeaderCell}>
                      {WEEKDAY_SHORT_LABELS[day].slice(EMPTY_COUNT, TIME_INPUT_MAX_LENGTH)}
                    </Text>
                  ))}
                </View>

                <View
                  testID="editor-calendar-grid"
                  collapsable={false}
                  style={styles.calendarGrid}
                >
                  {calendarCells.map((cellIso, idx) => {
                    if (!cellIso) {
                      return <View key={`blank-${idx}`} style={styles.calendarDayCell} />;
                    }
                    const isPastDate = cellIso < todayIso;
                    const isSelected = draft.date === cellIso;
                    const dayNumber = Number(cellIso.split('-')[TIME_INPUT_MAX_LENGTH]);

                    return (
                      <Pressable
                        key={cellIso}
                        style={({ pressed }) => [
                          styles.calendarDayCell,
                          isSelected && styles.calendarDayCellSelected,
                          isPastDate && styles.disabledButton,
                          pressed && !isPastDate && styles.pressed,
                        ]}
                        disabled={isPastDate}
                        onPress={() => handlePickSpecificDate(cellIso)}
                      >
                        <Text
                          style={[
                            styles.calendarDayText,
                            isSelected && styles.calendarDayTextSelected,
                            isPastDate && styles.calendarDayTextPast,
                          ]}
                        >
                          {dayNumber}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            {isDraftOneTimeInPast && (
              <Text style={styles.validationWarning}>
                {formatTime24h(draft.hour, draft.minute)} on {draft.date} has already passed. Pick a later time or future date.
              </Text>
            )}

            {draft.editingId !== null && (
              <Pressable
                testID="editor-delete-button"
                style={({ pressed }) => [styles.editorDeleteButton, pressed && styles.pressed]}
                onPress={() => handleDeleteReminder(draft.editingId!)}
              >
                <Text style={styles.editorDeleteButtonText}>Delete Reminder</Text>
              </Pressable>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={IS_E2E_ENABLED ? ['left', 'right'] : ['left', 'right', 'bottom']}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={!IS_E2E_ENABLED}
      >
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionLabel}>DISPLAY</Text>
          <View style={styles.card}>
            <View style={styles.settingRow}>
              <Pressable
                testID="settings-furigana-toggle"
                style={({ pressed }) => [styles.settingLabelButton, pressed && styles.pressed]}
                onPress={() => onToggleFurigana(!showFurigana)}
                accessibilityRole="switch"
                accessibilityState={{ checked: showFurigana }}
              >
                <Text style={styles.settingLabel}>Show Furigana</Text>
              </Pressable>
              <Switch
                testID="settings-furigana-switch"
                value={showFurigana}
                onValueChange={onToggleFurigana}
              />
            </View>
          </View>
        </View>

        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionLabel}>PRACTICE REMINDERS</Text>
            <Pressable
              testID="settings-add-reminder-button"
              style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
              onPress={openAddEditor}
              accessibilityRole="button"
            >
              <Text style={styles.addButtonText}>+ Add</Text>
            </Pressable>
          </View>

          {renderPermissionBanner()}

          <View style={styles.card}>
            {sortedReminders.length === EMPTY_COUNT ? (
              <View style={styles.emptyRemindersBox}>
                <Text style={styles.emptyRemindersText}>
                  No reminders set. Tap + Add to schedule a practice notification.
                </Text>
              </View>
            ) : (
              sortedReminders.map((reminder, index) => {
                const formattedTime = formatTime24h(reminder.hour, reminder.minute);
                return (
                  <View
                    key={reminder.id}
                    testID={`reminder-row-${formattedTime}`}
                    collapsable={false}
                    style={[
                      styles.reminderRow,
                      index > EMPTY_COUNT && styles.reminderRowDivider,
                    ]}
                  >
                    <Pressable
                      testID={`reminder-main-${formattedTime}`}
                      accessible={false}
                      style={({ pressed }) => [styles.reminderMain, pressed && styles.pressed]}
                      onPress={() => openEditEditor(reminder)}
                    >
                      <Text
                        style={[
                          styles.reminderTimeText,
                          !reminder.enabled && styles.reminderTextMuted,
                        ]}
                      >
                        {formattedTime}
                      </Text>
                      <Text
                        style={[
                          styles.reminderScheduleText,
                          !reminder.enabled && styles.reminderTextMuted,
                        ]}
                      >
                        {formatReminderSchedule(reminder)}
                      </Text>
                    </Pressable>

                    <View style={styles.reminderActions}>
                      <Pressable
                        testID={`reminder-edit-${formattedTime}`}
                        style={({ pressed }) => [styles.rowActionButton, pressed && styles.pressed]}
                        onPress={() => openEditEditor(reminder)}
                      >
                        <Text style={styles.editActionText}>Edit</Text>
                      </Pressable>
                      <Pressable
                        testID={`reminder-delete-${formattedTime}`}
                        style={({ pressed }) => [styles.rowActionButton, pressed && styles.pressed]}
                        onPress={() => handleDeleteReminder(reminder.id)}
                        accessibilityLabel={`Delete ${formattedTime} reminder`}
                      >
                        <Text style={styles.deleteActionText}>Delete</Text>
                      </Pressable>
                      <Switch
                        testID={`reminder-switch-${formattedTime}`}
                        value={reminder.enabled}
                        onValueChange={(val) => handleToggleReminder(reminder, val)}
                      />
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f7',
  },
  flex: {
    flex: 1,
  },
  backButton: {
    paddingVertical: 6,
    paddingRight: 8,
  },
  backText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2563eb',
  },
  titleText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  content: {
    padding: 16,
    gap: 24,
  },
  sectionBlock: {
    gap: 8,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.7,
    color: '#6b7280',
  },
  addButton: {
    backgroundColor: '#2563eb',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    overflow: 'hidden',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  settingLabelButton: {
    flex: 1,
    paddingVertical: 4,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#111827',
  },
  permissionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 12,
    padding: 12,
    gap: 12,
  },
  permissionTextBlock: {
    flex: 1,
    gap: 2,
  },
  permissionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#92400e',
  },
  permissionSubtitle: {
    fontSize: 12,
    color: '#b45309',
  },
  permissionButton: {
    backgroundColor: '#d97706',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  permissionButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
  },
  infoBanner: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 12,
    padding: 12,
  },
  infoBannerText: {
    fontSize: 12,
    color: '#1e40af',
  },
  emptyRemindersBox: {
    padding: 20,
    alignItems: 'center',
  },
  emptyRemindersText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
  },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  reminderRowDivider: {
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  reminderMain: {
    flex: 1,
    gap: 2,
  },
  reminderTimeText: {
    fontSize: 26,
    fontWeight: '700',
    color: '#111827',
    fontVariant: ['tabular-nums'],
  },
  reminderScheduleText: {
    fontSize: 13,
    color: '#4b5563',
  },
  reminderTextMuted: {
    color: '#9ca3af',
  },
  reminderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rowActionButton: {
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  editActionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2563eb',
  },
  deleteActionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#dc2626',
  },
  editorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  editorHeaderBtn: {
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  editorCancelText: {
    fontSize: 16,
    color: '#4b5563',
    fontWeight: '500',
  },
  editorTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  editorSaveText: {
    fontSize: 16,
    color: '#2563eb',
    fontWeight: '700',
  },
  editorSaveTextDisabled: {
    color: '#9ca3af',
  },
  editorContent: {
    padding: 16,
    paddingBottom: EDITOR_BOTTOM_PADDING,
    gap: 14,
  },
  timePickerCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  timeColumn: {
    alignItems: 'center',
    gap: 8,
  },
  minuteStepperRow: {
    flexDirection: 'row',
    gap: 6,
  },
  stepButton: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  stepButtonSmall: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  stepButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  timeInput: {
    fontSize: 36,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
    minWidth: 78,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    fontVariant: ['tabular-nums'],
  },
  timeColon: {
    fontSize: 34,
    fontWeight: '700',
    color: '#111827',
  },
  scheduleHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  schedulePreviewText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2563eb',
  },
  weekdayRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  weekdayPill: {
    flex: 1,
    backgroundColor: '#ffffff',
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#d1d5db',
    alignItems: 'center',
  },
  weekdayPillSelected: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  weekdayPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
  weekdayPillTextSelected: {
    color: '#ffffff',
  },
  everyDayChip: {
    alignSelf: 'flex-start',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  everyDayChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1d4ed8',
  },
  dateQuickRow: {
    flexDirection: 'row',
    gap: 8,
  },
  dateQuickChip: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  dateQuickChipSelected: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  dateQuickChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
  dateQuickChipTextSelected: {
    color: '#ffffff',
  },
  calendarToggleButton: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    paddingVertical: 10,
    alignItems: 'center',
  },
  calendarToggleText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2563eb',
  },
  calendarCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  calendarNavBtn: {
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  calendarNavText: {
    fontSize: 22,
    fontWeight: '600',
    color: '#2563eb',
  },
  calendarMonthTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },
  calendarWeekHeader: {
    flexDirection: 'row',
  },
  calendarWeekHeaderCell: {
    width: `${FULL_PERCENT / CALENDAR_COLUMNS}%`,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: '#6b7280',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarDayCell: {
    width: `${FULL_PERCENT / CALENDAR_COLUMNS}%`,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  calendarDayCellSelected: {
    backgroundColor: '#2563eb',
  },
  calendarDayText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#111827',
  },
  calendarDayTextSelected: {
    color: '#ffffff',
    fontWeight: '700',
  },
  calendarDayTextPast: {
    color: '#d1d5db',
  },
  validationWarning: {
    fontSize: 12,
    color: '#dc2626',
    fontWeight: '600',
    textAlign: 'center',
  },
  editorDeleteButton: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  editorDeleteButtonText: {
    color: '#dc2626',
    fontSize: 15,
    fontWeight: '600',
  },
  disabledButton: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.75,
  },
});
