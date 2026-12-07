// verify 與 fra audit 共用的「報告怎麼印」：Mac 上跑一次驗收，就要看得到全部的問題，不是只有最後幾行。
// - UI 稽核：新問題依元素整理（同一個元素在很多頁都有問題時只列一次，附出現在哪些網址）
// - verify：每一步失敗時印哪幾行（拿掉顏色碼；UI 稽核印整理好的那一段，單元測試印失敗的測試名稱）

/** fra audit 印出整理段落的第一行開頭；verify 從這一行印到最後 */
export const SUMMARY_HEAD = '新問題依元素整理';

const where = (r) => `#${r.path}${r.seed && r.seed !== 'fresh' ? ` [${r.seed}]` : ''}`;

/** 把每個網址的新問題依「檢查 + 元素」合併：出現在越多網址的排越前面 */
export function groupNewProblems(results) {
  const groups = new Map();
  for (const r of results) {
    for (const p of r.newProblems || []) {
      const k = `${p.check} ${p.key}`;
      let g = groups.get(k);
      if (!g) groups.set(k, (g = { check: p.check, key: p.key, example: p.message, expired: p.expired, pages: [] }));
      if (!g.pages.includes(where(r))) g.pages.push(where(r));
      if (p.expired && !g.expired) g.expired = p.expired;
    }
  }
  return [...groups.values()].sort(
    (a, b) => b.pages.length - a.pages.length || a.check.localeCompare(b.check) || a.key.localeCompare(b.key),
  );
}

/** 整理好的段落（沒有新問題就是空的） */
export function summaryLines(groups, { maxPages = 6 } = {}) {
  if (!groups.length) return [];
  const lines = [`${SUMMARY_HEAD}（${groups.length} 種；同一個元素只列一次，各頁的明細在證據資料夾的 report.json）`];
  for (const g of groups) {
    const more = g.pages.length > maxPages ? ` 等 ${g.pages.length} 個` : '';
    lines.push(`  [${g.check}] ${g.expired ? `例外 ${g.expired} 已過期：` : ''}${g.example}`);
    lines.push(`      出現在 ${g.pages.length} 個網址：${g.pages.slice(0, maxPages).join('、')}${more}`);
  }
  return lines;
}

// 終端機的顏色碼（vitest 在 Mac 的終端機會印出來）
const ANSI = /\x1b\[[0-9;?]*[ -/]*[@-~]/g;

/**
 * 一步的輸出要印哪幾行：
 * - from：輸出裡有這一行開頭的段落時，從那一行印到最後（最多 max 行；太長時中間省略、最後幾行一定留著）
 * - pick：另外挑出符合的行（例如失敗的測試名稱，最多 12 行）放在最後幾行前面
 * - 其他：最後 fallback 行
 */
export function pickTail(out, { from, pick, max = 60, fallback = 6 } = {}) {
  const lines = String(out || '')
    .replace(ANSI, '')
    .replace(/\r/g, '')
    .split('\n');
  // 前後的空行拿掉（每行開頭的空白留著：測試名稱的縮排看得出層級）
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  if (from) {
    const i = lines.findIndex((l) => l.startsWith(from));
    if (i >= 0) {
      const part = lines.slice(i);
      if (part.length <= max) return part.join('\n');
      // 太長時中間省略，最後幾行（結論、怎麼修、證據路徑）一定留著
      const keep = Math.max(1, Math.min(8, Math.floor(max / 3)));
      const head = part.slice(0, max - keep - 1);
      return [...head, `…（中間省略 ${part.length - head.length - keep} 行，看證據資料夾的 report.json）`, ...part.slice(-keep)].join('\n');
    }
  }
  const last = lines.slice(-fallback);
  const picked = pick ? lines.slice(0, -fallback).filter((l) => pick.test(l)).slice(0, 12) : [];
  return [...picked, ...last].join('\n');
}
