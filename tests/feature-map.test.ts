import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { SEEDS } from '../tools/fra-seeds.mjs';

/*
 * 功能地圖（docs/features）和路由（src/App.tsx）要一一對應。
 * UI 稽核（node tools/fra.mjs audit）只會打開地圖上的網址：新頁面沒寫進地圖，44pt、撐版、axe 都不會檢查到它。
 */

type Entry = { id: string; pattern: string; paths: string[]; title: string; reach: string; seeds?: string[] };

const MAP = 'docs/features/routes.json';
const README = 'docs/feature-map.md';

function appRoutes(source: string): string[] {
  const patterns = [...source.matchAll(/<Route\s+path="([^"]+)"/g)].map((m) => m[1]);
  if (/<Route\s+index\b/.test(source)) patterns.push('');
  return patterns;
}

function mapEntries(): Entry[] {
  return JSON.parse(readFileSync(MAP, 'utf8')).routes as Entry[];
}

describe('功能地圖', () => {
  const routes = appRoutes(readFileSync('src/App.tsx', 'utf8'));
  const entries = mapEntries();

  it('讀得到 App.tsx 的路由（讀不到代表路由的寫法改了，這個檢查要跟著改）', () => {
    expect(routes.length).toBeGreaterThan(5);
  });

  it('App.tsx 的每個路由都在功能地圖上', () => {
    const mapped = new Set(entries.map((e) => e.pattern));
    const missing = routes.filter((r) => !mapped.has(r));
    expect(
      missing,
      `src/App.tsx 有路由 ${missing.map((r) => `"${r}"`).join('、')}，功能地圖沒有。` +
        `在 ${MAP} 加一筆（id、pattern、paths 至少一個實際網址、title、reach），並在 ${README} 的表格加一列；` +
        `UI 稽核只會打開地圖上的網址。`,
    ).toEqual([]);
  });

  it('功能地圖上的每個路由都還在 App.tsx', () => {
    const live = new Set(routes);
    const stale = entries.filter((e) => !live.has(e.pattern)).map((e) => `${e.id}（"${e.pattern}"）`);
    expect(stale, `功能地圖的 ${stale.join('、')} 在 src/App.tsx 找不到：路由改名或拿掉時，${MAP} 和 ${README} 一起改。`).toEqual([]);
  });

  it('每一筆都有實際網址，而且網址符合自己的路由', () => {
    for (const e of entries) {
      expect(e.paths.length, `${MAP} 的 ${e.id} 沒有 paths：至少給一個實際網址讓稽核打開`).toBeGreaterThan(0);
      if (e.pattern === '*') continue;
      const re = new RegExp(`^/${e.pattern.replace(/:[^/]+/g, '[^/]+')}$`);
      for (const p of e.paths) expect(p, `${e.id} 的網址 ${p} 不符合路由 "${e.pattern}"`).toMatch(re);
    }
  });

  it('seeds 只用 tools/fra-seeds.mjs 定義過的瀏覽器狀態', () => {
    for (const e of entries)
      for (const s of e.seeds ?? [])
        expect(Object.keys(SEEDS), `${MAP} 的 ${e.id} 用了沒定義的狀態 "${s}"：在 tools/fra-seeds.mjs 加上，或改用 ${Object.keys(SEEDS).join('、')}`).toContain(s);
  });

  it('id 不重複，而且每一筆都在 README 的表格裡', () => {
    const ids = entries.map((e) => e.id);
    expect(new Set(ids).size, `${MAP} 有重複的 id`).toBe(ids.length);
    const table = readFileSync(README, 'utf8');
    const missing = ids.filter((id) => !new RegExp(`^\\| ${id} \\|`, 'm').test(table));
    expect(missing, `${README} 的表格少了 ${missing.join('、')}：每個 id 一列，寫頁面、網址、怎麼到、由什麼檢查`).toEqual([]);
  });
});
