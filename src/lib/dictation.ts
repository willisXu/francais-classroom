/**
 * 聽寫（#/dictation）的題目：從學過的課（沒上過就用第 1 課）的會話與例句取句子，不收範例課。
 * 判分在 src/lib/french.mjs 的 gradeDictation（網站與工具共用）。
 */
import type { Lesson, LessonMeta } from '../data/types';
import { normalizeTyped } from './french.mjs';

export interface DictationItem {
  /** 要寫出來的句子（畫面上答完才顯示） */
  fr: string;
  zh: string;
  /** 語音要念的文字（和 fr 不同時） */
  say?: string;
  lesson: number;
}

/** 一句最多幾個字母：太長的句子一次聽不完，聽寫先不出 */
export const MAX_LETTERS = 60;
/** 一輪幾句 */
export const ROUND_SIZE = 5;

/** 要聽寫的課：上過的課；一課都還沒上就用第一課（照課次排） */
export function dictationLessons(done: Record<string, number | undefined>, metas: Pick<LessonMeta, 'id'>[]): number[] {
  const ids = metas.map((m) => m.id).sort((a, b) => a - b);
  const learned = ids.filter((id) => done[id] !== undefined);
  return learned.length ? learned : ids.slice(0, 1);
}

/** 從課文取句子：會話的每一句、例句；有數字的（聽到 2 寫 due 也對）、太長的、重複的不出 */
export function dictationSentences(lessons: Pick<Lesson, 'id' | 'sections'>[]): DictationItem[] {
  const out: DictationItem[] = [];
  const seen = new Set<string>();
  const add = (fr: string, zh: string, say: string | undefined, lesson: number) => {
    const letters = [...fr].filter((c) => /\p{L}/u.test(c)).length;
    if (!letters || letters > MAX_LETTERS || /\d/.test(fr)) return;
    const key = normalizeTyped(fr).replace(/[^\p{L}' ]/gu, '').replace(/\s+/g, ' ').trim();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(say && say !== fr ? { fr, zh, say, lesson } : { fr, zh, lesson });
  };
  for (const lesson of lessons)
    for (const section of lesson.sections)
      for (const block of section.blocks) {
        if (block.type === 'dialog') for (const l of block.lines) add(l.fr, l.zh, l.say, lesson.id);
        else if (block.type === 'examples') for (const e of block.items) add(e.fr, e.zh, e.say, lesson.id);
      }
  return out;
}

/** 這一輪的句子：打亂後取前幾句（rand 可以換成固定的，測試用） */
export function pickRound<T>(pool: T[], n = ROUND_SIZE, rand: () => number = Math.random): T[] {
  const a = [...pool];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, Math.min(n, a.length));
}

/** 對比練習的下一題：隨機挑一對、念其中一個；不和上一題完全一樣（rand 可以換成固定的，測試用） */
export function nextContrast(
  pairCount: number,
  prev: { pair: number; which: 'a' | 'b' } | null,
  rand: () => number = Math.random,
): { pair: number; which: 'a' | 'b' } {
  for (let tries = 0; ; tries++) {
    const q = { pair: Math.floor(rand() * pairCount), which: rand() < 0.5 ? ('a' as const) : ('b' as const) };
    if (!prev || pairCount * 2 < 2 || q.pair !== prev.pair || q.which !== prev.which || tries > 20) return q;
  }
}

/** 聽寫判分的每一個字，寫成看得懂的訂正（顏色以外也看得出哪裡錯） */
export function dictationFixes(words: { text: string; expected: string; status: string }[]): string[] {
  const out: string[] = [];
  for (const w of words) {
    if (w.status === 'near') out.push(`${w.text} → ${w.expected}（只差重音記號）`);
    else if (w.status === 'wrong') out.push(`${w.text} → ${w.expected}`);
    else if (w.status === 'missing') out.push(`少寫了 ${w.expected}`);
    else if (w.status === 'extra') out.push(`多寫了 ${w.text}`);
  }
  return out;
}

/**
 * 這次打開頁面時，每一題只記一次學習紀錄：「再來一輪」、隨機又出到同一題都不再記（和課文練習題的「全部重做」一樣）。
 * 回傳的函式：這個 key（句子、題目）要不要記。
 */
export function onceEach(): (key: string) => boolean {
  const seen = new Set<string>();
  return (key) => {
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  };
}
