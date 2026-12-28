import { isKana, toHiragana, toKana, toKatakana } from 'wanakana';
import { Stage, WordEntry, WordProgress } from '../types';
import { containsKanji, convertKanjiToKana } from './kanjiToKana';

export enum KanaScript {
  Hiragana = 'hiragana',
  Katakana = 'katakana',
}

export enum KanaDiffKind {
  Match = 'match',
  Missing = 'missing',
  Extra = 'extra',
}

export interface KanaDiffToken {
  kind: KanaDiffKind;
  text: string;
}

export const PRACTICE_STAGES: readonly Stage[] = [
  Stage.MultipleChoice,
  Stage.RomajiTyping,
  Stage.JapanesePronunciation,
];
export const PROMOTION_STREAK = 2;
export const DEMOTION_MISS_STREAK = 2;
export const ACTIVE_BATCH_SIZE = 5;
export const RECENT_WORD_COOLDOWN = 4;
export const SESSION_TARGET_CARDS = 16;
export const FULL_PERCENT = 100;

const ZERO_PERCENT = 0;
const DISTRACTOR_COUNT = 3;
const MIN_REMAINING_STEP_IN_STAGE = 1;

export function defaultProgress(): WordProgress {
  return { stage: Stage.MultipleChoice, streak: 0, missStreak: 0 };
}

export function isWordIntroduced(progress?: WordProgress): boolean {
  if (!progress) {
    return false;
  }
  return (
    progress.introduced === true ||
    progress.stage > Stage.MultipleChoice ||
    progress.streak > 0 ||
    progress.missStreak > 0
  );
}

export function markWordIntroduced(progress?: WordProgress): WordProgress {
  const current = progress ?? defaultProgress();
  return { ...current, introduced: true };
}

export function resetWordProgress(
  progressMap: Record<string, WordProgress>,
  wordId: string,
): Record<string, WordProgress> {
  const { [wordId]: _removed, ...rest } = progressMap;
  return rest;
}

export function demoteMasteredWord(progress?: WordProgress): WordProgress | null {
  if (progress?.stage !== Stage.Mastered) {
    return null;
  }
  return {
    stage: PRACTICE_STAGES[PRACTICE_STAGES.length - 1],
    streak: 0,
    missStreak: 0,
    introduced: true,
  };
}

function resolvePracticeStageIndex(stage: Stage): number {
  const index = PRACTICE_STAGES.indexOf(stage);
  return index >= 0 ? index : PRACTICE_STAGES.length - 1;
}

export function recordAnswer(progress: WordProgress, correct: boolean): WordProgress {
  if (correct) {
    if (progress.stage === Stage.Mastered) {
      return { stage: Stage.Mastered, streak: 0, missStreak: 0, introduced: true };
    }
    const stageIndex = resolvePracticeStageIndex(progress.stage);
    const activeStage = PRACTICE_STAGES[stageIndex];
    const nextStreak = progress.streak + 1;
    if (nextStreak >= PROMOTION_STREAK) {
      const nextStage =
        stageIndex + 1 < PRACTICE_STAGES.length
          ? PRACTICE_STAGES[stageIndex + 1]
          : Stage.Mastered;
      return { stage: nextStage, streak: 0, missStreak: 0, introduced: true };
    }
    return { stage: activeStage, streak: nextStreak, missStreak: 0, introduced: true };
  }

  const nextMiss = progress.missStreak + 1;
  if (nextMiss >= DEMOTION_MISS_STREAK) {
    if (progress.stage === Stage.Mastered) {
      return {
        stage: PRACTICE_STAGES[PRACTICE_STAGES.length - 1],
        streak: 0,
        missStreak: 0,
        introduced: true,
      };
    }
    const stageIndex = resolvePracticeStageIndex(progress.stage);
    const prevStage =
      stageIndex > 0 ? PRACTICE_STAGES[stageIndex - 1] : PRACTICE_STAGES[0];
    return { stage: prevStage, streak: 0, missStreak: 0, introduced: true };
  }

  const currentStage =
    progress.stage === Stage.Mastered
      ? Stage.Mastered
      : PRACTICE_STAGES[resolvePracticeStageIndex(progress.stage)];
  return { stage: currentStage, streak: 0, missStreak: nextMiss, introduced: true };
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

export function wordMasteryPercent(progress?: WordProgress): number {
  const resolved = progress ?? defaultProgress();
  if (resolved.stage >= Stage.Mastered) {
    return FULL_PERCENT;
  }
  const totalSteps = PRACTICE_STAGES.length * PROMOTION_STREAK;
  if (totalSteps <= 0) {
    return ZERO_PERCENT;
  }
  const remaining = remainingStepsForWord(resolved);
  const completed = Math.max(totalSteps - remaining, 0);
  return Math.round((completed / totalSteps) * FULL_PERCENT);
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

function normalizeKanaForComparison(value: string): string {
  return toHiragana(toKatakana(value));
}

export function convertRomajiInput(
  input: string,
  script: KanaScript = KanaScript.Hiragana,
): string {
  const cased =
    script === KanaScript.Katakana ? input.toUpperCase() : input.toLowerCase();
  return toKana(cased, { IMEMode: true });
}

export function finalizeRomajiInput(
  input: string,
  script: KanaScript = KanaScript.Hiragana,
): string {
  const cased =
    script === KanaScript.Katakana ? input.toUpperCase() : input.toLowerCase();
  return toKana(cased);
}

export function checkRomajiAnswer(word: WordEntry, input: string): boolean {
  const clean = stripSpace(input.trim().toLowerCase());
  if (!clean) {
    return false;
  }
  const normalized = normalizeKanaForComparison(clean);
  return word.readings.some(
    (reading) => normalizeKanaForComparison(stripSpace(reading)) === normalized,
  );
}

function diffReading(
  actualDisplay: string[],
  actualNorm: string[],
  expectedDisplay: string[],
  expectedNorm: string[],
): { distance: number; tokens: KanaDiffToken[] } {
  const m = actualNorm.length;
  const n = expectedNorm.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array<number>(n + 1).fill(0),
  );

  for (let i = 0; i <= m; i++) {
    dp[i][n] = m - i;
  }
  for (let j = 0; j <= n; j++) {
    dp[m][j] = n - j;
  }

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (actualNorm[i] === expectedNorm[j]) {
        dp[i][j] = dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.min(
          dp[i + 1][j + 1] + 1,
          dp[i + 1][j] + 1,
          dp[i][j + 1] + 1,
        );
      }
    }
  }

  const tokens: KanaDiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < m || j < n) {
    if (i < m && j < n && actualNorm[i] === expectedNorm[j]) {
      tokens.push({ kind: KanaDiffKind.Match, text: expectedDisplay[j] });
      i++;
      j++;
    } else if (i < m && j < n && dp[i][j] === dp[i + 1][j + 1] + 1) {
      tokens.push({ kind: KanaDiffKind.Extra, text: actualDisplay[i] });
      tokens.push({ kind: KanaDiffKind.Missing, text: expectedDisplay[j] });
      i++;
      j++;
    } else if (j < n && dp[i][j] === dp[i][j + 1] + 1) {
      tokens.push({ kind: KanaDiffKind.Missing, text: expectedDisplay[j] });
      j++;
    } else {
      tokens.push({ kind: KanaDiffKind.Extra, text: actualDisplay[i] });
      i++;
    }
  }

  return { distance: dp[0][0], tokens };
}

export function buildKanaDiff(word: WordEntry, input: string): KanaDiffToken[] {
  const cleanActual = stripPunctuationAndSpace(input.trim());
  if (!cleanActual || word.readings.length === 0) {
    return [];
  }

  const actualDisplay = Array.from(cleanActual);
  const actualNorm = actualDisplay.map((char) =>
    normalizeKanaForComparison(char.toLowerCase()),
  );

  let best: { distance: number; tokens: KanaDiffToken[] } | null = null;
  for (const reading of word.readings) {
    const cleanReading = stripPunctuationAndSpace(reading);
    const expectedDisplay = Array.from(cleanReading);
    const expectedNorm = expectedDisplay.map((char) =>
      normalizeKanaForComparison(char.toLowerCase()),
    );
    const candidate = diffReading(
      actualDisplay,
      actualNorm,
      expectedDisplay,
      expectedNorm,
    );
    if (!best || candidate.distance < best.distance) {
      best = candidate;
    }
  }

  return best ? best.tokens : [];
}

function getAcceptedKanjiVariants(kanji: string): string[] {
  const withBracketContent = stripPunctuationAndSpace(kanji);
  const withoutBracketSegments = stripPunctuationAndSpace(
    kanji.replace(/\[[^\]]*\]/g, ''),
  );
  return withoutBracketSegments && withoutBracketSegments !== withBracketContent
    ? [withBracketContent, withoutBracketSegments]
    : [withBracketContent];
}

export function checkSpeechAnswer(word: WordEntry, transcript: string): boolean {
  const clean = stripPunctuationAndSpace(transcript);
  if (!clean) {
    return false;
  }
  if (word.kanji && getAcceptedKanjiVariants(word.kanji).includes(clean)) {
    return true;
  }
  const normalizedKana = normalizeKanaForComparison(clean);
  return word.readings.some(
    (reading) =>
      normalizeKanaForComparison(stripPunctuationAndSpace(reading)) === normalizedKana,
  );
}

export function checkSpeechCandidates(
  word: WordEntry,
  transcripts: string[],
): boolean {
  return transcripts.some((transcript) => checkSpeechAnswer(word, transcript));
}

function isPureKana(value: string): boolean {
  const clean = stripPunctuationAndSpace(value);
  return clean.length > 0 && isKana(clean);
}

function resolveWordKanjiToKana(
  word: WordEntry,
  cleanTranscript: string,
): string | null {
  if (!word.kanji) {
    return null;
  }
  const withBracketContent = stripPunctuationAndSpace(word.kanji);
  const withoutBracketSegments = stripPunctuationAndSpace(
    word.kanji.replace(/\[[^\]]*\]/g, ''),
  );
  if (cleanTranscript === withoutBracketSegments) {
    return word.readings[0] ?? word.kana;
  }
  if (cleanTranscript === withBracketContent) {
    return word.readings[word.readings.length - 1] ?? word.kana;
  }
  return null;
}

export interface SpokenTranscript {
  display: string;
  kana: string;
}

function resolveKanaFromCandidates(
  cleaned: string[],
  knownWords: WordEntry[],
  matchedWord?: WordEntry,
): string {
  if (matchedWord) {
    for (const candidate of cleaned) {
      if (isPureKana(candidate) && checkSpeechAnswer(matchedWord, candidate)) {
        return candidate;
      }
      const fromKanji = resolveWordKanjiToKana(matchedWord, candidate);
      if (fromKanji) {
        return fromKanji;
      }
    }
  }

  const pureKana = cleaned.find((candidate) => isPureKana(candidate));
  if (pureKana) {
    return pureKana;
  }

  for (const candidate of cleaned) {
    for (const entry of knownWords) {
      const fromKanji = resolveWordKanjiToKana(entry, candidate);
      if (fromKanji) {
        return fromKanji;
      }
    }
  }

  const kanjiCandidate = cleaned.find((candidate) => containsKanji(candidate));
  if (kanjiCandidate) {
    return convertKanjiToKana(kanjiCandidate);
  }

  return cleaned[0];
}

export function resolveSpokenTranscript(
  candidates: string[],
  knownWords: WordEntry[] = [],
  matchedWord?: WordEntry,
): SpokenTranscript {
  const cleaned = candidates
    .map((candidate) => stripPunctuationAndSpace(candidate))
    .filter((candidate) => candidate.length > 0);
  if (cleaned.length === 0) {
    return { display: '', kana: '' };
  }

  const kana = resolveKanaFromCandidates(cleaned, knownWords, matchedWord);
  const kanjiCandidate = cleaned.find((candidate) => containsKanji(candidate));
  const display =
    kanjiCandidate && kana && kana !== kanjiCandidate
      ? `${kanjiCandidate} (${kana})`
      : kana || cleaned[0];

  return { display, kana: kana || cleaned[0] };
}

export function resolveSpokenKana(
  candidates: string[],
  knownWords: WordEntry[] = [],
  matchedWord?: WordEntry,
): string {
  return resolveSpokenTranscript(candidates, knownWords, matchedWord).kana;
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
    progress.introduced === true ||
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
