// 學習紀錄頁的統計（照日文教室的同名測試移植，只留這裡也有的圖表）
import { afterEach, describe, expect, it, vi } from 'vitest';
import { calendar, cardCounts, heatLevel, keyStart, niceMax, retention, studySummary, vocabLearnedSeries, weeklyTotals } from '../src/lib/stats';
import { studyDayKey, DAY_MS } from '../src/lib/date';
import { activityLines, monthLabels } from '../src/components/Charts';
import { DECKS } from '../src/data/content';
import type { CardState } from '../src/lib/srs';
import { activityStore, lessonStore, setLessonDone, type SrsData } from '../src/state';

const NOW = new Date(2026, 9, 13, 12, 0).getTime(); // 2026-10-13（週二）中午
const key = (daysAgo: number) => studyDayKey(NOW - daysAgo * DAY_MS);
const day = (fresh = 0, rev = 0, forgot = 0) => ({ reviews: fresh + rev, fresh, rev, forgot });
const [ID1, ID2, ID3, ID4] = DECKS[0].items.map((it) => it.id);

describe('學習紀錄', () => {
  it('日曆：每欄一週、週日在最上面，最後一欄是這一週，今天以後不算', () => {
    const cal = calendar({ [key(0)]: { review: 25 }, [key(2)]: { drill: 3 } }, NOW, 4);
    expect(cal).toHaveLength(4);
    expect(cal.every((col) => col.length === 7)).toBe(true);
    expect(new Date(cal[3][0].date).getDay()).toBe(0); // 週日
    expect(cal[3][0].key).toBe('2026-10-11');
    const today = cal[3][2];
    expect(today.key).toBe('2026-10-13');
    expect(today.level).toBe(2);
    expect(cal[3][3].future).toBe(true);
    expect(cal[3][0].level).toBe(1); // 10/11 練習題 3 題
  });

  it('日曆的月份：第一欄只露出上個月的尾巴時讓給下個月；提示一種練習一行', () => {
    // 2026-10-13 往前 16 週：第一欄是 6/28–7/4（只露出 6 月的尾巴），7 月從下一欄開始 → 第一個標籤讓給 7 月
    const labels = monthLabels(calendar({}, NOW, 16));
    expect(labels[0]).toEqual({ col: 1, text: '7月' });
    expect(labels.map((l) => l.text)).toEqual(['7月', '8月', '9月', '10月']);
    // 2026-07-21 往前 16 週：第一欄是 4/5–4/11，照常標 4 月
    const t = new Date(2026, 6, 21, 12).getTime();
    expect(monthLabels(calendar({}, t, 16))).toEqual([
      { col: 0, text: '4月' },
      { col: 4, text: '5月' },
      { col: 9, text: '6月' },
      { col: 13, text: '7月' },
    ]);
    // 不認得的種類（比較新版記的）不算進次數，也不另列一行
    const lines = activityLines(calendar({ [key(0)]: { review: 15, drill: 7, lesson: 1, verbs: 4 } as never }, NOW, 1)[0][2]);
    expect(lines.map((l) => l.text)).toEqual(['練習 23 次', '10/13（二）', '單字 15 次', '練習題 7 題', '完成 1 課']);
    expect(activityLines(calendar({}, NOW, 1)[0][2])[0].text).toBe('沒有學習');
  });

  it('深淺分級：沒學、1–9、10–29、30–59、60 以上', () => {
    expect([0, 1, 9, 10, 29, 30, 59, 60, 500].map(heatLevel)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });

  it('學習天數和最長連續天數（中間斷一天就重算；次數是 0 的那天不算）', () => {
    const a = { [key(9)]: { review: 1 }, [key(8)]: { review: 1 }, [key(7)]: { drill: 1 }, [key(5)]: { review: 2 }, [key(4)]: { review: 0 }, [key(1)]: { lesson: 1 }, [key(0)]: { review: 3 } };
    expect(studySummary(a, NOW)).toEqual({ days: 6, longest: 3, first: key(9) });
    expect(studySummary({}, NOW)).toEqual({ days: 0, longest: 0, first: null });
  });

  it('手機時間調快過：記在未來日期的紀錄不算進學習天數和這一週', () => {
    const future = studyDayKey(NOW + 2 * DAY_MS);
    const a = { [key(0)]: { review: 5 }, [future]: { review: 50 } };
    expect(studySummary(a, NOW)).toEqual({ days: 1, longest: 1, first: key(0) });
    expect(weeklyTotals(a, NOW, 4)[3].review).toBe(5);
  });

  it('每週練習量：照週加總，最後一週是這一週', () => {
    const w = weeklyTotals({ [key(0)]: { review: 20, drill: 5 }, [key(3)]: { review: 7 }, [key(9)]: { drill: 4 } }, NOW, 4);
    expect(w).toHaveLength(4);
    expect(w[3]).toMatchObject({ review: 20, drill: 5 }); // 10/11–10/13
    expect(w[2]).toMatchObject({ review: 7, drill: 4 }); // 10/4–10/10
  });

  it('學過的單字：每天的新卡累加到今天', () => {
    const srs: SrsData = { cards: {}, days: { [key(3)]: day(10), [key(1)]: day(5) } };
    expect(vocabLearnedSeries(srs, NOW).map((p) => p.value)).toEqual([10, 10, 15, 15]);
    expect(vocabLearnedSeries({ cards: {}, days: {} }, NOW)).toEqual([]);
  });

  it('曲線一定畫到今天：很早以前的日期（手機時間錯了）不會讓曲線從那天畫起、也不會停在那之後十年', () => {
    const v = vocabLearnedSeries({ cards: {}, days: { '2000-01-01': day(4), [key(1)]: day(5) } }, NOW);
    expect(v.map((p) => p.key)).toEqual([key(1), key(0)]); // 從真正的第一天畫起
    expect(v[v.length - 1]).toMatchObject({ key: key(0), value: 9 }); // 很早的 4 張也算進累計
    // 只有很早的那一筆：從今天畫起，照那一筆的數字
    expect(vocabLearnedSeries({ cards: {}, days: { '2000-01-01': day(4) } }, NOW)).toEqual([expect.objectContaining({ key: key(0), value: 4 })]);
  });

  it('紀錄全都在今天以後（手機時間調快過、跨時區）：曲線是空的，不會出錯', () => {
    expect(vocabLearnedSeries({ cards: {}, days: { [key(-1)]: day(5) } }, NOW)).toEqual([]);
  });

  it('記得的比例：只算最近 30 天的到期複習', () => {
    const srs: SrsData = { cards: {}, days: { [key(0)]: day(0, 10, 1), [key(10)]: day(0, 10, 3), [key(40)]: day(0, 100, 100) } };
    expect(retention(srs, NOW, 30)).toEqual({ rev: 20, forgot: 4, rate: 0.8 });
    expect(retention({ cards: {}, days: {} }, NOW, 30).rate).toBeNull();
  });

  it('學過的單字卡、熟卡：學習中（step ≥ 0）不算熟卡，還沒學（reps 0）不算學過，這個版本不認得的卡不算', () => {
    const c = (p: Partial<CardState>): CardState => ({ due: NOW, ivl: 0, ease: 2.5, reps: 1, lapses: 0, step: -1, last: NOW, ...p });
    expect(cardCounts({ [ID1]: c({ ivl: 30 }), [ID2]: c({ ivl: 3 }), [ID3]: c({ step: 0, ivl: 30 }), [ID4]: c({ reps: 0 }), 'b9-0001': c({ ivl: 30 }) })).toEqual({
      learned: 3,
      mature: 1,
    });
  });

  it('刻度上限取好讀的數字；學習日代號換回時間', () => {
    expect([0, 3, 7, 12, 46, 120, 777].map(niceMax)).toEqual([5, 5, 10, 20, 50, 200, 1000]);
    expect(studyDayKey(keyStart('2026-10-13'))).toBe('2026-10-13');
    expect(new Date(keyStart('2026-10-13')).getHours()).toBe(4);
  });
});

describe('課程完成的日期', () => {
  afterEach(() => {
    vi.useRealTimers();
    for (const st of [activityStore, lessonStore]) st.reset();
  });

  it('課程取消完成再勾回去：沿用第一次完成的日期，學習日曆不重複記', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 10, 9, 0));
    lessonStore.set({ done: {}, hw: {} });
    activityStore.set({});
    setLessonDone(1, true);
    const firstAt = lessonStore.get().done[1];
    expect(activityStore.get()['2026-10-10']?.lesson).toBe(1);
    vi.setSystemTime(new Date(2026, 9, 13, 9, 0));
    setLessonDone(1, true); // 已經完成：不變
    setLessonDone(1, false);
    expect(lessonStore.get().done[1]).toBeUndefined();
    setLessonDone(1, true);
    expect(lessonStore.get().done[1]).toBe(firstAt);
    expect(activityStore.get()['2026-10-13']).toBeUndefined();
    // 存回去再讀出來（備份、重新整理）也記得第一次的日期
    expect(lessonStore.get().first).toEqual({ 1: firstAt });
  });
});
