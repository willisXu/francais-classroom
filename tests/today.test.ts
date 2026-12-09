// 首頁「今天的任務」：上課、發音、冠詞、單字卡（動詞等 I-03）
import { describe, expect, it } from 'vitest';
import { ARTICLE_GOAL, SOUND_GOAL, greeting, todayTasks } from '../src/lib/today';
import { SEEDS } from '../tools/fra-seeds.mjs';
import { studyDayKey } from '../src/lib/date';
import { LESSON_META } from '../src/data/content';

const NOW = new Date(2026, 11, 3, 20, 0).getTime();
const empty = { activity: {}, lessons: { done: {}, hw: {} }, srs: { cards: {}, days: {} }, newPerDay: 10, reviewPerDay: 100, now: NOW };

describe('今天的任務', () => {
  it('第一次打開：上第 1 課、練發音、練冠詞、學新卡', () => {
    const tasks = todayTasks(empty);
    expect(tasks.map((t) => t.id)).toEqual(['lesson', 'sounds', 'articles', 'vocab']);
    expect(tasks[0]).toMatchObject({ title: `上第 1 課：${LESSON_META[0].title}`, to: '/lessons/1', done: false });
    expect(tasks[1]).toMatchObject({ title: '發音', to: '/sounds', done: false });
    expect(tasks[2]).toMatchObject({ title: '冠詞', to: '/articles', done: false });
    expect(tasks[3]).toMatchObject({ done: false, action: '學新卡', to: '/review/all' });
    expect(tasks[3].detail).toBe(`還有 ${Math.min(10, LESSON_META[0].words.length)} 張新卡`);
  });

  it(`發音練到 ${SOUND_GOAL} 題、冠詞練到 ${ARTICLE_GOAL} 題就打勾；課文練習題不算在這兩項`, () => {
    const key = studyDayKey(NOW);
    const part = todayTasks({ ...empty, activity: { [key]: { sound: 2, article: 4, drill: 30 } } });
    expect(part.find((t) => t.id === 'sounds')).toMatchObject({ done: false, detail: `今天練了 2 題，再 ${SOUND_GOAL - 2} 題` });
    expect(part.find((t) => t.id === 'articles')).toMatchObject({ done: false, detail: `今天練了 4 題，再 ${ARTICLE_GOAL - 4} 題` });
    const full = todayTasks({ ...empty, activity: { [key]: { sound: SOUND_GOAL, article: ARTICLE_GOAL + 3 } } });
    expect(full.find((t) => t.id === 'sounds')).toMatchObject({ done: true });
    expect(full.find((t) => t.id === 'articles')).toMatchObject({ done: true, detail: `今天練了 ${ARTICLE_GOAL + 3} 題，完成了` });
  });

  it('種子 a1-done：現有的課全部上完、有到期的卡 → 首頁是發音、冠詞、單字複習三種任務', () => {
    const seed = SEEDS['a1-done'](NOW) as { 'fra.lessons': { done: Record<string, number>; hw: Record<string, boolean> }; 'fra.srs': { cards: Record<string, never>; days: Record<string, never> } };
    expect(Object.keys(seed['fra.lessons'].done).map(Number).sort((a, b) => a - b)).toEqual(LESSON_META.map((l) => l.id));
    const tasks = todayTasks({ ...empty, lessons: seed['fra.lessons'], srs: seed['fra.srs'] });
    expect(tasks.map((t) => t.id)).toEqual(['sounds', 'articles', 'vocab']);
    expect(tasks.find((t) => t.id === 'vocab')?.done).toBe(false);
  });

  it('今天完成了一課就打勾；全部課都上完、今天也沒上課時不列上課', () => {
    const key = studyDayKey(NOW);
    const done = Object.fromEntries(LESSON_META.map((l) => [l.id, NOW]));
    const t1 = todayTasks({ ...empty, lessons: { done, hw: {} }, activity: { [key]: { lesson: 1 } } });
    expect(t1.find((t) => t.id === 'lesson')).toMatchObject({ done: true, detail: '今天完成了 1 課' });
    const t2 = todayTasks({ ...empty, lessons: { done, hw: {} } });
    expect(t2.find((t) => t.id === 'lesson')).toBeUndefined();
  });

  it('今天的新卡學完、沒有到期的卡：單字卡打勾', () => {
    const key = studyDayKey(NOW);
    const cards = Object.fromEntries(LESSON_META.flatMap((l) => l.words).map((id) => [id, { due: NOW + 86_400_000, ivl: 1, ease: 2.5, reps: 1, lapses: 0, step: -1, last: NOW }]));
    const t = todayTasks({ ...empty, srs: { cards, days: { [key]: { reviews: 6, fresh: 6, rev: 0, forgot: 0 } } }, activity: { [key]: { review: 6 } } });
    expect(t.find((x) => x.id === 'vocab')).toMatchObject({ done: true, detail: '今天複習了 6 次，都完成了' });
  });
});

describe('首頁的問候', () => {
  it('凌晨 4 點到傍晚 6 點前 Bonjour，之後到半夜都是 Bonsoir（Bonne nuit 不拿來打招呼）', () => {
    const at = (h: number, m = 0) => new Date(2026, 10, 11, h, m).getTime();
    expect([4, 9, 12, 17].map((h) => greeting(at(h)))).toEqual(['Bonjour !', 'Bonjour !', 'Bonjour !', 'Bonjour !']);
    expect(greeting(at(17, 59))).toBe('Bonjour !');
    expect([18, 19, 23, 0, 3].map((h) => greeting(at(h)))).toEqual(['Bonsoir !', 'Bonsoir !', 'Bonsoir !', 'Bonsoir !', 'Bonsoir !']);
  });
});
