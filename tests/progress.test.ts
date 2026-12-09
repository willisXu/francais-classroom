// 課程進度：現在上到哪一課、完成幾課、課程教過的單字、連續天數（課不照順序完成時也要合理）
// （照日文教室的同名測試移植；課程現在只有範例課，用 60 課的假課程測規則）
import { describe, expect, it } from 'vitest';
import type { LessonMeta } from '../src/data/types';
import { courseWords, hasActivity, lessonsDone, nextLesson, streak } from '../src/lib/progress';
import { studyDayKey, DAY_MS } from '../src/lib/date';
import type { LessonProgress } from '../src/state';

const at = (ids: number[]): LessonProgress => ({ done: Object.fromEntries(ids.map((i) => [i, 1])), hw: {} });
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const lesson = (id: number): LessonMeta => ({
  id, unit: `第 ${Math.ceil(id / 6)} 單元`, title: `L${id}`, headline: '', summary: '', minutes: 20, goals: [], grammar: [], words: [`w${id}a`, `w${id}b`],
});
const LIST = range(1, 60).map(lesson);
const LAST = 60;

describe('現在上到的課', () => {
  it('照順序上：第一個還沒完成的課；全部完成時沒有', () => {
    expect(nextLesson(at([]), LIST)?.id).toBe(1);
    expect(nextLesson(at(range(1, 12)), LIST)?.id).toBe(13);
    expect(nextLesson(at(range(1, LAST)), LIST)).toBeUndefined();
  });

  it('不照順序完成：從上到最遠的那一課接著上（前面漏按的課不拉回去）', () => {
    // 漏按第 7 課
    expect(nextLesson(at([1, 2, 3, 4, 5, 6, 8, ...range(9, 40)]), LIST)?.id).toBe(41);
    // 學過一點，直接從第 9 課開始
    expect(nextLesson(at([9, 10]), LIST)?.id).toBe(11);
    // 第 20 課改回未完成、後面的課都上了
    expect(nextLesson(at([...range(1, 19), ...range(21, 50)]), LIST)?.id).toBe(51);
    // 改回未完成的是最後上的那一課：回到那一課
    expect(nextLesson(at(range(1, 19)), LIST)?.id).toBe(20);
  });

  it('後面都完成了、只剩前面漏掉的課：回頭指向第一個還沒完成的課', () => {
    expect(nextLesson(at(range(1, LAST).filter((i) => i !== 7)), LIST)?.id).toBe(7);
    expect(nextLesson(at(range(1, LAST).filter((i) => i !== 20)), LIST)?.id).toBe(20);
  });
});

describe('完成幾課、課程教過的單字', () => {
  it('完成幾課只算課程裡有的課（比較新版的網站多的課、壞掉的課號不算）', () => {
    expect(lessonsDone(at([1, 2, 3]), LIST)).toBe(3);
    expect(lessonsDone(at([1, 2, 61, 99]), LIST)).toBe(2);
  });

  it('單字：完成的課加上正在上的那一課，照課的順序', () => {
    expect(courseWords(at([]), LIST)).toEqual(['w1a', 'w1b']);
    expect(courseWords(at([1, 2]), LIST)).toEqual(['w1a', 'w1b', 'w2a', 'w2b', 'w3a', 'w3b']);
    // 直接從第 9 課開始：第 9 課和正在上的第 10 課
    expect(courseWords(at([9]), LIST)).toEqual(['w9a', 'w9b', 'w10a', 'w10b']);
    expect(courseWords(at(range(1, LAST)), LIST)).toHaveLength(120);
  });
});

describe('連續學習天數', () => {
  const NOW = new Date(2026, 9, 13, 12, 0).getTime();
  const key = (daysAgo: number) => studyDayKey(NOW - daysAgo * DAY_MS);

  it('從今天往回數；今天還沒學就從昨天數，斷一天就停', () => {
    expect(streak({ [key(0)]: { review: 1 }, [key(1)]: { lesson: 1 }, [key(2)]: { drill: 2 }, [key(4)]: { review: 9 } }, NOW)).toBe(3);
    expect(streak({ [key(1)]: { review: 1 }, [key(2)]: { review: 1 } }, NOW)).toBe(2);
    expect(streak({ [key(2)]: { review: 1 } }, NOW)).toBe(0);
    expect(streak({}, NOW)).toBe(0);
  });

  it('次數是 0 的那天不算有學習；比較新版的網站記的種類算', () => {
    expect(hasActivity({ [key(0)]: { review: 0 } }, key(0))).toBe(false);
    expect(hasActivity({ [key(0)]: { verbs: 2 } as never }, key(0))).toBe(true);
    expect(hasActivity({ [key(0)]: { verbs: '2' } as never }, key(0))).toBe(false);
    expect(streak({ [key(0)]: { review: 0 }, [key(1)]: { review: 3 } }, NOW)).toBe(1);
  });

  it('凌晨 4 點前還算前一天（學習日從凌晨 4 點開始）', () => {
    const lateNight = new Date(2026, 9, 14, 2, 0).getTime(); // 10/14 凌晨 2 點 → 還是 10/13
    expect(studyDayKey(lateNight)).toBe('2026-10-13');
    expect(streak({ '2026-10-13': { review: 1 }, '2026-10-12': { review: 1 } }, lateNight)).toBe(2);
  });
});
