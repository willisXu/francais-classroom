// 單字複習的牌組：課程某一課的單字不受每天新卡上限限制、找不到的牌組（照日文教室的同名測試移植）
import { describe, expect, it } from 'vitest';
import { DECKS, LESSON_META } from '../src/data/content';
import { buildSession, limitFresh } from '../src/lib/srs';
import { deckExists, deckItemIds, deckTitle, lessonDeckId, missingDeckNote, newCardLimit } from '../src/lib/vocab';

const NOW = new Date(2026, 9, 27, 12).getTime();
const WITH_WORDS = LESSON_META.filter((l) => l.words.length);

describe('課程某一課的單字（lesson-N）', () => {
  it('不受每天新卡上限限制：今天的新卡用完了，也能學這一課的字；其他牌組照每天的上限', () => {
    const deck = `lesson-${WITH_WORDS[0].id}`;
    expect(newCardLimit(deck, 10, 10)).toBe(Infinity);
    expect(newCardLimit(deck, 0, 0)).toBe(Infinity);
    expect(newCardLimit('all', 10, 10)).toBe(0);
    expect(newCardLimit('course', 10, 4)).toBe(6);
    expect(newCardLimit('course', 0, 0)).toBe(0);
    const ids = deckItemIds(deck);
    expect(ids.length).toBeGreaterThan(0);
    const s = buildSession({}, ids, NOW, newCardLimit(deck, 10, 10));
    expect(s.main).toEqual(ids);
    // 另一個分頁也在學新卡時的整理（limitFresh）也照這個上限：一張都不拿掉
    expect(limitFresh(s.main, {}, newCardLimit(deck, 10, 30))).toEqual(ids);
  });

  it('每一課的單字都在課程單字裡（課文列的字一定做得成卡片）', () => {
    const course = new Set(DECKS.find((d) => d.id === 'course')!.items.map((it) => it.id));
    for (const l of LESSON_META) for (const w of l.words) expect(course.has(w), `第 ${l.id} 課的 ${w}`).toBe(true);
  });
});

describe('找不到的牌組', () => {
  it('不存在的課和牌組都算找不到；有的牌組和課都找得到；同一課只有一種網址', () => {
    for (const d of ['all', ...DECKS.map((x) => x.id), ...WITH_WORDS.map((l) => `lesson-${l.id}`)]) expect(deckExists(d), d).toBe(true);
    for (const d of ['lesson-0', 'lesson-01', 'lesson-999', 'lesson-1.0', 'nonexistent', 'lesson-', '']) expect(deckExists(d), d).toBe(false);
    expect(lessonDeckId('lesson-01')).toBeNull();
    expect(lessonDeckId('lesson-12')).toBe(12);
  });

  it('說明：沒有這一課、網址打錯；牌組名稱', () => {
    const last = LESSON_META[LESSON_META.length - 1].id;
    expect(missingDeckNote('lesson-999')).toBe(`沒有第 999 課。課程目前從第 ${LESSON_META[0].id} 課到第 ${last} 課。`);
    expect(missingDeckNote('nonexistent')).toBe('網址可能打錯了。');
    expect(deckTitle('lesson-1')).toBe('第 1 課的單字');
    expect(deckTitle('all')).toBe('全部牌組');
    expect(deckTitle('course')).toBe('課程單字');
  });
});
