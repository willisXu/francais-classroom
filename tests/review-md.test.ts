// 第三階段審查（REVIEW.md）：審查 agent 和總舖師讀這個檔決定看哪裡、跑什麼、能不能合併。
// 段落、驗證指令、合併關卡、高風險路徑被改掉或刪掉時，這裡會失敗。
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const TEXT = readFileSync('REVIEW.md', 'utf8');
const LINES = TEXT.trimEnd().split('\n');

/** 「## 標題」底下到下一個「## 」之前的每一行（不含空行） */
function section(title: string): string[] {
  const start = LINES.indexOf(`## ${title}`);
  if (start < 0) return [];
  const rest = LINES.slice(start + 1);
  const end = rest.findIndex((l) => l.startsWith('## '));
  return (end < 0 ? rest : rest.slice(0, end)).filter((l) => l.trim() !== '');
}

describe('REVIEW.md', () => {
  it('第一行是標題，40 行以內', () => {
    expect(LINES[0]).toBe('# REVIEW.md：法文自學教室（francais-classroom）');
    expect(LINES.length).toBeLessThanOrEqual(40);
  });

  it('有全部的段落，照這個順序', () => {
    const want = ['這個專案的失敗長什麼樣', '高風險路徑', '略過', '審查規則', '驗證指令', '合併關卡'];
    const got = LINES.filter((l) => l.startsWith('## ')).map((l) => l.slice(3));
    expect(got).toEqual(want);
  });

  it('失敗長什麼樣：3～6 條，學錯的法文、學習紀錄、離線、iPhone、Mac 的腳本、審批線都有', () => {
    const items = section('這個專案的失敗長什麼樣');
    expect(items.every((l) => l.startsWith('- '))).toBe(true);
    expect(items.length).toBeGreaterThanOrEqual(3);
    expect(items.length).toBeLessThanOrEqual(6);
    for (const must of ['學錯的法文', '學習紀錄', '離線', 'iPhone', 'Mac', '審批線']) expect(items.join('\n'), must).toContain(must);
  });

  it('高風險路徑每行一個「- `glob` — 原因」，至少列這幾個', () => {
    const items = section('高風險路徑');
    for (const l of items) expect(l, l).toMatch(/^- `[^`]+` — \S/);
    const globs = items.map((l) => /^- `([^`]+)`/.exec(l)![1]);
    for (const must of ['src/state/**', 'scripts/sw-template.js', 'tools/verify.mjs', 'tools/lint-rules.mjs', '.claude/**', '.github/**', 'docs/features/audit-baseline.json'])
      expect(globs, must).toContain(must);
  });

  it('略過 package-lock.json 和 dist/**', () => {
    expect(section('略過')).toEqual(['- `package-lock.json`', '- `dist/**`']);
  });

  it('審查規則：小問題最多 3 個、重要要附 file:line 和確認方式、摘要第一行的格式、Mac 與 iPhone 的環境', () => {
    const rules = section('審查規則').join('\n');
    for (const must of ['小問題最多列 3 個', '`file:line`', '確認方式', '「重要 N、小問題 N、原本就有 N」', '/bin/bash 3.2', 'Node 22.12', 'iPhone／iPad 的 Safari'])
      expect(rules, must).toContain(must);
  });

  it('審查規則照土豆姐的範本（F-01 第一次審查）：確認不了寫「待確認」、不是這次改動造成的標「原本就有」（不綁死某個範本版本）；高風險路徑有 UI 稽核、prove-checks、單字卡 id 登記、service worker 的註冊', () => {
    const rules = section('審查規則').join('\n');
    for (const must of ['file:line', '指令與輸出，或一步步的推理', '確認不了寫「待確認」', '「原本就有」']) expect(rules, must).toContain(must);
    expect(rules).not.toMatch(/2228dae|降成小問題/);
    const globs = section('高風險路徑').flatMap((l) => /^- `([^`]+)`/.exec(l)?.[1] ?? []);
    for (const must of ['tools/fra.mjs', 'tools/prove-checks.mjs', 'tools/content-ids.json', 'src/lib/pwa.ts']) expect(globs, must).toContain(must);
  });

  it('驗證指令是 npm run verify，合併關卡是 gate: report', () => {
    expect(section('驗證指令')).toEqual(['`npm run verify`']);
    expect(section('合併關卡')).toEqual(['gate: report']);
  });
});
