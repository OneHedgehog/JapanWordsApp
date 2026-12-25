import lesson01 from '../../assets/lessons/lesson-01.json';
import lesson02 from '../../assets/lessons/lesson-02.json';
import lesson03 from '../../assets/lessons/lesson-03.json';
import lesson04 from '../../assets/lessons/lesson-04.json';
import lesson05 from '../../assets/lessons/lesson-05.json';
import lesson06 from '../../assets/lessons/lesson-06.json';
import lesson07 from '../../assets/lessons/lesson-07.json';
import lesson08 from '../../assets/lessons/lesson-08.json';
import lesson09 from '../../assets/lessons/lesson-09.json';
import lesson10 from '../../assets/lessons/lesson-10.json';
import lesson11 from '../../assets/lessons/lesson-11.json';
import lesson12 from '../../assets/lessons/lesson-12.json';
import lesson13 from '../../assets/lessons/lesson-13.json';
import lesson14 from '../../assets/lessons/lesson-14.json';
import lesson15 from '../../assets/lessons/lesson-15.json';
import lesson16 from '../../assets/lessons/lesson-16.json';
import lesson17 from '../../assets/lessons/lesson-17.json';
import lesson18 from '../../assets/lessons/lesson-18.json';
import lesson19 from '../../assets/lessons/lesson-19.json';
import lesson20 from '../../assets/lessons/lesson-20.json';
import lesson21 from '../../assets/lessons/lesson-21.json';
import lesson22 from '../../assets/lessons/lesson-22.json';
import lesson23 from '../../assets/lessons/lesson-23.json';
import lesson24 from '../../assets/lessons/lesson-24.json';
import lesson25 from '../../assets/lessons/lesson-25.json';
import { Lesson, LessonRepository, Manifest } from '../types';

const MANIFEST_VERSION = 1;
const MANIFEST_UPDATED_AT = '2026-12-25T00:00:00Z';
const LESSON_URL_PREFIX = 'lessons/';

const BUNDLED_LESSONS: readonly Lesson[] = [
  lesson01 as Lesson,
  lesson02 as Lesson,
  lesson03 as Lesson,
  lesson04 as Lesson,
  lesson05 as Lesson,
  lesson06 as Lesson,
  lesson07 as Lesson,
  lesson08 as Lesson,
  lesson09 as Lesson,
  lesson10 as Lesson,
  lesson11 as Lesson,
  lesson12 as Lesson,
  lesson13 as Lesson,
  lesson14 as Lesson,
  lesson15 as Lesson,
  lesson16 as Lesson,
  lesson17 as Lesson,
  lesson18 as Lesson,
  lesson19 as Lesson,
  lesson20 as Lesson,
  lesson21 as Lesson,
  lesson22 as Lesson,
  lesson23 as Lesson,
  lesson24 as Lesson,
  lesson25 as Lesson,
];

const LESSONS_BY_ID: Record<string, Lesson> = Object.fromEntries(
  BUNDLED_LESSONS.map((lesson) => [lesson.id, lesson]),
);

const MANIFEST: Manifest = {
  version: MANIFEST_VERSION,
  updatedAt: MANIFEST_UPDATED_AT,
  lessons: BUNDLED_LESSONS.map((lesson) => ({
    id: lesson.id,
    title: lesson.title,
    wordCount: lesson.words.length,
    updatedAt: MANIFEST_UPDATED_AT,
    url: `${LESSON_URL_PREFIX}${lesson.id}.json`,
  })),
};

export const assetLessons: LessonRepository = {
  async getManifest() {
    return MANIFEST;
  },
  async getLesson(id: string) {
    return LESSONS_BY_ID[id];
  },
};
