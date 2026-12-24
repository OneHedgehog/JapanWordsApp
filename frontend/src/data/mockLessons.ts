import { Lesson, LessonRepository, Manifest } from '../types';

const UPDATED_AT = '2026-12-24T00:00:00Z';

const LESSON_01: Lesson = {
  id: 'lesson-01',
  title: 'Урок 1 — 1課 単語',
  words: [
    { id: 'l01-01', kanji: null, kana: 'わたし', readings: ['わたし'], romaji: 'watashi', ru: 'я' },
    { id: 'l01-02', kanji: null, kana: 'あなた', readings: ['あなた'], romaji: 'anata', ru: 'вы (ты)' },
    { id: 'l01-03', kanji: 'あの人', kana: 'あのひと', readings: ['あのひと'], romaji: 'ano hito', ru: 'вон тот человек' },
    { id: 'l01-04', kanji: 'あの方', kana: 'あのかた', readings: ['あのかた'], romaji: 'ano kata', ru: 'вежливый эквивалент あのひと' },
    { id: 'l01-05', kanji: '先生', kana: 'せんせい', readings: ['せんせい'], romaji: 'sensei', ru: 'учитель/преподаватель' },
    { id: 'l01-06', kanji: '教師', kana: 'きょうし', readings: ['きょうし'], romaji: 'kyoushi', ru: 'учитель/преподаватель' },
    { id: 'l01-07', kanji: '学生', kana: 'がくせい', readings: ['がくせい'], romaji: 'gakusei', ru: 'студент' },
    { id: 'l01-08', kanji: '会社員', kana: 'かいしゃいん', readings: ['かいしゃいん'], romaji: 'kaishain', ru: 'служащий фирмы' },
    { id: 'l01-09', kanji: '社員', kana: 'しゃいん', readings: ['しゃいん'], romaji: 'shain', ru: 'сотрудник' },
    { id: 'l01-10', kanji: '銀行員', kana: 'ぎんこういん', readings: ['ぎんこういん'], romaji: 'ginkouin', ru: 'служащий банка' },
    { id: 'l01-11', kanji: '医者', kana: 'いしゃ', readings: ['いしゃ'], romaji: 'isha', ru: 'врач' },
    { id: 'l01-12', kanji: '研究者', kana: 'けんきゅうしゃ', readings: ['けんきゅうしゃ'], romaji: 'kenkyuusha', ru: 'исследователь / учёный' },
    { id: 'l01-13', kanji: '大学', kana: 'だいがく', readings: ['だいがく'], romaji: 'daigaku', ru: 'университет' },
    { id: 'l01-14', kanji: '病院', kana: 'びょういん', readings: ['びょういん'], romaji: 'byouin', ru: 'больница' },
    { id: 'l01-15', kanji: null, kana: 'だれ/どなた', readings: ['だれ', 'どなた'], romaji: 'dare / donata', ru: 'кто' },
    { id: 'l01-16', kanji: '何歳', kana: 'なんさい', readings: ['なんさい'], romaji: 'nansai', ru: 'Сколько лет?' },
    { id: 'l01-17', kanji: null, kana: 'アメリカ', readings: ['アメリカ'], romaji: 'amerika', ru: 'Америка' },
    { id: 'l01-18', kanji: null, kana: 'ロシア', readings: ['ロシア'], romaji: 'roshia', ru: 'Россия' },
    { id: 'l01-19', kanji: null, kana: 'ラトビア', readings: ['ラトビア'], romaji: 'ratobia', ru: 'Латвия' },
    { id: 'l01-20', kanji: null, kana: 'ウクライナ', readings: ['ウクライナ'], romaji: 'ukuraina', ru: 'Украина' },
    { id: 'l01-21', kanji: null, kana: 'ブラジル', readings: ['ブラジル'], romaji: 'burajiru', ru: 'Бразилия' },
    { id: 'l01-22', kanji: '韓国', kana: 'かんこく', readings: ['かんこく'], romaji: 'kankoku', ru: 'Южная Корея' },
    { id: 'l01-23', kanji: '日本', kana: 'にほん', readings: ['にほん'], romaji: 'nihon', ru: 'Япония' },
    { id: 'l01-24', kanji: '中国', kana: 'ちゅうごく', readings: ['ちゅうごく'], romaji: 'chuugoku', ru: 'Китай' },
    { id: 'l01-25', kanji: null, kana: 'ドイツ', readings: ['ドイツ'], romaji: 'doitsu', ru: 'Германия' },
    { id: 'l01-26', kanji: null, kana: 'イギリス', readings: ['イギリス'], romaji: 'igirisu', ru: 'Великобритания' },
    { id: 'l01-27', kanji: null, kana: 'インド', readings: ['インド'], romaji: 'indo', ru: 'Индия' },
    { id: 'l01-28', kanji: null, kana: 'インドネシア', readings: ['インドネシア'], romaji: 'indoneshia', ru: 'Индонезия' },
    { id: 'l01-29', kanji: null, kana: 'タイ', readings: ['タイ'], romaji: 'tai', ru: 'Таиланд' },
    { id: 'l01-30', kanji: 'アメリカ人', kana: 'アメリカじん', readings: ['アメリカじん'], romaji: 'amerikajin', ru: 'американец / американка' },
  ],
};

const LESSONS: Record<string, Lesson> = {
  [LESSON_01.id]: LESSON_01,
};

const MANIFEST: Manifest = {
  version: 1,
  updatedAt: UPDATED_AT,
  lessons: [
    {
      id: LESSON_01.id,
      title: LESSON_01.title,
      wordCount: LESSON_01.words.length,
      updatedAt: UPDATED_AT,
      url: 'lessons/lesson-01.json',
    },
  ],
};

export const mockLessons: LessonRepository = {
  async getManifest() {
    return MANIFEST;
  },
  async getLesson(id: string) {
    return LESSONS[id];
  },
};
