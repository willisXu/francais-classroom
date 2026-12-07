// 和日文教室、另一個語言教室同在 willisxu.github.io（同一個來源）：localStorage、sessionStorage、Cache Storage 的名稱都要以 fra 開頭，
// 不然會讀到對方的紀錄，或被對方的 service worker 刪掉離線快取（各教室的 sw 會刪同前綴的舊快取）。
// 舊的前綴（日文教室的 nk.、範本 2228dae 的前綴）只寫在 tests/fixtures：這個檔本身也在殘留名稱的檢查範圍裡。
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { lessonStore, missStore, activityStore, settingsStore, srsStore, lastExportStore } from '../src/state';
import { clockStore } from '../src/state/clock';
import { lintSource } from '../tools/lint-rules.mjs';

describe('儲存的名稱都以 fra 開頭', () => {
  it('每一類學習紀錄的 localStorage 鍵都是 fra.', () => {
    for (const s of [settingsStore, lessonStore, srsStore, missStore, activityStore, lastExportStore, clockStore]) expect(s.key).toMatch(/^fra\./);
  });

  it('service worker 的快取名稱與「還在安裝」記號是 fra-（不會刪到、也不會被其他教室刪到）', () => {
    const sw = readFileSync('scripts/sw-template.js', 'utf8');
    expect(sw).toMatch(/const CACHE_PREFIX = 'fra-precache-';/);
    expect(sw).toMatch(/new URL\('__fra-installing__', SCOPE\)/);
  });

  it('sessionStorage 的重新整理記號、稽核的種子記號是 fra-', () => {
    expect(readFileSync('src/components/ErrorBoundary.tsx', 'utf8')).toMatch(/RELOAD_KEY = 'fra-reload-at'/);
    expect(readFileSync('tools/fra-seeds.mjs', 'utf8')).toMatch(/sessionStorage\.getItem\('fra-seeded'\)/);
  });

  it('index.html 在畫面出現前讀的主題設定也是 fra.settings', () => {
    expect(readFileSync('index.html', 'utf8')).toContain("localStorage.getItem('fra.settings')");
  });

  it('程式裡寫死的儲存名稱全部通過 storage-prefix 規則（規則本身見 tools/lint-rules.mjs）', () => {
    expect(lintSource(readFileSync('src/state/index.ts', 'utf8'), 'src/state/index.ts')).toEqual([]);
    expect(lintSource(readFileSync('scripts/sw-template.js', 'utf8'), 'scripts/sw-template.js')).toEqual([]);
    // 照抄日文教室或範本的寫法會被擋（舊寫法放在 fixture：tests/fixtures 不算在「殘留名稱」的檢查裡）
    const bad = lintSource(readFileSync('tests/fixtures/lint/storage-prefix.ts.txt', 'utf8'), 'src/state/fixture.ts');
    expect(bad.map((p) => p.rule)).toEqual(['storage-prefix', 'storage-prefix', 'storage-prefix', 'storage-prefix']);
    const variants = lintSource(readFileSync('tests/fixtures/lint/storage-prefix-variants.ts.txt', 'utf8'), 'src/state/fixture.ts');
    expect(variants.filter((p) => p.rule === 'storage-prefix').map((p) => p.line).sort((a, b) => a - b)).toEqual([5, 7, 8, 9, 10, 11, 15]);
  });

  it('備份檔的 app 名稱是 francais-classroom（不會把其他教室的備份匯進來）', () => {
    expect(readFileSync('src/state/index.ts', 'utf8')).toMatch(/app: 'francais-classroom'/);
  });
});
