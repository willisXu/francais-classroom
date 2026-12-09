// verify／fra audit 的報告：Mac 上跑一次就要看得到全部的問題（12/3 的 Mac 驗收只看得到最後一頁、測試失敗只看得到當掉的堆疊）
import { describe, expect, it } from 'vitest';
import { SUMMARY_HEAD, groupNewProblems, pickTail, summaryLines } from '../tools/report-lines.mjs';

const brand = { check: 'touch', key: 'header.masthead > div.wrap.masthead-row > a.brand', message: '可按範圍 204×40（要 44×44）：a.brand「法文自學教室」' };
const chip = { check: 'touch', key: 'div.drill > button.chip', message: '可按範圍 40×32（要 44×44）：button.chip「salut」' };
const wide = { check: 'overflow', key: 'div.card > pre', message: '320 寬整頁撐開 12px：div.card > pre' };

describe('UI 稽核的新問題依元素整理', () => {
  const rows = [
    { path: '/', seed: 'fresh', newProblems: [brand] },
    { path: '/lessons/1', seed: 'fresh', newProblems: [brand, chip, chip, wide] },
    { path: '/lessons/1', seed: 'progress', newProblems: [brand, chip] },
    { path: '/settings', seed: 'fresh', newProblems: [] },
  ];

  it('同一個元素在很多頁都有問題只列一次，附出現在哪些網址；出現越多的排越前面', () => {
    const groups = groupNewProblems(rows);
    expect(groups.map((g) => [g.check, g.key, g.pages])).toEqual([
      ['touch', brand.key, ['#/', '#/lessons/1', '#/lessons/1 [progress]']],
      ['touch', chip.key, ['#/lessons/1', '#/lessons/1 [progress]']],
      ['overflow', wide.key, ['#/lessons/1']],
    ]);
  });

  it('整理好的段落：第一行是固定的開頭，每種問題附一個例子和網址；網址太多只列前幾個', () => {
    const lines = summaryLines(groupNewProblems(rows), { maxPages: 2 });
    expect(lines[0].startsWith(SUMMARY_HEAD)).toBe(true);
    expect(lines[0]).toContain('3 種');
    expect(lines).toContain(`  [touch] ${brand.message}`);
    expect(lines).toContain('      出現在 3 個網址：#/、#/lessons/1 等 3 個');
    expect(lines).toContain(`  [overflow] ${wide.message}`);
  });

  it('沒有新問題就不印這一段；過期的例外照樣標出來', () => {
    expect(summaryLines(groupNewProblems([{ path: '/', newProblems: [] }]))).toEqual([]);
    const lines = summaryLines(groupNewProblems([{ path: '/', newProblems: [{ ...wide, known: true, expired: '2026-11-30' }] }]));
    expect(lines[1]).toContain('例外 2026-11-30 已過期');
  });
});

describe('verify 失敗時印哪幾行', () => {
  it('UI 稽核：從整理好的段落印到最後，前面每一頁的明細不印', () => {
    const groups = groupNewProblems([
      { path: '/', newProblems: [brand] },
      { path: '/lessons/1', newProblems: [brand, chip] },
    ]);
    const out = [
      '✗ #/  touch 12 個，新問題 1 項',
      `    [touch] ${brand.message}`,
      '✗ #/lessons/1  touch 20 個，新問題 2 項',
      `    [touch] ${chip.message}`,
      '',
      ...summaryLines(groups),
      '',
      '✗ 2 個網址、檢查 touch：2 個網址有新問題',
      '  怎麼修 touch：…',
      '  證據：/tmp/x/.fra-evidence/audit-1',
    ].join('\n');
    const tail = pickTail(out, { from: SUMMARY_HEAD });
    expect(tail.split('\n')[0].startsWith(SUMMARY_HEAD)).toBe(true);
    expect(tail).toContain(brand.message);
    expect(tail).toContain(chip.message);
    expect(tail).toContain('證據：/tmp/x/.fra-evidence/audit-1');
    expect(tail).not.toContain('touch 20 個');
  });

  it('整理段落太長時中間省略，最後幾行（結論、證據路徑）一定留著', () => {
    const out = [SUMMARY_HEAD, ...Array.from({ length: 100 }, (_, i) => `line ${i}`), '  證據：/tmp/x/audit-1'].join('\n');
    const tail = pickTail(out, { from: SUMMARY_HEAD, max: 12 }).split('\n');
    expect(tail).toHaveLength(12);
    expect(tail[0]).toBe(SUMMARY_HEAD);
    expect(tail.join('\n')).toContain('中間省略 91 行');
    expect(tail.at(-1)).toBe('  證據：/tmp/x/audit-1');
    expect(tail.at(-2)).toBe('line 99');
  });

  it('max 很小也不會整段印出來（至少留最後一行）', () => {
    const out = [SUMMARY_HEAD, ...Array.from({ length: 20 }, (_, i) => `line ${i}`)].join('\n');
    const tail = pickTail(out, { from: SUMMARY_HEAD, max: 2 }).split('\n');
    expect(tail).toEqual(['…（中間省略 20 行，看證據資料夾的 report.json）', 'line 19']);
  });

  it('沒有整理段落（例如開不了瀏覽器）：照舊印最後 6 行，INCONCLUSIVE 那行還在最後', () => {
    const out = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'INCONCLUSIVE 開不了瀏覽器'].join('\n');
    const tail = pickTail(out, { from: SUMMARY_HEAD }).split('\n');
    expect(tail).toHaveLength(6);
    expect(tail.at(-1)).toBe('INCONCLUSIVE 開不了瀏覽器');
  });

  it('單元測試：拿掉顏色碼，失敗的測試名稱放在最後幾行前面', () => {
    // 12/3 Mac 驗收的輸出（vitest 在 Node 20 印報告時當掉）
    const out = [
      '\x1b[31m     \x1b[31m×\x1b[31m settings：#/settings\x1b[39m\x1b[32m 19\x1b[2mms\x1b[22m\x1b[39m',
      '     \x1b[32m✓\x1b[39m notfound：#/no-such-page\x1b[32m 5\x1b[2mms\x1b[22m\x1b[39m',
      '\x1b[31m\x1b[1mTypeError\x1b[22m: Map.groupBy is not a function or its return value is not iterable\x1b[39m',
      ...Array.from({ length: 8 }, (_, i) => `\x1b[90m \x1b[2m❯\x1b[22m frame${i} node_modules/vitest/dist/chunks/cli-api.js:${i}\x1b[39m`),
    ].join('\n');
    const tail = pickTail(out, { pick: /^\s*×\s/ }).split('\n');
    expect(tail[0]).toBe('     × settings：#/settings 19ms');
    expect(tail).toHaveLength(7);
    expect(tail.join('\n')).not.toMatch(/\x1b/);
  });
});
