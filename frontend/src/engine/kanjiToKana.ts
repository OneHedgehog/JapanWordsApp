import { isKanji } from 'wanakana';
import rawKanjiReadings from '../data/kanjiReadings.json';

// Offline kanji-to-hiragana dictionary derived from JMdict (common) and KANJIDIC2 (EDRDG, CC-BY-SA 4.0).
const KANJI_READINGS: Readonly<Record<string, string>> = rawKanjiReadings;

const ITERATION_MARK = '々';
const MAX_LOOKUP_LENGTH = 12;

export function containsKanji(text: string): boolean {
  for (const char of text) {
    if (char === ITERATION_MARK || isKanji(char)) {
      return true;
    }
  }
  return false;
}

export function convertKanjiToKana(text: string): string {
  if (!text || !containsKanji(text)) {
    return text;
  }

  const chars = Array.from(text);
  const result: string[] = [];
  let index = 0;
  let lastReading = '';

  while (index < chars.length) {
    const currentChar = chars[index];

    if (currentChar !== ITERATION_MARK && !isKanji(currentChar)) {
      result.push(currentChar);
      lastReading = '';
      index += 1;
      continue;
    }

    const maxSpan = Math.min(MAX_LOOKUP_LENGTH, chars.length - index);
    let matchedSpan = 0;
    let matchedReading = '';

    for (let span = maxSpan; span >= 1; span -= 1) {
      const slice = chars.slice(index, index + span).join('');
      const reading = KANJI_READINGS[slice];
      if (reading) {
        matchedSpan = span;
        matchedReading = reading;
        break;
      }
    }

    if (matchedSpan > 0) {
      result.push(matchedReading);
      lastReading = matchedReading;
      index += matchedSpan;
    } else if (currentChar === ITERATION_MARK && lastReading) {
      result.push(lastReading);
      index += 1;
    } else {
      result.push(currentChar);
      lastReading = '';
      index += 1;
    }
  }

  return result.join('');
}
