/**
 * 讀 content/ 的 JSON（課文、單字）。內容檔是純資料，不能放程式。
 * 欄位照 src/data/types.ts 原樣帶出：句子的 say（語音的念法）、marks（念法標記），單字卡的 gender、不規則的 plural、
 * fem（人的陰性形）、h_aspire。冠詞與規則的複數不存在內容裡，畫面要用時由 src/lib/french.mjs 推導（nounWithArticle、pluralOf）。
 * 每一課的摘要由 scripts/fra-content.mjs 在建置時抽出來（virtual:fra-lesson-meta），課程列表、首頁只載入摘要；
 * 打開某一課才下載那一課的整個檔案。
 */
import LESSON_METAS from 'virtual:fra-lesson-meta';
import type { Deck, DeckMeta, Lesson, LessonMeta, VocabItem } from './types';

const LESSON_FILES = import.meta.glob<{ meta: LessonMeta; sections: Lesson['sections']; homework: Lesson['homework'] }>('/content/lessons/*.json');
const VOCAB_FILES = import.meta.glob<VocabItem[]>('/content/vocab/*.json', { eager: true, import: 'items' });

/** 全部的課（照課次排） */
export const LESSON_META: LessonMeta[] = [...LESSON_METAS].sort((a, b) => a.id - b.id);

export function lessonMetaById(id: number | undefined): LessonMeta | undefined {
  return id === undefined ? undefined : LESSON_META.find((l) => l.id === id);
}

/** 網址裡的課號：只認一般寫法的正整數（/lessons/01、/lessons/1.0 不算），同一課只有一種網址 */
export function lessonIdOf(param: string | undefined): number | undefined {
  return param && /^[1-9]\d*$/.test(param) ? Number(param) : undefined;
}

const fileOf = (id: number) => `/content/lessons/${String(id).padStart(3, '0')}.json`;

/** 載入一課（課文頁用）；沒有這一課時是 undefined */
export async function loadLesson(id: number): Promise<Lesson | undefined> {
  const load = LESSON_FILES[fileOf(id)];
  if (!load) return undefined;
  const mod = await load();
  return { ...mod.meta, sections: mod.sections, homework: mod.homework };
}

/** A1、A2 的課程單字（照課次、檔名排） */
const COURSE_ITEMS: VocabItem[] = Object.keys(VOCAB_FILES)
  .sort()
  .flatMap((k) => VOCAB_FILES[k]);

export const DECKS: Deck[] = [
  {
    id: 'course',
    title: '課程單字',
    description: '每一課的單字，照上課的順序出新卡。',
    count: COURSE_ITEMS.length,
    items: COURSE_ITEMS,
  },
];

export const DECK_META: DeckMeta[] = DECKS.map(({ items: _items, ...meta }) => meta);

const BY_ID = new Map<string, VocabItem>(DECKS.flatMap((d) => d.items.map((it) => [it.id, it] as const)));

export function vocabById(id: string): VocabItem | undefined {
  return BY_ID.get(id);
}

/** 這個版本認得的卡片 id（比較新版匯出的備份裡的卡片不算） */
export function isCardId(id: string): boolean {
  return BY_ID.has(id);
}
