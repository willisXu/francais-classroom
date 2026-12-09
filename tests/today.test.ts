// 首頁「今天的任務」：F-01 只有上課、單字卡（發音、冠詞、聽寫、動詞由之後的卡加回來）
import { describe, expect, it } from 'vitest';
import { greeting, todayStatus, todayTasks } from '../src/lib/today';
import { SEEDS } from '../tools/fra-seeds.mjs';
import { studyDayKey } from '../src/lib/date';
import { DECKS, LESSON_META } from '../src/data/content';
import type { SrsData } from '../src/state';

const NOW = new Date(2026, 11, 3, 20, 0).getTime();
/** 全部單字卡（課數、卡數照 content 算，不寫死：tools/scale-check.mjs 用 44 課假資料跑） */
const CARDS = DECKS.flatMap((d) => d.items.map((it) => it.id));
const empty = { activity: {}, lessons: { done: {}, hw: {} }, srs: { cards: {}, days: {} }, newPerDay: 10, reviewPerDay: 100, now: NOW };

describe('今天的任務', () => {
  it('第一次打開：上第 1 課、學新卡（只有這兩種任務）', () => {
    const tasks = todayTasks(empty);
    expect(tasks.map((t) => t.id)).toEqual(['lesson', 'vocab']);
    expect(tasks[0]).toMatchObject({ title: `上第 1 課：${LESSON_META[0].title}`, to: '/lessons/1', done: false });
    expect(tasks[1]).toMatchObject({ done: false, action: '學新卡', to: '/review/all' });
    expect(tasks[1].detail).toBe(`還有 ${Math.min(10, CARDS.length)} 張新卡`);
  });

  it('課文練習題、比較新版才有的練習種類，不會多出任務也不會讓任務打勾', () => {
    const key = studyDayKey(NOW);
    const tasks = todayTasks({ ...empty, activity: { [key]: { drill: 30, sound: 9, article: 12 } as Record<string, number> } });
    expect(tasks.map((t) => t.id)).toEqual(['lesson', 'vocab']);
    expect(tasks.every((t) => !t.done)).toBe(true);
  });

  it('種子 a1-done：content 裡現有的課全部上完、有到期的卡 → 首頁只剩單字複習，還沒完成', () => {
    const seed = SEEDS['a1-done'](NOW) as { 'fra.lessons': { done: Record<string, number>; hw: Record<string, boolean> }; 'fra.srs': SrsData };
    expect(Object.keys(seed['fra.lessons'].done).map(Number).sort((a, b) => a - b)).toEqual(LESSON_META.map((l) => l.id));
    const due = Object.values(seed['fra.srs'].cards).filter((c) => c.due <= NOW);
    expect(due.length).toBeGreaterThan(0);
    const tasks = todayTasks({ ...empty, lessons: seed['fra.lessons'], srs: seed['fra.srs'] });
    expect(tasks.map((t) => t.id)).toEqual(['vocab']);
    expect(tasks[0]).toMatchObject({ done: false, action: '開始複習' });
  });

  it('今天完成了一課就打勾；全部課都上完、今天也沒上課時不列上課', () => {
    const key = studyDayKey(NOW);
    const done = Object.fromEntries(LESSON_META.map((l) => [l.id, NOW]));
    const t1 = todayTasks({ ...empty, lessons: { done, hw: {} }, activity: { [key]: { lesson: 1 } } });
    expect(t1.find((t) => t.id === 'lesson')).toMatchObject({ done: true, detail: '今天完成了 1 課' });
    const t2 = todayTasks({ ...empty, lessons: { done, hw: {} } });
    expect(t2.find((t) => t.id === 'lesson')).toBeUndefined();
  });

  it('今天的新卡學完（學到每天的上限，或卡片都學過了）、沒有到期的卡：單字卡打勾', () => {
    const key = studyDayKey(NOW);
    const seen = CARDS.slice(0, 10);
    const n = seen.length;
    const cards = Object.fromEntries(seen.map((id) => [id, { due: NOW + 86_400_000, ivl: 1, ease: 2.5, reps: 1, lapses: 0, step: -1, last: NOW }]));
    const t = todayTasks({ ...empty, srs: { cards, days: { [key]: { reviews: n, fresh: n, rev: 0, forgot: 0 } } }, activity: { [key]: { review: n } } });
    expect(t.find((x) => x.id === 'vocab')).toMatchObject({ done: true, detail: `今天複習了 ${n} 次，都完成了` });
  });
});

describe('首頁「今天的任務」那一區的樣子', () => {
  // F-01 第一次驗收（dc8c86d）：任務是空的時候首頁寫「課程還沒有內容。」；畫面見 tests/render-smoke.test.ts 的「首頁『今天的任務』」
  it('課都上完、卡片 5 天後才到期、沒有新卡：任務是空的，算今天都完成了（不是課程沒有內容）', () => {
    const done = Object.fromEntries(LESSON_META.map((l) => [l.id, NOW - 86_400_000]));
    const ids = DECKS.flatMap((d) => d.items.map((it) => it.id));
    const cards = Object.fromEntries(ids.map((id) => [id, { due: NOW + 5 * 86_400_000, ivl: 6, ease: 2.5, reps: 3, lapses: 0, step: -1, last: NOW - 86_400_000 }]));
    const tasks = todayTasks({ ...empty, lessons: { done, hw: {} }, srs: { cards, days: {} } });
    expect(tasks).toEqual([]);
    expect(todayStatus(tasks, LESSON_META.length)).toBe('done');
  });

  it('只有一課都沒有時才是「課程還沒有內容」；任務都打勾是完成；還有沒做完的是 todo', () => {
    expect(todayStatus([], 0)).toBe('no-course');
    const task = { id: 'vocab' as const, title: '單字卡', detail: '', to: '/review/all', action: '開始複習' };
    expect(todayStatus([{ ...task, done: false }], 0)).toBe('no-course');
    expect(todayStatus([{ ...task, done: true }], 3)).toBe('done');
    expect(todayStatus([{ ...task, done: true }, { ...task, id: 'lesson', done: false }], 3)).toBe('todo');
    expect(todayStatus(todayTasks(empty), LESSON_META.length)).toBe('todo');
  });
});

describe('首頁的問候', () => {
  it('凌晨 4 點到傍晚 6 點前 Bonjour !，之後到半夜都是 Bonsoir !（! 前面空一格；Bonne nuit 不拿來打招呼）', () => {
    const at = (h: number, m = 0) => new Date(2026, 10, 11, h, m).getTime();
    expect([4, 9, 12, 17].map((h) => greeting(at(h)))).toEqual(['Bonjour !', 'Bonjour !', 'Bonjour !', 'Bonjour !']);
    expect(greeting(at(17, 59))).toBe('Bonjour !');
    expect([18, 19, 23, 0, 3].map((h) => greeting(at(h)))).toEqual(['Bonsoir !', 'Bonsoir !', 'Bonsoir !', 'Bonsoir !', 'Bonsoir !']);
  });
});
