// fra 稽核用的瀏覽器狀態（寫進 localStorage 的學習紀錄）。功能地圖的 seeds 欄位指定每個網址要用哪幾種。
// 值會先 JSON.stringify 再存，和 src/state/store.ts 的 createStore 存的格式一樣。鍵一律 fra. 開頭。
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readLessonMetas } from '../scripts/fra-content.mjs';

const DAY = 86_400_000;
const VOCAB_DIR = fileURLToPath(new URL('../content/vocab/', import.meta.url));
const SOUNDS = fileURLToPath(new URL('../src/data/sounds.json', import.meta.url));

/** content/vocab 裡全部的卡片 id */
function cardIds() {
  return readdirSync(VOCAB_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .flatMap((f) => JSON.parse(readFileSync(join(VOCAB_DIR, f), 'utf8')).items.map((it) => it.id));
}

/** 學習日的代號（和 src/lib/date.ts 的 studyDayKey 一樣：凌晨 4 點換日，照這台電腦的時區；tests/today.test.ts 比對兩邊） */
export function studyDayKey(ts) {
  const d = new Date(ts);
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 4, 0, 0, 0);
  if (d.getTime() < s.getTime()) s.setDate(s.getDate() - 1);
  const pad = (n) => String(n).padStart(2, '0');
  return `${s.getFullYear()}-${pad(s.getMonth() + 1)}-${pad(s.getDate())}`;
}

/** 每張卡都學過、而且今天到期（複習頁、首頁的「到期」才有東西可以看） */
function dueCards(now) {
  const cards = {};
  for (const id of cardIds()) cards[id] = { due: now - DAY, ivl: 3, ease: 2.5, reps: 3, lapses: 0, step: -1, last: now - 4 * DAY };
  return { cards, days: {} };
}

export const SEEDS = {
  /** 第一次打開網站：沒有任何紀錄 */
  fresh: () => ({}),
  /**
   * content 裡現有的課全部上完（最後一課是今天上完的），而且有到期的單字卡（每張都學過、今天到期）：
   * 首頁的今天的任務有上課（打勾）、單字複習、發音、聽寫、冠詞（F-05），課程列表全部打勾
   */
  'a1-done': (now) => {
    const done = {};
    const metas = readLessonMetas();
    metas.forEach(({ meta }, i) => {
      done[meta.id] = now - (metas.length - 1 - i) * DAY;
    });
    const out = { 'fra.lessons': { done, hw: {} }, 'fra.srs': dueCards(now) };
    return metas.length ? { ...out, 'fra.activity': { [studyDayKey(now)]: { lesson: 1 } } } : out;
  },
  /** 只有到期的單字卡（還沒上完課） */
  'due-cards': (now) => ({ 'fra.srs': dueCards(now) }),
  /**
   * 發音表的對比練習每一組都聽錯過（錯題本有「聽錯的音」，鍵和 src/state 的 recordSoundMiss 一樣是 sound:組的 id），發音表不顯示 IPA：
   * 稽核量得到錯題本的例字鍵，也量 IPA 關掉時的發音表（表格少一欄、例字旁邊沒有 IPA）（F-04 第一輪審查）
   */
  'sound-misses': (now) => {
    const groups = JSON.parse(readFileSync(SOUNDS, 'utf8')).contrasts.map((c) => c.id);
    const misses = Object.fromEntries(groups.map((id, i) => [`sound:${id}`, { n: groups.length - i, t: now - (i + 1) * 60_000, ok: 0 }]));
    return { 'fra.misses': misses, 'fra.settings': { showIpa: false } };
  },
  /**
   * 冠詞練習六種題型各答錯過一題（錯題本有「答錯的冠詞題」，鍵和 src/state 的 recordArticleMiss 一樣是 article:題目的 id；
   * 題目的 id 見 src/lib/articleDrill.ts 的 questionId，tests/article-drill.test.ts 檢查每一個都做得回題目）：稽核量得到錯題本的「記住了」
   */
  'article-misses': (now) => {
    const ids = [
      'definite:sg:f:eau',
      'indefinite:sg:m:héros',
      'partitive:sg:m:pain',
      'negation:sg:m:hôtel',
      'contraction-à:pl:f:toilettes',
      'gender:sg:m:été',
    ];
    return { 'fra.misses': Object.fromEntries(ids.map((id, i) => [`article:${id}`, { n: ids.length - i, t: now - (i + 1) * 60_000, ok: 0 }])) };
  },
};

export function seedScript(name, now = Date.now()) {
  if (!SEEDS[name]) throw new Error(`沒有 ${name} 這種狀態；可用 ${Object.keys(SEEDS).join('、')}（tools/fra-seeds.mjs）`);
  const entries = Object.entries(SEEDS[name](now)).map(([k, v]) => [k, JSON.stringify(v)]);
  return `(() => { if (sessionStorage.getItem('fra-seeded')) return; sessionStorage.setItem('fra-seeded', '1'); for (const [k, v] of ${JSON.stringify(entries)}) localStorage.setItem(k, v); })();`;
}
