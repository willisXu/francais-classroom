// 舊版的網站（快取的離線版、還開著沒重新整理的分頁）讀到新版寫的紀錄：
// 只修正認得、但格式不對的欄位，不認得的欄位存回去還在；備份匯出再匯入完全一樣
// （照日文教室的同名測試移植，只留這裡也有的紀錄）
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeStorage, type FakeStorage } from './fakeStorage';
import {
  activityStore, clearVocabMiss, exportBackup, importBackup, lastExportStore, lessonStore, logActivity, missStore, recordVocabMiss,
  resetAllProgress, saveCard, setHomework, setLessonDone, settingsStore, srsStore, updateSettings,
} from '../src/state';
import { dayActivity, studySummary } from '../src/lib/stats';
import { streak } from '../src/lib/progress';
import { review, type CardState } from '../src/lib/srs';

const NOW = new Date(2026, 10, 11, 21, 0).getTime();
let ls: FakeStorage;
const stored = (key: string) => JSON.parse(ls.getItem(key) ?? 'null');
const card = (patch: Partial<CardState> = {}): CardState => ({ due: NOW - 3600_000, ivl: 3, ease: 2.5, reps: 2, lapses: 0, step: -1, last: NOW - 3 * 86_400_000, ...patch });

beforeEach(() => {
  ls = fakeStorage();
  vi.stubGlobal('localStorage', ls);
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterEach(() => {
  // 還在用測試的 localStorage 時清掉：每一類紀錄都回到「沒有存過」，不影響別的測試檔
  resetAllProgress();
  settingsStore.reset();
  lastExportStore.reset();
  vi.useRealTimers();
});

describe('不認得的欄位存回去還在', () => {
  it('每日活動：新版的練習種類，舊版複習一張卡、完成一課之後還在；合計只算認得的種類', () => {
    activityStore.load({ '2026-11-09': { verbs: 4 }, '2026-11-10': { review: 20 }, '2026-11-11': { drill: 12, verbs: 3 } });
    logActivity('review');
    setLessonDone(4, true);
    expect(stored('fra.activity')).toEqual({
      '2026-11-09': { verbs: 4 },
      '2026-11-10': { review: 20 },
      '2026-11-11': { drill: 12, verbs: 3, review: 1, lesson: 1 },
    });
    expect(dayActivity(activityStore.get(), '2026-11-11')).toMatchObject({ drill: 12, review: 1, lesson: 1, total: 14 });
    // 只有新版種類的那一天也算有學習：連續天數、學習天數都算進去
    expect(streak(activityStore.get(), NOW)).toBe(3);
    expect(studySummary(activityStore.get(), NOW).days).toBe(3);
  });

  it('每日活動：認得的種類不是數字就拿掉，不認得的照樣留著；日期不對、整天不是物件的不收', () => {
    activityStore.load({ '2026-11-11': { review: 'x', drill: 3, lesson: null, verbs: 'y' }, 'bad-key': { review: 1 }, '2026-11-10': 5 });
    expect(activityStore.get()).toEqual({ '2026-11-11': { drill: 3, verbs: 'y' } });
    expect(dayActivity(activityStore.get(), '2026-11-11').total).toBe(3);
  });

  it('設定：新版的設定改了別的設定之後還在；認得的設定格式不對時用預設值', () => {
    settingsStore.load({ theme: 'neon', slow: true, newPerDay: 99, remindAt: '25:00', accent: 'roma', voices: { a: 1 } });
    expect(settingsStore.get()).toMatchObject({ theme: 'system', slow: true, newPerDay: 50, reviewPerDay: 100, remindAt: '20:30' });
    updateSettings({ showTranslation: false });
    expect(stored('fra.settings')).toMatchObject({ accent: 'roma', voices: { a: 1 }, showTranslation: false, slow: true, theme: 'system' });
  });

  it('單字卡：卡片多記的值、整份多的欄位、每天的作答紀錄多記的值，評分之後都還在', () => {
    srsStore.load({
      cards: { 'a1-0001': { ...card(), stab: 4.2 }, 'b9-0001': { ...card(), stab: 1 } },
      days: { '2026-11-11': { reviews: 1, fresh: 0, rev: 1, forgot: 0, secs: 40 } },
      fsrs: { w: [1, 2] },
    });
    const c = srsStore.get().cards['a1-0001'];
    saveCard('a1-0001', review(c, 'good', NOW, 'a1-0001'), false, { due: true, forgot: false });
    saveCard('a1-0002', review(card({ reps: 0, step: 0, ivl: 0 }), 'good', NOW, 'a1-0002'), true);
    const s = stored('fra.srs');
    expect(s.fsrs).toEqual({ w: [1, 2] });
    expect(s.cards['a1-0001']).toMatchObject({ stab: 4.2, reps: 3 });
    expect(s.cards['b9-0001'].stab).toBe(1);
    expect(s.days['2026-11-11']).toEqual({ reviews: 3, fresh: 1, rev: 2, forgot: 0, secs: 40 });
  });

  it('課程：多的欄位、作業、第一次完成的日期，完成一課、勾作業之後都還在；壞掉的 first 拿掉', () => {
    lessonStore.load({ done: { 1: 100, 2: 200 }, hw: { '1:0': true }, first: { 3: 300 }, notes: { 1: '複習' } });
    setLessonDone(4, true);
    setHomework('4:1', true);
    expect(stored('fra.lessons')).toEqual({ done: { 1: 100, 2: 200, 4: NOW }, hw: { '1:0': true, '4:1': true }, first: { 3: 300 }, notes: { 1: '複習' } });
    lessonStore.load({ done: { 1: 5, abc: 6, '01': 7 }, hw: { x: 'yes' }, first: { 0: 1 } });
    expect(lessonStore.get()).toEqual({ done: { 1: 5 }, hw: {} });
  });

  it('錯題本：多記的值留著', () => {
    missStore.load({ 'a1-0001': { n: 1, t: 1, ok: 0, src: 'quiz' } });
    recordVocabMiss('a1-0001');
    clearVocabMiss('a1-0001');
    expect(stored('fra.misses')['a1-0001']).toMatchObject({ n: 2, ok: NOW, src: 'quiz' });
  });

  it('手改過的備份裡的 __proto__ 只是一般的 key，不會改到物件的原型', () => {
    srsStore.load(JSON.parse('{"cards":{"__proto__":{"due":1,"reps":5}},"days":{}}'));
    missStore.load(JSON.parse('{"__proto__":{"n":1}}'));
    lessonStore.load(JSON.parse('{"done":{},"hw":{"__proto__":true}}'));
    expect(Object.getPrototypeOf(srsStore.get().cards)).toBe(Object.prototype);
    expect(Object.getPrototypeOf(missStore.get())).toBe(Object.prototype);
    expect(Object.getPrototypeOf(lessonStore.get().hw)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).due).toBeUndefined();
  });
});

describe('備份：匯出再匯入完全一樣', () => {
  it('每一類紀錄（含不認得的欄位）匯出 → 全部清除 → 匯入，內容和順序都一樣', () => {
    settingsStore.load({ theme: 'dark', reviewPerDay: 50, futureThing: 1 });
    lessonStore.load({ done: { 1: 100, 57: 200 }, hw: { '1:0': true }, first: { 2: 50 }, notes: {} });
    srsStore.load({ cards: { 'a1-0001': { ...card(), stab: 2 } }, days: { '2026-11-10': { reviews: 2, fresh: 1, rev: 1, forgot: 0, secs: 3 } }, fsrs: {} });
    missStore.load({ 'a1-0001': { n: 1, t: 1, ok: 0, src: 'x' } });
    activityStore.load({ '2026-11-10': { review: 3, verbs: 2 } });
    const a = JSON.parse(exportBackup());
    resetAllProgress();
    settingsStore.reset();
    expect(importBackup(JSON.stringify(a))).toBe(5);
    const b = JSON.parse(exportBackup());
    expect(JSON.stringify(b.data)).toBe(JSON.stringify(a.data));
    // 瀏覽器裡存的也一樣
    for (const [key, value] of Object.entries(a.data)) expect(stored(key)).toEqual(value);
  });

  it('舊版的備份、以前的紀錄沒有「每天最多複習」：用預設的 100 張；「不限」是 0', () => {
    importBackup(JSON.stringify({ app: 'francais-classroom', version: 1, data: { 'fra.settings': { theme: 'dark', newPerDay: 15 } } }));
    expect(settingsStore.get()).toMatchObject({ theme: 'dark', newPerDay: 15, reviewPerDay: 100 });
    settingsStore.load({ reviewPerDay: 0 });
    expect(settingsStore.get().reviewPerDay).toBe(0);
    for (const bad of [-1, 'x', null]) {
      settingsStore.load({ reviewPerDay: bad });
      expect(settingsStore.get().reviewPerDay).toBe(100);
    }
  });

  it('別的網站的備份（同一個網域的其他教室）不收：什麼都不改', () => {
    lessonStore.load({ done: { 1: 100 }, hw: {} });
    expect(() => importBackup(JSON.stringify({ app: 'other-classroom', version: 1, data: { 'fra.lessons': { done: {}, hw: {} } } }))).toThrow(
      '這個檔案不是法文自學教室的備份',
    );
    expect(lessonStore.get().done).toEqual({ 1: 100 });
  });
});
