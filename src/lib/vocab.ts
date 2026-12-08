/**
 * 單字牌組：出卡的順序、牌組名稱、一輪的上限。單字資料在 content/vocab/*.json（見 data/content.ts）。
 */
import { DECKS, DECK_META, lessonMetaById, LESSON_META, vocabById } from '../data/content';
import type { VocabItem } from '../data/types';
import { isEpicene } from './french.mjs';

/** 課程單字的「牌組」代號：lesson-3 → 3（不是的話 null；lesson-03、lesson-0 不算，同一課只有一種網址） */
export function lessonDeckId(deckId: string): number | null {
  const m = /^lesson-([1-9]\d*)$/.exec(deckId);
  return m ? Number(m[1]) : null;
}

/** 有沒有這個牌組（全部牌組、各牌組，或某一課的單字 lesson-N） */
export function deckExists(deckId: string): boolean {
  const lessonId = lessonDeckId(deckId);
  if (lessonId !== null) return !!lessonMetaById(lessonId)?.words.length;
  return deckId === 'all' || DECK_META.some((d) => d.id === deckId);
}

/** 找不到牌組時的說明 */
export function missingDeckNote(deckId: string): string {
  const lessonId = lessonDeckId(deckId);
  if (lessonId !== null) {
    if (lessonMetaById(lessonId)) return `第 ${lessonId} 課沒有單字卡。`;
    const first = LESSON_META[0]?.id;
    const last = LESSON_META[LESSON_META.length - 1]?.id;
    return first ? `沒有第 ${lessonId} 課。課程目前從第 ${first} 課到第 ${last} 課。` : '課程還沒有內容。';
  }
  return '網址可能打錯了。';
}

export function deckTitle(deckId: string): string {
  const lessonId = lessonDeckId(deckId);
  if (lessonId !== null) return `第 ${lessonId} 課的單字`;
  if (deckId === 'all') return '全部牌組';
  return DECK_META.find((d) => d.id === deckId)?.title ?? '牌組';
}

/**
 * 新卡的順序：先學課程教過的字（priority，照課的順序），其他的照牌組原本的順序。
 * 已經學過的卡不受影響（複習照到期時間排）。
 */
export function courseFirst(ids: string[], priority: string[]): string[] {
  if (!priority.length) return ids;
  const inDeck = new Set(ids);
  const first = [...new Set(priority)].filter((id) => inDeck.has(id));
  const firstSet = new Set(first);
  return [...first, ...ids.filter((id) => !firstSet.has(id))];
}

/** 'all'、牌組代號或 lesson-N → 卡片 id 清單（priority：課程教過的字排在新卡的最前面） */
export function deckItemIds(deckId: string, priority: string[] = []): string[] {
  const lessonId = lessonDeckId(deckId);
  if (lessonId !== null) return (lessonMetaById(lessonId)?.words ?? []).filter((id) => vocabById(id));
  if (deckId === 'all') return courseFirst([...new Set(DECKS.flatMap((d) => d.items.map((it) => it.id)))], priority);
  const deck = DECKS.find((d) => d.id === deckId);
  return deck ? courseFirst(deck.items.map((it) => it.id), priority) : [];
}

/** 全部牌組裡還沒學過的卡片數（首頁「今天的任務」算新卡用） */
export function unseenCount(cards: Record<string, { reps: number } | undefined>): number {
  return deckItemIds('all').filter((id) => !cards[id] || cards[id]!.reps === 0).length;
}

/**
 * 這一輪最多學幾張新卡。某一課的單字（lesson-N）是學習者自己選要練的，不受每天新卡上限限制；
 * 其他牌組：每天的上限扣掉今天已經學的。
 */
export function newCardLimit(deckId: string, newPerDay: number, freshToday: number): number {
  return lessonDeckId(deckId) !== null ? Infinity : Math.max(0, newPerDay - freshToday);
}

/** 按一次「再複習一些」多排幾張（今天的複習到上限以後） */
export const MORE_REVIEWS = 20;

/** 這一輪最多排幾張到期的複習卡：每天的上限扣掉今天已經複習的，加上按「再複習一些」多給的 extra */
export function reviewCardLimit(deckId: string, perDay: number, revToday: number, extra = 0): number {
  if (lessonDeckId(deckId) !== null || perDay <= 0) return Infinity;
  return Math.max(0, perDay + extra - revToday);
}

/** 按「再複習一些」以後的 extra：從今天已經複習的張數起，再多排 MORE_REVIEWS 張 */
export function moreReviewsExtra(perDay: number, revToday: number, extra: number): number {
  return Math.max(extra, revToday - perDay) + MORE_REVIEWS;
}

/** 卡片正面要念的字：原形（有 say 念 say）。名詞的冠詞畫在卡片背面與單字牌組（src/lib/french.mjs 的 nounWithArticle） */
export function speechText(it: VocabItem): string {
  return it.say ?? it.lemma;
}

/** 名詞的陰陽性：字典的縮寫（畫面上）與中文（讀螢幕軟體、卡片背面）；陰陽同形的人（élève）看 fem */
export const GENDER_MARK: Record<NonNullable<VocabItem['gender']>, string> = { m: 'm.', f: 'f.' };
export const GENDER_LABEL: Record<NonNullable<VocabItem['gender']>, string> = { m: '陽性', f: '陰性' };

/**
 * 名詞卡的陰陽性：縮寫（m.、f.）與中文。陰陽同形的人（fem 和原形一樣：un élève、une élève、un enfant、une enfant）是
 * 「m./f.」「陰陽同形」；只有複數的字（number: "pl"：les toilettes）加「pl.」。不是名詞、沒寫陰陽性時是 null。
 */
export function genderInfo(item: Pick<VocabItem, 'pos' | 'gender' | 'lemma' | 'fem' | 'number'>): { mark: string; label: string } | null {
  if (item.pos !== 'noun' || !item.gender) return null;
  if (isEpicene(item)) return { mark: 'm./f.', label: '陰陽同形' };
  const mark = GENDER_MARK[item.gender];
  const label = GENDER_LABEL[item.gender];
  return item.number === 'pl' ? { mark: `${mark} pl.`, label: `${label}、只有複數` } : { mark, label };
}

/** 詞性的中文 */
export const POS_LABEL: Record<VocabItem['pos'], string> = {
  noun: '名詞',
  verb: '動詞',
  adjective: '形容詞',
  adverb: '副詞',
  pronoun: '代名詞',
  preposition: '介系詞',
  conjunction: '連接詞',
  interjection: '感嘆詞',
  expression: '說法',
  number: '數字',
};

/** 這個牌組（或某一課）的字都學過了嗎；找不到牌組、或裡面沒有字時是 false */
export function deckAllLearned(deckId: string, cards: Record<string, { reps: number } | undefined>): boolean {
  const ids = deckItemIds(deckId);
  return ids.length > 0 && ids.every((id) => (cards[id]?.reps ?? 0) > 0);
}
