import { toHiragana } from 'wanakana';
import { Stage, WordEntry, WordProgress } from '../types';

export const PRACTICE_STAGES: readonly Stage[] = [
  Stage.MultipleChoice,
  Stage.RomajiTyping,
];
export const PROMOTION_STREAK = 2;
export const DEMOTION_MISS_STREAK = 2;
export const ACTIVE_BATCH_SIZE = 5;
export const RECENT_WORD_COOLDOWN = 4;
export const SESSION_TARGET_CARDS = 16;

const DISTRACTOR_COUNT = 3;
const MIN_REMAINING_STEP_IN_STAGE = 1;

export function defaultProgress(): WordProgress {
  return { stage: Stage.MultipleChoice, streak: 0, missStreak: 0 };
}

function resolvePracticeStageIndex(stage: Stage): number {
  const index = PRACTICE_STAGES.indexOf(stage);
  return index >= 0 ? index : PRACTICE_STAGES.length - 1;
}

export function recordAnswer(progress: WordProgress, correct: boolean): WordProgress {
  if (correct) {
    if (progress.stage === Stage.Mastered) {
      return { stage: Stage.Mastered, streak: 0, missStreak: 0 };
    }
    const stageIndex = resolvePracticeStageIndex(progress.stage);
    const activeStage = PRACTICE_STAGES[stageIndex];
    const nextStreak = progress.streak + 1;
    if (nextStreak >= PROMOTION_STREAK) {
      const nextStage =
        stageIndex + 1 < PRACTICE_STAGES.length
          ? PRACTICE_STAGES[stageIndex + 1]
          : Stage.Mastered;
      return { stage: nextStage, streak: 0, missStreak: 0 };
    }
    return { stage: activeStage, streak: nextStreak, missStreak: 0 };
  }

  const nextMiss = progress.missStreak + 1;
  if (nextMiss >= DEMOTION_MISS_STREAK) {
    if (progress.stage === Stage.Mastered) {
      return {
        stage: PRACTICE_STAGES[PRACTICE_STAGES.length - 1],
        streak: 0,
        missStreak: 0,
      };
    }
    const stageIndex = resolvePracticeStageIndex(progress.stage);
    const prevStage =
      stageIndex > 0 ? PRACTICE_STAGES[stageIndex - 1] : PRACTICE_STAGES[0];
    return { stage: prevStage, streak: 0, missStreak: 0 };
  }

  const currentStage =
    progress.stage === Stage.Mastered
      ? Stage.Mastered
      : PRACTICE_STAGES[resolvePracticeStageIndex(progress.stage)];
  return { stage: currentStage, streak: 0, missStreak: nextMiss };
}

export function remainingStepsForWord(progress: WordProgress): number {
  if (progress.stage >= Stage.Mastered) {
    return 0;
  }
  const stageIndex = resolvePracticeStageIndex(progress.stage);
  const stagesAfterCurrent = PRACTICE_STAGES.length - 1 - stageIndex;
  const stepsInCurrentStage = Math.max(
    PROMOTION_STREAK - progress.streak,
    MIN_REMAINING_STEP_IN_STAGE,
  );
  return stagesAfterCurrent * PROMOTION_STREAK + stepsInCurrentStage;
}

export function countRemainingLessonSteps(
  words: WordEntry[],
  progressMap: Record<string, WordProgress>,
): number {
  return words.reduce(
    (sum, word) => sum + remainingStepsForWord(progressMap[word.id] ?? defaultProgress()),
    0,
  );
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildChoices(target: WordEntry, pool: WordEntry[]): WordEntry[] {
  const seenRu = new Set<string>([target.ru]);
  const distractors: WordEntry[] = [];

  for (const candidate of shuffle(pool)) {
    if (candidate.id === target.id || seenRu.has(candidate.ru)) {
      continue;
    }
    seenRu.add(candidate.ru);
    distractors.push(candidate);
    if (distractors.length === DISTRACTOR_COUNT) {
      break;
    }
  }

  return shuffle([target, ...distractors]);
}

function stripSpace(value: string): string {
  return value.replace(/\s+/g, '');
}

function stripPunctuationAndSpace(value: string): string {
  return value.replace(/[\s\p{P}\p{S}]/gu, '');
}

export function convertRomajiInput(input: string): string {
  return toHiragana(input.toLowerCase(), { IMEMode: true });
}

export function finalizeRomajiInput(input: string): string {
  return toHiragana(input.toLowerCase());
}

export function checkRomajiAnswer(word: WordEntry, input: string): boolean {
  const clean = stripSpace(input.trim().toLowerCase());
  if (!clean) {
    return false;
  }
  const normalized = toHiragana(clean);
  return word.readings.some((reading) => toHiragana(stripSpace(reading)) === normalized);
}

export function checkSpeechAnswer(word: WordEntry, transcript: string): boolean {
  const clean = stripPunctuationAndSpace(transcript);
  if (!clean) {
    return false;
  }
  if (word.kanji && stripPunctuationAndSpace(word.kanji) === clean) {
    return true;
  }
  const normalizedKana = toHiragana(clean);
  return word.readings.some(
    (reading) => toHiragana(stripPunctuationAndSpace(reading)) === normalizedKana,
  );
}

function applyCooldown<T>(
  items: T[],
  getId: (item: T) => string,
  recentIds: string[],
): T[] {
  if (items.length <= 1 || recentIds.length === 0) {
    return items;
  }
  const maxWindow = Math.min(RECENT_WORD_COOLDOWN, recentIds.length);
  for (let windowSize = maxWindow; windowSize >= 1; windowSize--) {
    const cooldownWindow = recentIds.slice(0, windowSize);
    const outsideWindow = items.filter((item) => !cooldownWindow.includes(getId(item)));
    if (outsideWindow.length > 0) {
      return outsideWindow;
    }
  }
  return items;
}

function isWordStarted(progress: WordProgress): boolean {
  return (
    progress.stage !== PRACTICE_STAGES[0] ||
    progress.streak > 0 ||
    progress.missStreak > 0
  );
}

export function pickNextWord(
  words: WordEntry[],
  progressMap: Record<string, WordProgress>,
  dueIds: string[] = [],
  recentIds: string[] = [],
): WordEntry | undefined {
  if (words.length === 0) {
    return undefined;
  }

  const dueMatches = dueIds
    .map((dueId) => words.find((word) => word.id === dueId))
    .filter((word): word is WordEntry => word !== undefined);
  if (dueMatches.length > 0) {
    const eligibleDue = applyCooldown(dueMatches, (word) => word.id, recentIds);
    return eligibleDue[0];
  }

  const nonMastered = words
    .map((word) => ({ word, progress: progressMap[word.id] ?? defaultProgress() }))
    .filter(({ progress }) => progress.stage < Stage.Mastered);

  if (nonMastered.length > 0) {
    const started = nonMastered.filter(({ progress }) => isWordStarted(progress));
    const unstarted = nonMastered.filter(({ progress }) => !isWordStarted(progress));
    const activeBatch = [...started, ...unstarted].slice(0, ACTIVE_BATCH_SIZE);
    const eligible = applyCooldown(activeBatch, (entry) => entry.word.id, recentIds);
    eligible.sort(
      (a, b) =>
        resolvePracticeStageIndex(b.progress.stage) -
          resolvePracticeStageIndex(a.progress.stage) ||
        b.progress.streak - a.progress.streak,
    );
    return eligible[0].word;
  }

  const eligibleMastered = applyCooldown(words, (word) => word.id, recentIds);
  return eligibleMastered[Math.floor(Math.random() * eligibleMastered.length)];
}
