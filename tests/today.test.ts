// 首頁「今天的任務」：上課、單字複習（F-01；F-05 第一輪審查照規劃把標題「單字卡」改成「單字複習」），發音、聽寫、冠詞（F-05：有課就有這三種任務，練到每天的題數自動打勾）、動詞（F-03；
// 沒有法文語音時發音、聽寫改成「先下載法文語音」的說明，不擋今天的任務完成）。課數、卡數照 content 算（tools/scale-check.mjs）。
import { describe, expect, it } from 'vitest';
import { ARTICLE_GOAL, DICTATION_GOAL, NO_VOICE_DETAIL, SOUND_GOAL, VERB_GOAL, greeting, todayStatus, todayTasks, type Task } from '../src/lib/today';
import { SEEDS, studyDayKey as seedDayKey } from '../tools/fra-seeds.mjs';
import { studyDayKey } from '../src/lib/date';
import { DECKS, LESSON_META } from '../src/data/content';
import { ROUND_SIZE } from '../src/lib/dictation';
import { ROUND_KINDS } from '../src/lib/articleDrill';
import { ROUND_TENSES } from '../src/lib/verbDrill';
import type { Activity, LessonProgress, SrsData } from '../src/state';

const NOW = new Date(2026, 11, 3, 20, 0).getTime();
const KEY = studyDayKey(NOW);
/** 全部單字卡（課數、卡數照 content 算，不寫死：tools/scale-check.mjs 用 44 課假資料跑） */
const CARDS = DECKS.flatMap((d) => d.items.map((it) => it.id));
const empty = { activity: {}, lessons: { done: {}, hw: {} }, srs: { cards: {}, days: {} }, newPerDay: 10, reviewPerDay: 100, now: NOW };
const ids = (tasks: Task[]) => tasks.map((t) => t.id);
const find = (tasks: Task[], id: Task['id']) => tasks.find((t) => t.id === id);
/** 課都上完（昨天）、全部卡片 5 天後才到期、沒有新卡：上課、單字卡兩種任務都不列 */
const allDone = () => {
  const done = Object.fromEntries(LESSON_META.map((l) => [l.id, NOW - 86_400_000]));
  const cards = Object.fromEntries(CARDS.map((id) => [id, { due: NOW + 5 * 86_400_000, ivl: 6, ease: 2.5, reps: 3, lapses: 0, step: -1, last: NOW - 86_400_000 }]));
  return { ...empty, lessons: { done, hw: {} }, srs: { cards, days: {} } };
};
/** 今天練夠了發音、聽寫、冠詞、動詞 */
const practiced = { sound: SOUND_GOAL, dictation: DICTATION_GOAL, article: ARTICLE_GOAL, verb: VERB_GOAL };

describe('今天的任務', () => {
  it('第一次打開：上第 1 課、學新卡，加上發音、聽寫、冠詞、動詞（有課就有這四種）', () => {
    const tasks = todayTasks(empty);
    expect(ids(tasks)).toEqual(['lesson', 'vocab', 'sounds', 'dictation', 'articles', 'verbs']);
    expect(tasks[0]).toMatchObject({ title: `上第 1 課：${LESSON_META[0].title}`, to: '/lessons/1', done: false });
    expect(tasks[1]).toMatchObject({ title: '單字複習', done: false, action: '學新卡', to: '/review/all' });
    expect(tasks[1].detail).toBe(`還有 ${Math.min(10, CARDS.length)} 張新卡`);
    expect(find(tasks, 'sounds')).toMatchObject({ title: '發音', to: '/sounds', done: false, action: '去練發音' });
    expect(find(tasks, 'dictation')).toMatchObject({ title: '聽寫', to: '/dictation', done: false, action: '去聽寫' });
    expect(find(tasks, 'articles')).toMatchObject({ title: '冠詞', to: '/articles', done: false, action: '去練冠詞' });
    expect(find(tasks, 'verbs')).toMatchObject({ title: '動詞', to: '/verbs', done: false, action: '去練動詞' });
    expect(tasks.some((t) => t.skip)).toBe(false);
  });

  it(`練到題數就自動打勾：對比練習 ${SOUND_GOAL} 題（sound）、聽寫 ${DICTATION_GOAL} 句（dictation）、冠詞 ${ARTICLE_GOAL} 題（article）、動詞 ${VERB_GOAL} 題（verb）；課文練習題、比較新版才有的種類不算`, () => {
    const part = todayTasks({ ...empty, activity: { [KEY]: { sound: 2, dictation: 1, article: 4, verb: 6, drill: 30, futur: 9 } as Activity[string] } });
    expect(find(part, 'sounds')).toMatchObject({ done: false, detail: `今天練了 2 題，再 ${SOUND_GOAL - 2} 題` });
    expect(find(part, 'dictation')).toMatchObject({ done: false, detail: `今天聽寫了 1 句，再 ${DICTATION_GOAL - 1} 句` });
    expect(find(part, 'articles')).toMatchObject({ done: false, detail: `今天練了 4 題，再 ${ARTICLE_GOAL - 4} 題` });
    expect(find(part, 'verbs')).toMatchObject({ done: false, detail: `今天練了 6 題，再 ${VERB_GOAL - 6} 題` });
    const full = todayTasks({ ...empty, activity: { [KEY]: { ...practiced, article: ARTICLE_GOAL + 3 } } });
    expect(find(full, 'sounds')).toMatchObject({ done: true });
    expect(find(full, 'dictation')).toMatchObject({ done: true, detail: `今天聽寫了 ${DICTATION_GOAL} 句，完成了` });
    expect(find(full, 'articles')).toMatchObject({ done: true, detail: `今天練了 ${ARTICLE_GOAL + 3} 題，完成了` });
    expect(find(full, 'verbs')).toMatchObject({ done: true, detail: `今天練了 ${VERB_GOAL} 題，完成了` });
    // 課文練習題（drill）不算在這四項；聽寫記在 dictation，不算進發音
    const drillOnly = todayTasks({ ...empty, activity: { [KEY]: { drill: 50, dictation: 9 } } });
    expect(find(drillOnly, 'sounds')?.done).toBe(false);
    expect(find(drillOnly, 'articles')?.done).toBe(false);
    expect(find(drillOnly, 'verbs')?.done).toBe(false);
  });

  it('每天的題數和練習一輪的題數一樣：聽寫一輪 5 句、冠詞一輪 12 題、動詞一輪 10 題', () => {
    expect(DICTATION_GOAL).toBe(ROUND_SIZE);
    expect(ARTICLE_GOAL).toBe(ROUND_KINDS.length);
    expect(VERB_GOAL).toBe(ROUND_TENSES.length);
  });

  it('種子 a1-done：課全部上完（最後一課今天上）、有到期的卡 → 上課（打勾）、單字複習、發音、聽寫、冠詞、動詞', () => {
    const seed = SEEDS['a1-done'](NOW) as { 'fra.lessons': LessonProgress; 'fra.srs': SrsData; 'fra.activity': Activity };
    expect(Object.keys(seed['fra.lessons'].done).map(Number).sort((a, b) => a - b)).toEqual(LESSON_META.map((l) => l.id));
    expect(Object.values(seed['fra.srs'].cards).filter((c) => c.due <= NOW).length).toBeGreaterThan(0);
    const tasks = todayTasks({ ...empty, lessons: seed['fra.lessons'], srs: seed['fra.srs'], activity: seed['fra.activity'] });
    expect(ids(tasks)).toEqual(['lesson', 'vocab', 'sounds', 'dictation', 'articles', 'verbs']);
    expect(find(tasks, 'lesson')).toMatchObject({ title: '上課', done: true, detail: '今天完成了 1 課' });
    expect(find(tasks, 'vocab')).toMatchObject({ title: '單字複習', done: false, action: '開始複習' });
    expect(todayStatus(tasks, LESSON_META.length)).toBe('todo');
  });

  it('種子用的學習日和網站一樣（凌晨 4 點換日）', () => {
    for (const t of [NOW, new Date(2026, 11, 4, 3, 59).getTime(), new Date(2026, 11, 4, 4, 0).getTime(), new Date(2026, 0, 1, 0, 30).getTime()])
      expect(seedDayKey(t), new Date(t).toString()).toBe(studyDayKey(t));
  });

  it('今天完成了一課就打勾；全部課都上完、今天也沒上課時不列上課', () => {
    const done = Object.fromEntries(LESSON_META.map((l) => [l.id, NOW]));
    const t1 = todayTasks({ ...empty, lessons: { done, hw: {} }, activity: { [KEY]: { lesson: 1 } } });
    expect(find(t1, 'lesson')).toMatchObject({ done: true, detail: '今天完成了 1 課' });
    const t2 = todayTasks({ ...empty, lessons: { done, hw: {} } });
    expect(find(t2, 'lesson')).toBeUndefined();
  });

  it('今天的新卡學完（學到每天的上限，或卡片都學過了）、沒有到期的卡：單字卡打勾', () => {
    const seen = CARDS.slice(0, 10);
    const n = seen.length;
    const cards = Object.fromEntries(seen.map((id) => [id, { due: NOW + 86_400_000, ivl: 1, ease: 2.5, reps: 1, lapses: 0, step: -1, last: NOW }]));
    const t = todayTasks({ ...empty, srs: { cards, days: { [KEY]: { reviews: n, fresh: n, rev: 0, forgot: 0 } } }, activity: { [KEY]: { review: n } } });
    expect(find(t, 'vocab')).toMatchObject({ done: true, detail: `今天複習了 ${n} 次，都完成了` });
  });
});

describe('沒有法文語音時不會卡住', () => {
  it('沒有法文語音：發音、聽寫說明「先下載法文語音」、標成跳過（不擋完成），冠詞、動詞照常；按鈕帶到有下載步驟的頁面', () => {
    const tasks = todayTasks({ ...empty, voice: 'no-french' });
    for (const id of ['sounds', 'dictation'] as const) {
      const t = find(tasks, id)!;
      expect(t, id).toMatchObject({ done: false, skip: true, detail: NO_VOICE_DETAIL['no-french'], action: '下載的步驟' });
      expect(t.detail).toMatch(/^先下載法文語音/);
    }
    expect(find(tasks, 'sounds')?.to).toBe('/sounds');
    expect(find(tasks, 'dictation')?.to).toBe('/dictation');
    expect(find(tasks, 'articles')).toMatchObject({ done: false });
    expect(find(tasks, 'articles')?.skip).toBeUndefined();
    expect(find(tasks, 'verbs')).toMatchObject({ done: false });
    expect(find(tasks, 'verbs')?.skip).toBeUndefined();
    // 瀏覽器不能發音：一樣不擋，說明換個瀏覽器
    expect(find(todayTasks({ ...empty, voice: 'unsupported' }), 'sounds')).toMatchObject({ skip: true, detail: NO_VOICE_DETAIL.unsupported });
  });

  it('課都上完、卡片沒到期、今天冠詞、動詞練完、沒有法文語音：今天的任務都完成了（發音、聽寫不會讓今天永遠做不完）', () => {
    const base = { ...allDone(), activity: { [KEY]: { article: ARTICLE_GOAL, verb: VERB_GOAL } } };
    const tasks = todayTasks({ ...base, voice: 'no-french' });
    expect(ids(tasks)).toEqual(['sounds', 'dictation', 'articles', 'verbs']);
    expect(todayStatus(tasks, LESSON_META.length)).toBe('done');
    // 有語音時發音、聽寫還沒練：還沒完成
    expect(todayStatus(todayTasks(base), LESSON_META.length)).toBe('todo');
    // 冠詞、動詞也還沒練：沒有語音照樣是還沒完成
    expect(todayStatus(todayTasks({ ...allDone(), voice: 'no-french' }), LESSON_META.length)).toBe('todo');
  });

  it('今天有語音的時候練完了（之後語音不見）：照樣打勾，不改成跳過', () => {
    const tasks = todayTasks({ ...empty, activity: { [KEY]: practiced }, voice: 'no-french' });
    expect(find(tasks, 'sounds')).toMatchObject({ done: true });
    expect(find(tasks, 'sounds')?.skip).toBeUndefined();
  });
});

describe('首頁「今天的任務」那一區的樣子', () => {
  // F-01 第一次驗收（dc8c86d）：任務是空的時候首頁寫「課程還沒有內容。」；畫面見 tests/render-smoke.test.ts 的「首頁『今天的任務』」
  it('一課都沒有：發音、聽寫、冠詞、動詞不列，任務是空的 →「課程還沒有內容」（只有這種時候）', () => {
    const tasks = todayTasks({ ...empty, list: [] });
    expect(tasks.filter((t) => ['sounds', 'dictation', 'articles', 'verbs'].includes(t.id))).toEqual([]);
    expect(todayStatus(tasks.filter((t) => t.id !== 'vocab'), 0)).toBe('no-course');
  });

  it('空任務時的完成狀態照舊（F-01）：課程有內容、任務是空的算今天都完成了；課都上完、卡片沒到期、今天也練完了：完成', () => {
    expect(todayStatus([], LESSON_META.length || 1)).toBe('done');
    const tasks = todayTasks({ ...allDone(), activity: { [KEY]: practiced } });
    expect(ids(tasks)).toEqual(['sounds', 'dictation', 'articles', 'verbs']);
    expect(todayStatus(tasks, LESSON_META.length)).toBe('done');
  });

  it('只有一課都沒有時才是「課程還沒有內容」；任務都打勾（或跳過）是完成；還有沒做完的是 todo', () => {
    expect(todayStatus([], 0)).toBe('no-course');
    const task = { id: 'vocab' as const, title: '單字複習', detail: '', to: '/review/all', action: '開始複習' };
    expect(todayStatus([{ ...task, done: false }], 0)).toBe('no-course');
    expect(todayStatus([{ ...task, done: true }], 3)).toBe('done');
    expect(todayStatus([{ ...task, done: true }, { ...task, id: 'lesson', done: false }], 3)).toBe('todo');
    expect(todayStatus([{ ...task, done: true }, { ...task, id: 'sounds', done: false, skip: true }], 3)).toBe('done');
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
