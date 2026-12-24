import { toHiragana } from 'wanakana';
import { Stage, WordEntry, WordProgress } from '../types';

export function defaultProgress(): WordProgress {
  return { stage: 1, streak: 0, missStreak: 0 };
}

export function recordAnswer(progress: WordProgress, correct: boolean): WordProgress {
  if (correct) {
    if (progress.stage === 4) {
      return { stage: 4, streak: 0, missStreak: 0 };
    }
    const nextStreak = progress.streak + 1;
    if (nextStreak >= 3) {
      return { stage: (progress.stage + 1) as Stage, streak: 0, missStreak: 0 };
    }
    return { stage: progress.stage, streak: nextStreak, missStreak: 0 };
  }

  const nextMiss = progress.missStreak + 1;
  if (nextMiss >= 2) {
    const nextStage = progress.stage > 1 ? ((progress.stage - 1) as Stage) : 1;
    return { stage: nextStage, streak: 0, missStreak: 0 };
  }
  return { stage: progress.stage, streak: 0, missStreak: nextMiss };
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
    if (distractors.length === 3) {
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

export function pickNextWord(
  words: WordEntry[],
  progressMap: Record<string, WordProgress>,
  dueIds: string[] = [],
): WordEntry | undefined {
  if (words.length === 0) {
    return undefined;
  }

  for (const dueId of dueIds) {
    const match = words.find((w) => w.id === dueId);
    if (match) {
      return match;
    }
  }

  const nonMastered = words
    .map((word) => ({ word, progress: progressMap[word.id] ?? defaultProgress() }))
    .filter(({ progress }) => progress.stage < 4)
    .sort((a, b) => a.progress.stage - b.progress.stage || a.progress.streak - b.progress.streak);

  if (nonMastered.length > 0) {
    return nonMastered[0].word;
  }

  return words[Math.floor(Math.random() * words.length)];
}
