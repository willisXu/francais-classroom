// 第三階段審查（REVIEW.md）：審查 agent 和總舖師讀這個檔決定看哪裡、跑什麼、能不能合併。
// 只檢查土豆姐範本（REVIEW-範本.md）要的東西：段落都在、高風險路徑的格式與必要的 glob、審查規則的要點、
// 驗證指令那一行有 npm run verify、合併關卡是 gate: report。範本允許的寫法都要過（「略過」每條加原因、
// 選填段落「不在 Mac 上跑的腳本」、驗證指令後面加括號說明），所以不用 toEqual 鎖死整段（F-01 第一次審查）。
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const TEXT = readFileSync('REVIEW.md', 'utf8');

const SECTIONS = ['這個專案的失敗長什麼樣', '高風險路徑', '略過', '審查規則', '驗證指令', '合併關卡'];
/**
 * 高風險路徑一定要有的 glob（卡片要的 7 個，加上 F-01 第一次審查補的 UI 稽核、prove-checks、單字卡 id 登記、service worker 的註冊，
 * F-02 的冠詞推導與省略清單，F-02 第一輪審查補的內容格式 content-schema.mjs，F-04 的語音、念法、聽寫判分）
 */
const MUST_RISKY = [
  'src/state/**',
  'scripts/sw-template.js',
  'tools/verify.mjs',
  'tools/lint-rules.mjs',
  '.claude/**',
  '.github/**',
  'docs/features/audit-baseline.json',
  'tools/fra.mjs',
  'tools/prove-checks.mjs',
  'tools/content-ids.json',
  'src/lib/pwa.ts',
  'src/lib/french.mjs',
  'src/data/french-elision.json',
  'tools/content-schema.mjs',
  // F-04：語音（挑語音、念法、退回內建）、念法與分段、聽寫判分、聽寫的出題來源與念法一樣的寫法
  'src/lib/speech.ts',
  'src/lib/say.mjs',
  'src/lib/dictation.ts',
  'src/lib/dictation-source.mjs',
];
/** 審查規則照範本的寫法（環境那一條寫這個專案自己的） */
const RULE_POINTS = [
  '小問題最多 3 個',
  'file:line',
  '確認方式（指令與輸出，或一步步的推理）',
  '確認不了寫「待確認」',
  '「重要 N、小問題 N、原本就有 N」',
  '不是這次改動造成的，標「原本就有」',
  '/bin/bash 3.2',
  'Node 22.12',
  'iPhone／iPad 的 Safari',
];

/** 「## 標題」底下到下一個「## 」之前的每一行（不含空行） */
function section(lines: string[], title: string): string[] {
  const start = lines.findIndex((l) => l.trim() === `## ${title}`);
  if (start < 0) return [];
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => l.startsWith('## '));
  return (end < 0 ? rest : rest.slice(0, end)).filter((l) => l.trim() !== '');
}

/** REVIEW.md 和範本對不上的地方，一個問題一行；沒有問題是 [] */
function problems(text: string): string[] {
  const lines = text.trimEnd().split('\n');
  const out: string[] = [];
  const heads = lines.filter((l) => l.startsWith('## ')).map((l) => l.slice(3).trim());
  for (const h of SECTIONS) if (!heads.includes(h)) out.push(`少了段落「## ${h}」`);

  const failures = section(lines, '這個專案的失敗長什麼樣').filter((l) => l.startsWith('- '));
  if (failures.length < 3 || failures.length > 6) out.push(`失敗長什麼樣要 3～6 條（現在 ${failures.length} 條）`);

  const risky = section(lines, '高風險路徑').filter((l) => l.startsWith('- '));
  for (const l of risky) if (!/^- `[^`]+` — \S/.test(l)) out.push(`高風險路徑每條要寫「- \`glob\` — 原因」：${l}`);
  const globs = risky.flatMap((l) => /^- `([^`]+)`/.exec(l)?.[1] ?? []);
  for (const g of MUST_RISKY) if (!globs.includes(g)) out.push(`高風險路徑少了 ${g}`);

  const skips = section(lines, '略過').filter((l) => l.startsWith('- '));
  for (const l of skips) if (!/^- `[^`]+`(?: — \S.*)?$/.test(l)) out.push(`略過每條要寫「- \`glob\`」（可以加「 — 原因」）：${l}`);
  for (const g of ['package-lock.json', 'dist/**']) if (!skips.some((l) => l.startsWith(`- \`${g}\``))) out.push(`略過少了 ${g}`);

  const rules = section(lines, '審查規則').join('\n');
  for (const p of RULE_POINTS) if (!rules.includes(p)) out.push(`審查規則少了「${p}」`);
  if (/2228dae|降成小問題/.test(rules)) out.push('審查規則改寫了範本：確認不了寫「待確認」（不是降成小問題）；「原本就有」用 git blame 或 base 版本判斷，不綁死某個版本');

  if (!section(lines, '驗證指令').some((l) => l.includes('`npm run verify`'))) out.push('驗證指令那一行要有 `npm run verify`');
  const gates = section(lines, '合併關卡').filter((l) => /^gate\s*:/.test(l));
  if (gates.length !== 1 || gates[0].trim() !== 'gate: report') out.push(`合併關卡要是 gate: report（現在：${gates.join('、') || '沒寫'}）`);
  return out;
}

describe('REVIEW.md', () => {
  it('第一行是標題；越短越好（60 行以內）', () => {
    const lines = TEXT.trimEnd().split('\n');
    expect(lines[0]).toBe('# REVIEW.md：法文自學教室（francais-classroom）');
    expect(lines.length).toBeLessThanOrEqual(60);
  });

  it('範本要的都有：段落、高風險路徑（含 UI 稽核、prove-checks、單字卡 id 登記、service worker 的註冊）、審查規則、npm run verify、gate: report', () => {
    expect(problems(TEXT)).toEqual([]);
  });
});

describe('F-02 第一輪審查：REVIEW.md 照土豆姐範本補齊', () => {
  it('高風險路徑有 tools/content-schema.mjs；開頭說明、高風險路徑底下的固定文字、審查規則照範本', () => {
    const lines = TEXT.trimEnd().split('\n');
    expect(lines).toContain('給審查者看（review-change skill、驗收 agent）。Willis 維護，越短越好；審查者反覆抓到同一類問題，就把它寫進來。');
    const risky = section(lines, '高風險路徑');
    expect(risky.slice(0, 2)).toEqual([
      '改到這些就是「高」：要 Mac／真瀏覽器／iPhone 的證據，Willis 看證據卡；總舖師的任務另要核准碼。',
      '全域一律算高：測試與例外清單、CI 設定、`.command`、安裝／部署／排程腳本、hook 與護欄設定。',
    ]);
    expect(risky.some((l) => l.startsWith('- `tools/content-schema.mjs` — '))).toBe(true);
    expect(section(lines, '審查規則')).toContain('- 不是這次改動造成的，標「原本就有」。');
  });
});

describe('F-04 第一輪審查：高風險路徑補上聽寫的詞對與發音表的資料', () => {
  it('src/data/accent-pairs.json（詞對、1990 新拼法、連字號：判分的資料）、src/data/sounds.json（發音表的說明與對比練習）', () => {
    const risky = section(TEXT.trimEnd().split('\n'), '高風險路徑').filter((l) => l.startsWith('- '));
    const globs = risky.flatMap((l) => /^- `([^`]+)` — \S/.exec(l)?.[1] ?? []);
    for (const g of ['src/data/accent-pairs.json', 'src/data/sounds.json']) expect(globs, g).toContain(g);
    expect(TEXT.trimEnd().split('\n').length).toBeLessThanOrEqual(60);
  });
});

describe('F-05：高風險路徑補上冠詞練習的資料與出題、課多了的檢查', () => {
  it('src/data/article-nouns.json、src/lib/articleDrill.ts、tools/scale-check.mjs', () => {
    const risky = section(TEXT.trimEnd().split('\n'), '高風險路徑').filter((l) => l.startsWith('- '));
    const globs = risky.flatMap((l) => /^- `([^`]+)` — \S/.exec(l)?.[1] ?? []);
    for (const g of ['src/data/article-nouns.json', 'src/lib/articleDrill.ts', 'tools/scale-check.mjs']) expect(globs, g).toContain(g);
    expect(TEXT.trimEnd().split('\n').length).toBeLessThanOrEqual(60);
  });
});

describe('這個檢查本身', () => {
  const swap = (text: string, from: string, to: string) => {
    expect(text, `REVIEW.md 裡找不到「${from}」：這個測試要跟著改`).toContain(from);
    return text.replace(from, to);
  };

  it('範本允許的寫法都能過：「略過」每條加原因、選填段落「不在 Mac 上跑的腳本」、驗證指令後面加括號說明', () => {
    let t = swap(TEXT, '- `package-lock.json`\n', '- `package-lock.json` — 鎖檔\n');
    t = swap(t, '- `dist/**`\n', '- `dist/**` — 建置產生的檔\n\n## 不在 Mac 上跑的腳本\n（選填）只在雲端主機跑的腳本。\n- `scripts/ci-only.sh` — GitHub Actions\n');
    t = swap(t, '`npm run verify`\n', '`npm run verify`（mac-rehearse 會在乾淨複本跑這一行）\n');
    expect(problems(t)).toEqual([]);
  });

  it('抓得到改壞的：少段落、合併關卡不是 report、漏了必要的高風險路徑、把審查規則改回「降成小問題」與綁死範本版本、驗證指令換掉', () => {
    expect(problems(swap(TEXT, '## 略過\n', '## 跳過\n'))).toContain('少了段落「## 略過」');
    expect(problems(swap(TEXT, 'gate: report', 'gate: auto'))).toContain('合併關卡要是 gate: report（現在：gate: auto）');
    expect(problems(TEXT.replace(/^- `tools\/fra\.mjs` — .*\n/m, ''))).toContain('高風險路徑少了 tools/fra.mjs');
    expect(problems(swap(TEXT, '確認不了寫「待確認」', '說不出怎麼確認的降成小問題')).join('\n')).toMatch(/待確認[\s\S]*改寫了範本/);
    expect(problems(swap(TEXT, '標「原本就有」。', '標「原本就有」（範本 2228dae 就有的）。'))).toContain(
      '審查規則改寫了範本：確認不了寫「待確認」（不是降成小問題）；「原本就有」用 git blame 或 base 版本判斷，不綁死某個版本',
    );
    expect(problems(swap(TEXT, '`npm run verify`\n', '`npm test`\n'))).toContain('驗證指令那一行要有 `npm run verify`');
    expect(problems(swap(TEXT, '- `dist/**`\n', '- dist/**\n'))).toContain('略過每條要寫「- `glob`」（可以加「 — 原因」）：- dist/**');
  });
});
