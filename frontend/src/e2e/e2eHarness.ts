import { createDefaultSettings } from '../storage/progress';
import { AppSettings, Lesson, Stage, WordProgress } from '../types';

export const IS_E2E_ENABLED = process.env.EXPO_PUBLIC_E2E === '1';

const E2E_HOST = 'e2e';
const INITIAL_STREAK = 0;
const SINGLE_STREAK = 1;
const INITIAL_MISS_STREAK = 0;

const LESSON_01_ID = 'lesson-01';
const LESSON_13_ID = 'lesson-13';

const WORD_L01_WATASHI = 'l01-01';
const WORD_L01_SENSEI = 'l01-05';
const WORD_L01_AMERIKAJIN = 'l01-30';
const WORD_L13_ASOBIMASU = 'l13-01';
const WORD_L13_PURU = 'l13-13';

export enum E2EPreset {
  Fresh = 'fresh',
  OutOfOrderStarted = 'out-of-order-started',
  StagePromotionRuToJp = 'stage-promotion-ru-to-jp',
  StageDowngrade = 'stage-downgrade',
  UnmasteredDistractor = 'unmastered-distractor',
  Stage2Kana = 'stage2-kana',
  Stage3Speech = 'stage3-speech',
  Lesson1FinalStep = 'lesson1-final-step',
  AllLessonsFinalStep = 'all-lessons-final-step',
}

export const E2E_PRESET_LIST: readonly E2EPreset[] = [
  E2EPreset.Fresh,
  E2EPreset.OutOfOrderStarted,
  E2EPreset.StagePromotionRuToJp,
  E2EPreset.StageDowngrade,
  E2EPreset.UnmasteredDistractor,
  E2EPreset.Stage2Kana,
  E2EPreset.Stage3Speech,
  E2EPreset.Lesson1FinalStep,
  E2EPreset.AllLessonsFinalStep,
];

export enum E2EChoiceDirection {
  JpToRu = 'jp-to-ru',
  RuToJp = 'ru-to-jp',
}

export interface E2ESeedPayload {
  preset: E2EPreset;
  progress: Record<string, WordProgress>;
  settings: AppSettings;
  forcedChoiceDirection: E2EChoiceDirection | null;
}

function masteredEntry(): WordProgress {
  return {
    stage: Stage.Mastered,
    streak: INITIAL_STREAK,
    missStreak: INITIAL_MISS_STREAK,
    introduced: true,
  };
}

function masterAllExcept(
  lesson: Lesson | undefined,
  excludedIds: readonly string[],
  targetMap: Record<string, WordProgress>,
): void {
  if (!lesson) {
    return;
  }
  const excluded = new Set(excludedIds);
  for (const word of lesson.words) {
    if (!excluded.has(word.id)) {
      targetMap[word.id] = masteredEntry();
    }
  }
}

export function buildE2ESeed(
  preset: E2EPreset,
  lessons: readonly Lesson[],
  directionOverride: E2EChoiceDirection | null = null,
): E2ESeedPayload {
  const baseSettings: AppSettings = {
    ...createDefaultSettings(),
    notificationPermissionPrompted: true,
  };
  const progress: Record<string, WordProgress> = {};

  const lesson01 = lessons.find((lesson) => lesson.id === LESSON_01_ID);
  const lesson13 = lessons.find((lesson) => lesson.id === LESSON_13_ID);

  switch (preset) {
    case E2EPreset.Fresh:
      return {
        preset: E2EPreset.Fresh,
        progress,
        settings: baseSettings,
        forcedChoiceDirection: directionOverride,
      };

    case E2EPreset.OutOfOrderStarted:
      progress[WORD_L13_ASOBIMASU] = {
        stage: Stage.MultipleChoice,
        streak: SINGLE_STREAK,
        missStreak: INITIAL_MISS_STREAK,
        introduced: true,
      };
      return {
        preset: E2EPreset.OutOfOrderStarted,
        progress,
        settings: baseSettings,
        forcedChoiceDirection: directionOverride,
      };

    case E2EPreset.StagePromotionRuToJp:
      masterAllExcept(lesson01, [WORD_L01_WATASHI], progress);
      return {
        preset: E2EPreset.StagePromotionRuToJp,
        progress,
        settings: { ...baseSettings, currentLessonId: LESSON_01_ID },
        forcedChoiceDirection: directionOverride ?? E2EChoiceDirection.RuToJp,
      };

    case E2EPreset.StageDowngrade:
      masterAllExcept(lesson01, [WORD_L01_SENSEI], progress);
      progress[WORD_L01_SENSEI] = {
        stage: Stage.JapanesePronunciation,
        streak: SINGLE_STREAK,
        missStreak: INITIAL_MISS_STREAK,
        introduced: true,
      };
      return {
        preset: E2EPreset.StageDowngrade,
        progress,
        settings: { ...baseSettings, currentLessonId: LESSON_01_ID },
        forcedChoiceDirection: directionOverride,
      };

    case E2EPreset.UnmasteredDistractor:
      progress[WORD_L01_SENSEI] = {
        stage: Stage.MultipleChoice,
        streak: SINGLE_STREAK,
        missStreak: INITIAL_MISS_STREAK,
        introduced: true,
      };
      return {
        preset: E2EPreset.UnmasteredDistractor,
        progress,
        settings: { ...baseSettings, currentLessonId: LESSON_01_ID },
        forcedChoiceDirection: directionOverride,
      };

    case E2EPreset.Stage2Kana:
      masterAllExcept(lesson13, [WORD_L13_PURU], progress);
      progress[WORD_L13_PURU] = {
        stage: Stage.RomajiTyping,
        streak: INITIAL_STREAK,
        missStreak: INITIAL_MISS_STREAK,
        introduced: true,
      };
      masterAllExcept(lesson01, [WORD_L01_AMERIKAJIN], progress);
      progress[WORD_L01_AMERIKAJIN] = {
        stage: Stage.RomajiTyping,
        streak: INITIAL_STREAK,
        missStreak: INITIAL_MISS_STREAK,
        introduced: true,
      };
      return {
        preset: E2EPreset.Stage2Kana,
        progress,
        settings: { ...baseSettings, currentLessonId: LESSON_13_ID },
        forcedChoiceDirection: directionOverride,
      };

    case E2EPreset.Stage3Speech:
      masterAllExcept(lesson01, [WORD_L01_SENSEI], progress);
      progress[WORD_L01_SENSEI] = {
        stage: Stage.JapanesePronunciation,
        streak: INITIAL_STREAK,
        missStreak: INITIAL_MISS_STREAK,
        introduced: true,
      };
      return {
        preset: E2EPreset.Stage3Speech,
        progress,
        settings: { ...baseSettings, currentLessonId: LESSON_01_ID },
        forcedChoiceDirection: directionOverride,
      };

    case E2EPreset.Lesson1FinalStep:
      masterAllExcept(lesson01, [WORD_L01_SENSEI], progress);
      progress[WORD_L01_SENSEI] = {
        stage: Stage.JapanesePronunciation,
        streak: SINGLE_STREAK,
        missStreak: INITIAL_MISS_STREAK,
        introduced: true,
      };
      return {
        preset: E2EPreset.Lesson1FinalStep,
        progress,
        settings: { ...baseSettings, currentLessonId: LESSON_01_ID },
        forcedChoiceDirection: directionOverride,
      };

    case E2EPreset.AllLessonsFinalStep:
      for (const lesson of lessons) {
        if (lesson.id === LESSON_01_ID) {
          masterAllExcept(lesson, [WORD_L01_SENSEI], progress);
        } else {
          masterAllExcept(lesson, [], progress);
        }
      }
      progress[WORD_L01_SENSEI] = {
        stage: Stage.JapanesePronunciation,
        streak: SINGLE_STREAK,
        missStreak: INITIAL_MISS_STREAK,
        introduced: true,
      };
      return {
        preset: E2EPreset.AllLessonsFinalStep,
        progress,
        settings: { ...baseSettings, currentLessonId: LESSON_01_ID },
        forcedChoiceDirection: directionOverride,
      };

    default:
      return {
        preset: E2EPreset.Fresh,
        progress,
        settings: baseSettings,
        forcedChoiceDirection: directionOverride,
      };
  }
}

function parseQueryParams(url: string): Record<string, string> {
  const queryStart = url.indexOf('?');
  if (queryStart < 0) {
    return {};
  }
  const rawQuery = url.slice(queryStart + 1);
  const result: Record<string, string> = {};
  for (const pair of rawQuery.split('&')) {
    if (!pair) {
      continue;
    }
    const eqIndex = pair.indexOf('=');
    if (eqIndex < 0) {
      result[decodeURIComponent(pair)] = '';
    } else {
      const key = decodeURIComponent(pair.slice(0, eqIndex));
      const val = decodeURIComponent(pair.slice(eqIndex + 1));
      result[key] = val;
    }
  }
  return result;
}

function isE2EDeepLink(url: string): boolean {
  const normalized = url.trim();
  const schemeSeparator = normalized.indexOf('://');
  if (schemeSeparator < 0) {
    return false;
  }
  const afterScheme = normalized.slice(schemeSeparator + 3);
  return (
    afterScheme === E2E_HOST ||
    afterScheme.startsWith(`${E2E_HOST}?`) ||
    afterScheme.startsWith(`${E2E_HOST}/`)
  );
}

function resolveDirection(raw?: string): E2EChoiceDirection | null {
  if (raw === E2EChoiceDirection.JpToRu) {
    return E2EChoiceDirection.JpToRu;
  }
  if (raw === E2EChoiceDirection.RuToJp) {
    return E2EChoiceDirection.RuToJp;
  }
  return null;
}

export function buildE2ESeedFromUrl(
  url: string,
  lessons: readonly Lesson[],
): E2ESeedPayload | null {
  if (!IS_E2E_ENABLED || !isE2EDeepLink(url)) {
    return null;
  }
  const params = parseQueryParams(url);
  const preset = (params.preset ?? E2EPreset.Fresh) as E2EPreset;
  const direction = resolveDirection(params.direction);
  return buildE2ESeed(preset, lessons, direction);
}
