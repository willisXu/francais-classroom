// 交付的 shell 腳本（根目錄的 .command、.sh）變數一律寫成 ${VAR}（CLAUDE.md；糾正紀錄第 6 條）：
// Mac 的 /bin/bash 3.2 遇到 $VAR 緊接全形字會中途停掉。npm run verify 的腳本 lint 只抓「緊接全形字」，這裡連沒加大括號的寫法都擋。
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** 一行裡沒加大括號的變數（$VAR、$0、$?）；註解行、單引號裡的不算，\$ 不算 */
function unbraced(line: string): string[] {
  if (/^\s*#/.test(line)) return [];
  const code = line.replace(/'[^']*'/g, "''").replace(/\s#.*$/, '');
  return [...code.matchAll(/(?<!\\)\$(?:[A-Za-z_][A-Za-z0-9_]*|[0-9?#@*!$-])/g)].map((m) => m[0]);
}

const scripts = readdirSync('.').filter((n) => /\.(command|sh)$/.test(n));

describe('腳本的變數一律寫成 ${VAR}', () => {
  it('這個檢查抓得到範本原本的寫法（fixture 標「← 要報錯」的每一行），單引號和註解裡的不報', () => {
    const text = readFileSync('tests/fixtures/scripts/unbraced.command.txt', 'utf8');
    const lines = text.split('\n');
    const want = lines.flatMap((l, i) => (l.includes('← 要報錯') ? [i + 1] : []));
    const got = lines.flatMap((l, i) => (unbraced(l).length ? [i + 1] : []));
    expect(want.length).toBeGreaterThan(3);
    expect(got).toEqual(want);
  });

  it('根目錄的 .command、.sh 都沒有不加大括號的變數', () => {
    expect(scripts.length).toBeGreaterThan(0);
    const hits = scripts.flatMap((f) => readFileSync(f, 'utf8').split('\n').flatMap((l, i) => unbraced(l).map((v) => `${f}:${i + 1} ${v}`)));
    expect(hits, '改成 ${VAR}（例如 "${status}"、${0}、${?}）').toEqual([]);
  });
});
