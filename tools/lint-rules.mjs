#!/usr/bin/env node
// 法文教室的規則檢查：日文教室、上一個語言教室審查裡反覆出現的錯，在這裡直接報錯（不靠文字提醒）。
// 用法：node tools/lint-rules.mjs                  掃 src/ 與 scripts/sw-template.js
//       node tools/lint-rules.mjs --files <檔> --as <當成哪個路徑> [--json]   （prove-checks 用：拿 fixture 當成某個路徑檢查）
// 結束碼：0 沒有問題、1 有問題、2 用法錯誤
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** 把註解換成空白（保留換行，行號才對得上） */
export function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:\\])\/\/[^\n]*/g, (m, p) => p + ' '.repeat(m.length - p.length));
}

const lineOf = (src, index) => src.slice(0, index).split('\n').length;

/** open 是「(」的位置：回傳到對應的「)」為止的文字（字串裡的括號不算） */
export function balanced(src, open, [l, r] = ['(', ')']) {
  let depth = 0;
  let quote = null;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') quote = c;
    else if (c === l) depth++;
    else if (c === r && --depth === 0) return src.slice(open, i + 1);
  }
  return src.slice(open);
}

/** 同一個檔裡的函式（function f()、const f = () =>）的內容；找不到是空字串 */
export function functionBody(src, name) {
  const esc = name.replace(/[$]/g, '\\$');
  const decl = new RegExp(`\\bfunction\\s+${esc}\\s*\\(|\\b(?:const|let|var)\\s+${esc}\\s*=\\s*(?:async\\s*)?(?:function\\b[^(]*\\(|\\([^)]*\\)\\s*=>|[A-Za-z_$][\\w$]*\\s*=>)`).exec(src);
  if (!decl) return '';
  const after = decl.index + decl[0].length;
  const rest = src.slice(after);
  const brace = rest.search(/\S/);
  // 箭頭函式不加大括號：到這一行（或這個述句）結束
  if (/=>$/.test(decl[0]) && rest[brace] !== '{') return rest.slice(0, rest.search(/;|\n|$/));
  const open = src.indexOf('{', after);
  return open < 0 ? '' : balanced(src, open, ['{', '}']);
}

/** 同一個檔裡 const NAME = '字串' 的值（儲存名稱寫成常數時用）；找不到是 null */
function constString(src, name) {
  const m = new RegExp(`\\b(?:const|let|var)\\s+${name.replace(/[$]/g, '\\$')}\\s*(?::[^=]+)?=\\s*['"\`]([^'"\`$]+)['"\`]`).exec(src);
  return m ? m[1] : null;
}
const inPagesOrComponents = (p) => /^src\/(pages|components)\//.test(p);
const STORAGE_OK = /^(fra\.|fra-|__fra-)/;

export const RULES = [
  {
    id: 'focus-timer',
    title: '不准用計時器放焦點',
    fix: '改用 src/lib/focus.ts 的 useFocusRequest()：宣告「這個動作完成後焦點要到哪裡」，畫面更新完才放',
    applies: (p) => /^src\//.test(p) && p !== 'src/lib/focus.ts',
    check(src) {
      const out = [];
      for (const m of src.matchAll(/\b(setTimeout|setInterval|requestAnimationFrame|requestIdleCallback|queueMicrotask)\s*\(/g)) {
        const args = balanced(src, m.index + m[0].length - 1);
        // 計時器裡直接放焦點，或交給同一個檔裡會放焦點的函式（setTimeout(go, 0)）
        const fn = /^\(\s*([A-Za-z_$][\w$]*)\s*[,)]/.exec(args)?.[1];
        const body = fn ? functionBody(src, fn) : '';
        if (/\.focus\s*\(/.test(args)) out.push({ index: m.index, what: `${m[1]}(…focus())` });
        else if (/\.focus\s*\(/.test(body)) out.push({ index: m.index, what: `${m[1]}(${fn})，${fn} 會放焦點` });
      }
      return out;
    },
  },
  {
    id: 'direct-time',
    title: '頁面和元件不准直接取現在的時間',
    fix: '改用 src/lib/date.ts 的 nowMs()（或 useNow()）；new Date(某個時間) 照常可以用',
    applies: inPagesOrComponents,
    check(src) {
      // Date.now()、new Date()、Date()（不加 new 也是現在的時間，只是變成字串）；new Date(某個時間) 照常可以用
      return [...src.matchAll(/\bDate\.now\s*\(\s*\)|\bnew\s+Date\s*\(\s*\)|(?<![\w$.]|new\s+)Date\s*\(\s*\)/g)].map((m) => ({ index: m.index, what: m[0] }));
    },
  },
  {
    id: 'local-storage',
    title: 'localStorage 只能經過 src/state/store.ts',
    fix: '用 src/state/store.ts 的 createStore／readJSON／writeJSON（存檔失敗提醒、兩個分頁互蓋的處理都在那裡）',
    applies: (p) => /^src\//.test(p) && p !== 'src/state/store.ts',
    check(src) {
      return [...src.matchAll(/\blocalStorage\b/g)].map((m) => ({ index: m.index, what: 'localStorage' }));
    },
  },
  {
    id: 'storage-prefix',
    title: '儲存用的鍵、快取名稱都要以 fra 開頭',
    fix: '和日文教室（nk.）、另一個語言教室同在 willisxu.github.io（同一個來源）：localStorage 用 fra.、Cache Storage 與 sessionStorage 用 fra-，才不會撞名或刪到對方的快取',
    applies: (p) => /^src\//.test(p) || p === 'scripts/sw-template.js',
    check(src) {
      const out = [];
      // 用到儲存名稱的地方：名稱直接寫字串，或寫成同一個檔裡的常數（const STORE = 'x'; createStore(STORE, …)）
      const calls = [
        /\bcreateStore\s*(?:<[^>]*>)?\s*\(\s*(?:['"`]([^'"`]+)['"`]|([A-Za-z_$][\w$]*)\s*[,)])/g,
        /\b(?:readJSON|writeJSON|tryWriteJSON|removeKey)\s*\(\s*(?:['"`]([^'"`]+)['"`]|([A-Za-z_$][\w$]*)\s*[,)])/g,
        /\b(?:localStorage|sessionStorage)\s*\.\s*(?:getItem|setItem|removeItem)\s*\(\s*(?:['"`]([^'"`]+)['"`]|([A-Za-z_$][\w$]*)\s*[,)])/g,
        /\bcaches\s*\.\s*(?:open|delete|has)\s*\(\s*(?:['"`]([^'"`]+)['"`]|([A-Za-z_$][\w$]*)\s*[,)])/g,
        /\bindexedDB\s*\.\s*(?:open|deleteDatabase)\s*\(\s*(?:['"`]([^'"`]+)['"`]|([A-Za-z_$][\w$]*)\s*[,)])/g,
      ];
      for (const re of calls)
        for (const m of src.matchAll(re)) {
          const name = m[1] ?? (m[2] ? constString(src, m[2]) : null);
          if (name !== null && !STORAGE_OK.test(name)) out.push({ index: m.index, what: m[1] ? `'${name}'` : `${m[2]}（= '${name}'）` });
        }
      // 名稱常數本身（不管有沒有用到）：…KEY、…PREFIX，和 service worker 的「還在安裝」記號
      for (const re of [/\b[A-Z_]*(?:KEY|PREFIX)\s*=\s*['"`]([^'"`]+)['"`]/g, /\bnew URL\(\s*['"`](__[^'"`]+)['"`]/g])
        for (const m of src.matchAll(re)) if (!STORAGE_OK.test(m[1])) out.push({ index: m.index, what: `'${m[1]}'` });
      return out;
    },
  },
  {
    id: 'log-once',
    title: '練習的學習紀錄每一題只記一次（drill 和之後加的練習種類）',
    fix: '課文練習題用 drillSession()；其他練習用 src/lib/once.ts 的 onceEach()，寫成 if (shouldLog(題目)) logActivity(…)：「全部重做」「再來一輪」、同一題再出現都不再記',
    applies: (p) => /^src\/(pages|components|lib)\//.test(p),
    check(src) {
      // 放在 drillSession(…) 的參數裡（每一題第一次作答才呼叫），或同一行、上一行先問 shouldLog(…)
      const sessions = [...src.matchAll(/\bdrillSession\s*\(/g)].map((m) => {
        const open = m.index + m[0].length - 1;
        return [open, open + balanced(src, open).length];
      });
      const out = [];
      // 練習的種類：review（單字卡）、lesson（完成一課）各有自己的記法，其他全部算練習（drill 課文練習題，和之後的卡加的種類）
      for (const m of src.matchAll(/\blogActivity\s*\(\s*['"`](?!(?:review|lesson)['"`])[\w-]+['"`]\s*\)/g)) {
        if (sessions.some(([a, b]) => m.index > a && m.index < b)) continue;
        const start = src.lastIndexOf('\n', m.index) + 1;
        const end = src.indexOf('\n', m.index) < 0 ? src.length : src.indexOf('\n', m.index);
        const before = src.slice(0, Math.max(0, start - 1)).replace(/\s+$/, '');
        const prev = before.slice(before.lastIndexOf('\n') + 1);
        if (/(?<!!\s*)\bshouldLog\s*\(/.test(src.slice(start, end)) || /^\s*if\s*\(\s*shouldLog\s*\(/.test(prev)) continue;
        out.push({ index: m.index, what: `${m[0]} 沒有先問 shouldLog() 或放在 drillSession() 裡` });
      }
      return out;
    },
  },
];

function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|js|mjs)$/.test(n) ? [p] : [];
  });
}

/** 檢查一份原始碼：as 是它在專案裡的路徑（決定套用哪些規則） */
export function lintSource(source, as) {
  const clean = stripComments(source);
  const problems = [];
  for (const rule of RULES) {
    if (!rule.applies(as)) continue;
    for (const hit of rule.check(clean)) problems.push({ rule: rule.id, title: rule.title, fix: rule.fix, file: as, line: lineOf(clean, hit.index), what: hit.what });
  }
  return problems;
}

function main(argv) {
  const files = [];
  let as = null;
  let json = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--files') while (argv[i + 1] && !argv[i + 1].startsWith('--')) files.push(argv[++i]);
    else if (argv[i] === '--as') as = argv[++i];
    else if (argv[i] === '--json') json = true;
    else {
      console.error(`不認得的參數 ${argv[i]}；用法見檔案開頭`);
      return 2;
    }
  }
  const targets = files.length
    ? files.map((f) => ({ path: resolve(f), as: as ?? relative(ROOT, resolve(f)).split('\\').join('/') }))
    : [...walk(join(ROOT, 'src')), join(ROOT, 'scripts/sw-template.js')].map((p) => ({ path: p, as: relative(ROOT, p).split('\\').join('/') }));
  const problems = targets.flatMap((t) => lintSource(readFileSync(t.path, 'utf8'), t.as));
  if (json) {
    console.log(JSON.stringify(problems));
    return problems.length ? 1 : 0;
  }
  for (const p of problems) console.log(`${p.file}:${p.line}  [${p.rule}] ${p.title}：${p.what}\n    怎麼改：${p.fix}`);
  console.log(problems.length ? `\n${problems.length} 個問題（${targets.length} 個檔）` : `沒有問題（${targets.length} 個檔、${RULES.length} 條規則）`);
  return problems.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
