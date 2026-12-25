import { isWordIntroduced } from './learning';
import { Lesson, Stage, WordProgress } from '../types';

const EMPTY_LESSON_COUNT = 0;
const NOT_FOUND_INDEX = -1;
const NEXT_OFFSET_START = 1;

export function countLessonMastered(
  lesson: Lesson,
  progress: Record<string, WordProgress>,
): number {
  return lesson.words.filter((word) => progress[word.id]?.stage === Stage.Mastered).length;
}

export function isLessonCompleted(
  lesson: Lesson,
  progress: Record<string, WordProgress>,
): boolean {
  return (
    lesson.words.length > EMPTY_LESSON_COUNT &&
    countLessonMastered(lesson, progress) === lesson.words.length
  );
}

export function isLessonStarted(
  lesson: Lesson,
  progress: Record<string, WordProgress>,
): boolean {
  return lesson.words.some((word) => isWordIntroduced(progress[word.id]));
}

export function resolveCurrentLesson(
  lessons: Lesson[],
  progress: Record<string, WordProgress>,
  currentLessonId: string | null,
): Lesson | null {
  if (lessons.length === EMPTY_LESSON_COUNT) {
    return null;
  }

  if (currentLessonId !== null) {
    const pinnedIndex = lessons.findIndex((lesson) => lesson.id === currentLessonId);
    if (pinnedIndex !== NOT_FOUND_INDEX) {
      const pinnedLesson = lessons[pinnedIndex];
      if (!isLessonCompleted(pinnedLesson, progress)) {
        return pinnedLesson;
      }

      for (let offset = NEXT_OFFSET_START; offset < lessons.length; offset += 1) {
        const candidate = lessons[(pinnedIndex + offset) % lessons.length];
        if (!isLessonCompleted(candidate, progress)) {
          return candidate;
        }
      }
      return null;
    }
  }

  const startedUncompleted = lessons.filter(
    (lesson) => !isLessonCompleted(lesson, progress) && isLessonStarted(lesson, progress),
  );
  if (startedUncompleted.length > EMPTY_LESSON_COUNT) {
    return startedUncompleted[startedUncompleted.length - NEXT_OFFSET_START];
  }

  return lessons.find((lesson) => !isLessonCompleted(lesson, progress)) ?? null;
}

export function computeNextCurrentLessonId(
  lessons: Lesson[],
  progress: Record<string, WordProgress>,
  currentLessonId: string | null,
): string | null {
  if (currentLessonId === null || lessons.length === EMPTY_LESSON_COUNT) {
    return currentLessonId;
  }

  const pinned = lessons.find((lesson) => lesson.id === currentLessonId);
  if (!pinned) {
    return null;
  }

  if (!isLessonCompleted(pinned, progress)) {
    return currentLessonId;
  }

  const nextLesson = resolveCurrentLesson(lessons, progress, currentLessonId);
  return nextLesson ? nextLesson.id : null;
}
