#!/usr/bin/env node
// 法文自學教室的操作 CLI：agent 和人共用同一套「開頁面、點擊、截圖、稽核」，不用每次臨時寫腳本。
// 說明：node tools/fra.mjs --help（或 npm run fra -- --help）
// 結束碼對齊總舖師：0 通過、1 失敗、2 用法錯誤、78 無法判斷（並印出 INCONCLUSIVE 開頭的行）
import { createServer } from 'node:http';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEEDS, seedScript } from './fra-seeds.mjs';
import { groupNewProblems, summaryLines } from './report-lines.mjs';
import { spokenChunks } from '../src/lib/say.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = resolve(process.env.FRA_DIST || join(ROOT, 'dist'));
const MAP_FILE = join(ROOT, 'docs/features/routes.json');
const BASELINE_FILE = join(ROOT, 'docs/features/audit-baseline.json');
const PORT = Number(process.env.FRA_PORT || 5499);
const require = createRequire(import.meta.url);

const EXIT = { ok: 0, fail: 1, usage: 2, inconclusive: 78 };
const VIEW = {
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  narrow: { viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  ipad: { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  desktop: { viewport: { width: 1280, height: 900 } },
};
const ALL_CHECKS = ['touch', 'overflow', 'axe'];

const HELP = () => `fra：法文自學教室的操作 CLI（稽核用 ${PORT} 埠與全新的瀏覽器狀態，不碰 5488 的學習紀錄）

用法：node tools/fra.mjs <指令> [選項]

指令
  routes [--json]                  列出功能地圖（docs/features/routes.json）的頁面與網址
  doctor [--json]                  檢查能不能稽核：dist、Playwright、瀏覽器、${PORT} 埠
  serve [--no-build]               建置後在 http://127.0.0.1:${PORT}/ 提供網站，Ctrl+C 結束
  shot <網址> [--out 檔名]         截圖。網址寫功能地圖的 path，例如 /lessons/1
       [--width 390 --height 844] [--touch] [--dark] [--full]
  do <網址> <步驟…> [--shot 檔名]  依序操作並回報每一步與目前焦點（看「焦點掉到頁首」用）
       步驟：--click "按鈕或連結的文字"、--click "css=選擇器"、--fill "標籤=內容"、--press Enter、--wait 500
  offline [--no-build] [--json]    離線實測：開一次讓 service worker 裝好，切成離線後走過功能地圖的每一頁
                                   （每頁都要畫出自己的大標題、沒有頁面錯誤；其他指令都擋掉 service worker）
  say '<句子>' [--slow] [--json]     印出實際送給語音引擎的字串（縮寫、時間、價錢換成念法：M. → Monsieur、14 h 30 → quatorze heures trente；
                                   課文裡這一句有 say 就念 say；長的段落照標點分段，一行一段）。不用瀏覽器
  audit [--checks touch,overflow,axe] [--only id,id] [--path /網址]… [--json] [--out 資料夾] [--no-build]
       touch    觸控螢幕（390×844）上每個按鈕、連結、下拉選單的可按範圍至少 44×44（::after 加大的範圍也算）
       overflow 320 寬時整頁不能左右撐開（--widths 320,360,390 可多量幾種）
       axe      axe-core 無障礙檢查 0 項（手機寬度）

共通選項
  --seed 名稱  用哪種瀏覽器狀態：${Object.keys(SEEDS).join('、')}（tools/fra-seeds.mjs；audit 預設照功能地圖的 seeds）
  --no-build   直接用現有的 dist/，不重新建置（預設每次先 vite build，確保量的是目前的程式）
  --json       輸出機器可讀的 JSON
  --no-baseline     連已知問題（docs/features/audit-baseline.json）也算失敗，看完整的債
  --print-baseline  把這次找到的問題印成 baseline 格式，給 Willis 審核用（agent 不要自己寫進 baseline）

環境變數：FRA_PORT（預設 5499）、FRA_BROWSER_PATH（指定瀏覽器）、FRA_DIST（量別的建置結果，例如舊版本，會跳過建置）

結束碼：0 通過、1 有檢查沒過、2 用法錯誤、3 無法判斷（環境缺東西，訊息會寫怎麼補）
證據：audit 的報告與失敗截圖存在 .fra-evidence/<時間>/（已在 .gitignore）

範例
  node tools/fra.mjs audit                          # 全部頁面、三種檢查
  node tools/fra.mjs audit --only vocab --checks touch
  node tools/fra.mjs shot /review/all --touch --out /tmp/review.png
  node tools/fra.mjs do /settings --click "匯出備份" --shot /tmp/after.png
  node tools/fra.mjs offline                        # 飛航模式下每一頁都打得開嗎
  npm run fra -- say 'M. Dupont arrive à 14 h 30.'  # Monsieur Dupont arrive à quatorze heures trente.`;

class Inconclusive extends Error {}
class Usage extends Error {}

function parseArgs(argv) {
  const opts = { _: [], steps: [], path: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      const v = argv[++i];
      if (v === undefined) throw new Usage(`${a} 後面要接一個值`);
      return v;
    };
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--no-build') opts.noBuild = true;
    else if (a === '--slow') opts.slow = true;
    else if (a === '--no-baseline') opts.noBaseline = true;
    else if (a === '--print-baseline') opts.printBaseline = true;
    else if (a === '--touch') opts.touch = true;
    else if (a === '--dark') opts.dark = true;
    else if (a === '--full') opts.full = true;
    else if (a === '--width') opts.width = Number(next());
    else if (a === '--height') opts.height = Number(next());
    else if (a === '--out') opts.out = next();
    else if (a === '--shot') opts.steps.push({ shot: next() });
    else if (a === '--checks') opts.checks = next().split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--only') opts.only = next().split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--path') opts.path.push(next());
    else if (a === '--widths') opts.widths = next().split(',').map(Number);
    else if (a === '--seed') opts.seed = next();
    else if (a === '--click') opts.steps.push({ click: next() });
    else if (a === '--fill') opts.steps.push({ fill: next() });
    else if (a === '--press') opts.steps.push({ press: next() });
    else if (a === '--wait') opts.steps.push({ wait: Number(next()) });
    else if (a.startsWith('--')) throw new Usage(`不認得的選項 ${a}；看 node tools/fra.mjs --help`);
    else opts._.push(a);
  }
  return opts;
}

function featureMap() {
  return JSON.parse(readFileSync(MAP_FILE, 'utf8')).routes;
}

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function build() {
  const vite = join(ROOT, 'node_modules/vite/bin/vite.js');
  if (!existsSync(vite)) throw new Inconclusive('找不到 vite：先執行 npm ci');
  const r = spawnSync(process.execPath, [vite, 'build', '--logLevel', 'error'], { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`vite build 失敗，先修好建置：\n${(r.stdout + r.stderr).trim().slice(-2000)}`);
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
};

function serveDist(port = PORT) {
  if (!existsSync(join(DIST, 'index.html'))) throw new Inconclusive('dist/index.html 不存在：拿掉 --no-build，或先執行 npx vite build');
  const server = createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = normalize(join(DIST, url === '/' ? 'index.html' : url));
    if (!file.startsWith(DIST) || !existsSync(file)) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('not found');
      return;
    }
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(readFileSync(file));
  });
  return new Promise((ok, bad) => {
    server.once('error', (e) =>
      bad(e.code === 'EADDRINUSE' ? new Inconclusive(`${port} 埠被占用：關掉另一個 fra，或用 FRA_PORT=5500 node tools/fra.mjs …`) : e),
    );
    server.listen(port, '127.0.0.1', () => ok(server));
  });
}

async function launch() {
  let chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch {
    throw new Inconclusive('沒有安裝 playwright：執行 npm ci');
  }
  const tries = [];
  if (process.env.FRA_BROWSER_PATH) tries.push(['FRA_BROWSER_PATH', { executablePath: process.env.FRA_BROWSER_PATH }]);
  tries.push(['Playwright 內建的 Chromium', {}], ['電腦上的 Google Chrome', { channel: 'chrome' }]);
  const errors = [];
  for (const [name, opt] of tries) {
    try {
      const browser = await chromium.launch(opt);
      return { browser, name };
    } catch (e) {
      errors.push(`${name}：${String(e.message).split('\n')[0]}`);
    }
  }
  throw new Inconclusive(
    `開不了瀏覽器（${errors.join('；')}）。擇一處理：npx playwright install chromium、安裝 Google Chrome，或設定 FRA_BROWSER_PATH=<Chromium 執行檔>`,
  );
}

async function openPage(browser, path, view, { dark = false, seed = 'fresh' } = {}) {
  const context = await browser.newContext({ ...view, serviceWorkers: 'block', colorScheme: dark ? 'dark' : 'light', locale: 'zh-TW' });
  // 只連本機：字型 CDN、外部 API 之類的對外請求一律擋掉（稽核不花錢、結果不受網路影響）
  await context.route((url) => url.hostname !== '127.0.0.1', (route) => route.abort());
  await context.addInitScript(seedScript(seed));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message)));
  await page.goto(`http://127.0.0.1:${PORT}/#${path}`, { waitUntil: 'load' });
  await page
    .waitForFunction(() => document.querySelector('#root h1') && !document.querySelector('#root .loading'), null, { timeout: 15000 })
    .catch(() => {});
  await page.evaluate(() => document.fonts.ready).catch(() => {});
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
  return { context, page, errors };
}

/* ---------- 三種檢查（在頁面裡執行） ---------- */

function touchProbe() {
  const MIN = 44;
  const SLACK = 0.5; // 小數像素的誤差（例如 43.6）不算；差 0.5px 以上才算不夠
  const SEL = 'a[href], button, select, input:not([type=hidden]), textarea, summary, [role=button], [role=tab], [role=switch], [role=link], [role=checkbox], [role=radio]';
  const describe = (el) => {
    const parts = [];
    for (let n = el; n && n.nodeType === 1 && parts.length < 3; n = n.parentElement) {
      let s = n.tagName.toLowerCase();
      if (n.id && !/^(_r_|:r|\d)/.test(n.id)) s += `#${n.id}`;
      else if (n.classList.length) s += `.${[...n.classList].slice(0, 2).join('.')}`;
      parts.unshift(s);
    }
    return parts.join(' > ');
  };
  const visible = (el) => {
    if (el.closest('[aria-hidden="true"], [inert], .sr-only')) return false;
    const st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.display === 'none' || Number(st.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  // WCAG 2.5.8 的「句子裡的目標」例外：句子中間的連結或發音鍵，旁邊有句子文字時不算
  const INTERACTIVE = 'a, button, label, select, input, textarea, summary, [role=button], [role=link]';
  const inlineInText = (el) => {
    if (!getComputedStyle(el).display.startsWith('inline')) return false;
    let block = el.parentElement;
    while (block && getComputedStyle(block).display.startsWith('inline')) block = block.parentElement;
    if (!block) return false;
    let text = '';
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if (!n.parentElement.closest(INTERACTIVE)) text += n.textContent;
    return text.replace(/\s+/g, '').length >= 2;
  };
  const target = (el) => {
    // 隱藏起來的 checkbox／radio 由外層的 label 接手點擊
    if (el.matches('input[type=checkbox], input[type=radio]')) return el.closest('label') || el;
    return el;
  };
  const owns = (el, hit) => !!hit && (hit === el || el.contains(hit));
  // 用 ::before／::after（position: absolute、inset 為負值）加大的可按範圍：照 CSS 算，不用逐點量（逐點量會被小數像素騙）
  const grow = (el) => {
    const g = { t: 0, r: 0, b: 0, l: 0 };
    for (const pe of ['::before', '::after']) {
      const s = getComputedStyle(el, pe);
      if (s.content === 'none' || s.content === 'normal' || s.position !== 'absolute') continue;
      const out = (v) => (v.endsWith('px') ? Math.max(0, -parseFloat(v)) : 0);
      g.t = Math.max(g.t, out(s.top));
      g.r = Math.max(g.r, out(s.right));
      g.b = Math.max(g.b, out(s.bottom));
      g.l = Math.max(g.l, out(s.left));
    }
    return g;
  };
  const extent = (el) => {
    el.scrollIntoView({ block: 'center', inline: 'center' });
    const r = el.getBoundingClientRect();
    const g = grow(el);
    const cx = Math.min(Math.max(r.left + r.width / 2, 1), innerWidth - 2);
    const cy = Math.min(Math.max(r.top + r.height / 2, 1), innerHeight - 2);
    const covered = !owns(el, document.elementFromPoint(cx, cy));
    return { w: r.width + g.l + g.r, h: r.height + g.t + g.b, covered };
  };
  const seen = new Set();
  const failures = [];
  let checked = 0;
  let exempt = 0;
  for (const raw of document.querySelectorAll(SEL)) {
    const el = target(raw);
    if (seen.has(el) || !visible(el) || el.disabled || el.closest('[disabled]')) continue;
    seen.add(el);
    checked++;
    const r = el.getBoundingClientRect();
    if (r.width >= MIN - SLACK && r.height >= MIN - SLACK) continue;
    if (inlineInText(el)) {
      exempt++;
      continue;
    }
    const e = extent(el);
    if (e.w >= MIN - SLACK && e.h >= MIN - SLACK && !e.covered) continue;
    el.setAttribute('data-fra-fail', '');
    failures.push({
      element: describe(el),
      text: (el.getAttribute('aria-label') || el.textContent || el.value || '').trim().replace(/\s+/g, ' ').slice(0, 30),
      size: `${Math.floor(e.w * 10) / 10}×${Math.floor(e.h * 10) / 10}`,
      covered: !!e.covered,
    });
  }
  scrollTo(0, 0);
  return { checked, exempt, failures };
}

function overflowProbe(W) {
  // 手機模擬下內容撐開時，瀏覽器會把整頁縮小（innerWidth 跟著變大），所以要跟裝置寬度 W 比，不能跟 innerWidth 比
  const doc = document.documentElement;
  const over = Math.max(doc.scrollWidth, innerWidth) - W;
  if (over <= 1) return { over: 0, culprits: [] };
  const clipped = (el) => {
    // 固定在畫面上的（底部選單、提示）跟著被撐大的畫面變寬，不是撐開的原因
    for (let n = el; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).position === 'fixed') return true;
    for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
      const ox = getComputedStyle(n).overflowX;
      if (ox === 'auto' || ox === 'scroll' || ox === 'hidden' || ox === 'clip') return true;
    }
    return false;
  };
  const describe = (el) => {
    let s = el.tagName.toLowerCase();
    if (el.id && !/^(_r_|:r|\d)/.test(el.id)) s += `#${el.id}`;
    else if (el.classList.length) s += `.${[...el.classList].slice(0, 2).join('.')}`;
    const p = el.parentElement;
    return p && p !== document.body ? `${p.tagName.toLowerCase()}${p.classList.length ? '.' + p.classList[0] : ''} > ${s}` : s;
  };
  const culprits = [];
  for (const el of document.body.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    if (r.right > W + 1 && r.width > 0 && !clipped(el)) {
      const inner = [...el.children].some((c) => c.getBoundingClientRect().right > W + 1);
      if (!inner) {
        el.setAttribute('data-fra-fail', '');
        culprits.push({ element: describe(el), right: Math.round(r.right), text: (el.textContent || '').trim().slice(0, 30) });
      }
    }
  }
  return { over, culprits: culprits.slice(0, 8) };
}

const HINT = {
  touch:
    '在 src/styles/app.css（或該頁的 .css）的 @media (pointer: coarse) 區塊補上：按鈕、下拉選單用 min-height／min-width: 44px；' +
    '看起來要維持小的連結，用 position: relative 加 ::after { content: ""; position: absolute; inset: … } 只把可按範圍加大。' +
    '被別的元素蓋住（covered）時先處理重疊。行內文字裡的連結不算。不要為了過檢查把元素藏起來。',
  overflow:
    '長字串加 overflow-wrap: anywhere；flex／grid 子項加 min-width: 0；寬表格放進 .table-scroll（可左右捲動、tabIndex 0）；' +
    '不要在 html／body 用 overflow-x: hidden 把撐開的內容藏起來。',
  axe: '照每一項的說明網址修；只為了過檢查加 aria-hidden 或 role=presentation 不算修好。',
};

async function runAudit(opts) {
  const checks = opts.checks || ALL_CHECKS;
  if (opts.seed && !SEEDS[opts.seed]) throw new Usage(`沒有 ${opts.seed} 這種狀態；可用 ${Object.keys(SEEDS).join('、')}`);
  const bad = checks.filter((c) => !ALL_CHECKS.includes(c));
  if (bad.length) throw new Usage(`不認得的檢查 ${bad.join('、')}；可用 ${ALL_CHECKS.join('、')}`);
  let targets = featureMap();
  if (opts.only) {
    const unknown = opts.only.filter((id) => !targets.some((t) => t.id === id));
    if (unknown.length) throw new Usage(`功能地圖沒有 ${unknown.join('、')}；看 node tools/fra.mjs routes`);
    targets = targets.filter((t) => opts.only.includes(t.id));
  }
  const pages = opts.path.length
    ? opts.path.map((p) => ({ id: 'path', path: p, seed: opts.seed || 'fresh' }))
    : targets.flatMap((t) => t.paths.flatMap((p) => (opts.seed ? [opts.seed] : t.seeds || ['fresh']).map((seed) => ({ id: t.id, path: p, seed }))));
  if (!opts.noBuild && !process.env.FRA_DIST) build();
  const server = await serveDist();
  const { browser, name } = await launch().catch((e) => {
    server.close();
    throw e;
  });
  const out = resolve(ROOT, opts.out || join('.fra-evidence', `audit-${stamp()}`));
  mkdirSync(out, { recursive: true });
  const axeSource = checks.includes('axe') ? readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8') : '';
  const results = [];
  try {
    for (const pg of pages) {
      const row = { id: pg.id, path: pg.path, seed: pg.seed, problems: [] };
      if (checks.includes('touch') || checks.includes('axe')) {
        const { context, page, errors } = await openPage(browser, pg.path, VIEW.phone, { seed: pg.seed });
        row.title = await page.title();
        if (errors.length) row.pageErrors = errors;
        if (checks.includes('touch')) {
          const t = await page.evaluate(touchProbe);
          row.touch = { checked: t.checked, exempt: t.exempt, failures: t.failures.length };
          for (const f of t.failures)
            row.problems.push({ check: 'touch', key: f.element, message: `可按範圍 ${f.size}（要 44×44）${f.covered ? '，中心被別的元素蓋住' : ''}：${f.element}「${f.text}」` });
        }
        if (checks.includes('axe')) {
          await page.addScriptTag({ content: axeSource });
          const v = await page.evaluate(async () => {
            const r = await window.axe.run(document, { resultTypes: ['violations'] });
            return r.violations.map((x) => ({ id: x.id, impact: x.impact, help: x.help, url: x.helpUrl, nodes: x.nodes.slice(0, 3).map((n) => n.target.join(' ')) }));
          });
          row.axe = { violations: v.length };
          for (const x of v) row.problems.push({ check: 'axe', key: x.id, message: `${x.id}（${x.impact}）${x.help}：${x.nodes.join('、')} → ${x.url}` });
        }
        if (row.problems.length) await shotWithMarks(page, join(out, `${slug(pg.path)}-${pg.seed}-phone.png`));
        await context.close();
      }
      if (checks.includes('overflow')) {
        for (const width of opts.widths || [320]) {
          const { context, page } = await openPage(browser, pg.path, { ...VIEW.narrow, viewport: { width, height: 640 } }, { seed: pg.seed });
          const o = await page.evaluate(overflowProbe, width);
          row.overflow = { ...(row.overflow || {}), [width]: o.over };
          if (o.over > 0) {
            const who = o.culprits.map((c) => `${c.element}（右緣 ${c.right}px${c.text ? `「${c.text}」` : ''}）`).join('、') || '（找不到單一元素）';
            row.problems.push({ check: 'overflow', key: o.culprits[0]?.element || '(page)', message: `${width} 寬整頁撐開 ${o.over}px：${who}` });
            await shotWithMarks(page, join(out, `${slug(pg.path)}-${pg.seed}-${width}.png`));
          }
          await context.close();
        }
      }
      results.push(row);
    }
  } finally {
    await browser.close();
    server.close();
  }
  const baseline = opts.noBaseline ? [] : loadBaseline();
  const today = new Date().toISOString().slice(0, 10);
  const used = new Set();
  for (const row of results) {
    for (const p of row.problems) {
      const hit = baseline.find((b) => b.check === p.check && b.element === p.key);
      if (hit) {
        used.add(hit);
        p.known = true;
        if (hit.until && hit.until < today) p.expired = hit.until;
      }
    }
    row.newProblems = row.problems.filter((p) => !p.known || p.expired);
  }
  const failed = results.filter((r) => r.newProblems.length);
  if (!opts.json && !opts.printBaseline) for (const r of results) printRowClassified(r);
  const knownCount = results.reduce((n, r) => n + r.problems.filter((p) => p.known && !p.expired).length, 0);
  const gone = baseline.filter((b) => !used.has(b) && checks.includes(b.check) && !opts.only && !opts.path.length);
  const report = {
    tool: 'fra audit',
    browser: name,
    checks,
    pages: results.length,
    failedPages: failed.length,
    knownProblems: knownCount,
    fixedBaselineEntries: gone.map((b) => `${b.check} ${b.element}`),
    hints: Object.fromEntries(checks.map((c) => [c, HINT[c]])),
    results,
    evidence: out,
  };
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2));
  if (opts.printBaseline) {
    const seen = new Map();
    for (const r of results)
      for (const p of r.problems) {
        const k = `${p.check} ${p.key}`;
        if (!seen.has(k)) seen.set(k, { check: p.check, element: p.key, example: `#${r.path} ${p.message}`.slice(0, 160), reason: '（寫原因）', until: '（到期日）' });
      }
    console.log(JSON.stringify([...seen.values()], null, 2));
    return failed.length ? EXIT.fail : EXIT.ok;
  }
  if (opts.json) console.log(JSON.stringify(report, null, 2));
  else {
    // 新問題依元素整理：verify 只印這一段到最後，Mac 跑一次就看得到全部（不是只有最後一頁）
    const summary = summaryLines(groupNewProblems(results));
    if (summary.length) console.log(`\n${summary.join('\n')}`);
    const verdict = failed.length ? `${failed.length} 個網址有新問題` : '沒有新問題';
    console.log(`\n${failed.length ? '✗' : '✓'} ${results.length} 個網址、檢查 ${checks.join('、')}：${verdict}（已知 ${knownCount} 項列在 docs/features/audit-baseline.json；瀏覽器：${name}）`);
    const kinds = new Set(failed.flatMap((r) => r.newProblems.map((p) => p.check)));
    for (const c of kinds) console.log(`  怎麼修 ${c}：${HINT[c]}`);
    if (results.some((r) => r.problems.some((p) => p.expired)))
      console.log('  有例外過期了：修好它，或請 Willis 決定要不要延長 audit-baseline.json 的 until（agent 不要自己改這個檔）');
    if (gone.length) console.log(`  這些已知問題這次沒出現，修好了就從 audit-baseline.json 拿掉：${gone.map((b) => b.element).join('、')}`);
    console.log(`  證據：${out}`);
  }
  return failed.length ? EXIT.fail : EXIT.ok;
}

function loadBaseline() {
  if (!existsSync(BASELINE_FILE)) return [];
  return JSON.parse(readFileSync(BASELINE_FILE, 'utf8')).known || [];
}

function slug(path) {
  return path.replace(/^\//, '').replace(/[^\w-]+/g, '_') || 'home';
}

async function shotWithMarks(page, file) {
  await page.addStyleTag({ content: '[data-fra-fail]{outline:3px solid #e11d48 !important;outline-offset:1px !important}' }).catch(() => {});
  await page.evaluate(() => document.querySelector('[data-fra-fail]')?.scrollIntoView({ block: 'center' })).catch(() => {});
  await page.screenshot({ path: file.replace(/\.png$/, '.jpg'), type: 'jpeg', quality: 70, scale: 'css' }).catch(() => {});
}

function printRowClassified(row) {
  const fresh = row.newProblems.length;
  const known = row.problems.length - fresh;
  const mark = fresh ? '✗' : '✓';
  const parts = [];
  if (row.touch) parts.push(`touch ${row.touch.checked} 個${row.touch.exempt ? `（句子裡的連結 ${row.touch.exempt} 個不算）` : ''}`);
  if (row.overflow) parts.push(`overflow ${Object.entries(row.overflow).map(([w, o]) => `${w}:${o}px`).join(' ')}`);
  if (row.axe) parts.push(`axe ${row.axe.violations} 項`);
  console.log(`${mark} #${row.path}${row.seed !== 'fresh' ? ` [${row.seed}]` : ''}  ${parts.join('，')}${fresh ? `，新問題 ${fresh} 項` : ''}${known ? `，已知 ${known} 項` : ''}`);
  const shown = new Set();
  for (const p of row.newProblems) {
    const k = `${p.check} ${p.key}`;
    if (shown.has(k)) continue;
    shown.add(k);
    const same = row.newProblems.filter((q) => q.check === p.check && q.key === p.key).length;
    console.log(`    [${p.check}] ${p.expired ? `例外 ${p.expired} 已過期：` : ''}${p.message}${same > 1 ? `（同類 ${same} 個）` : ''}`);
  }
}

/* ---------- 其他指令 ---------- */

/** 比對內容裡的句子用的寫法：組合好的字、空白一個 */
const sayKey = (t) => String(t).normalize('NFC').replace(/\s+/g, ' ').trim();

/**
 * 課文、範例課、單字卡裡這一句有沒有 say（內容卡寫的念法）：有的話回傳 { say, file }。
 * 會話、例句、練習題（fr＋say）、單字卡（lemma＋say、例句 ex.fr＋ex.say）都找。
 */
function sayInContent(text) {
  const want = sayKey(text);
  for (const dir of ['content/lessons', 'content/samples', 'content/vocab']) {
    const abs = join(ROOT, dir);
    if (!existsSync(abs)) continue;
    for (const name of readdirSync(abs).sort()) {
      if (!name.endsWith('.json')) continue;
      let found = null;
      const walk = (v) => {
        if (found || !v || typeof v !== 'object') return;
        if (Array.isArray(v)) return v.forEach(walk);
        if (typeof v.say === 'string' && [v.fr, v.lemma].some((x) => typeof x === 'string' && sayKey(x) === want)) found = v.say;
        Object.values(v).forEach(walk);
      };
      try {
        walk(JSON.parse(readFileSync(join(abs, name), 'utf8')));
      } catch {
        continue;
      }
      if (found) return { say: found, file: `${dir}/${name}` };
    }
  }
  return null;
}

/**
 * say：印出實際送給語音引擎的字串，一行一段。網站的 speak 用同一套（src/lib/say.mjs 的 spokenChunks：縮寫與符號換成念法、照標點分段）；
 * 課文裡這一句有 say 就念 say（和網站一樣）。--slow 用慢速的分段門檻。
 */
async function cmdSay(opts) {
  const text = opts._.slice(1).join(' ').trim();
  if (!text) throw new Usage("say 後面要接一句法文，例如 npm run fra -- say 'M. Dupont arrive à 14 h 30.'");
  const found = sayInContent(text);
  const chunks = spokenChunks(found ? found.say : text, opts.slow ? 0.6 : 0.9);
  if (opts.json) console.log(JSON.stringify({ text, say: found?.say ?? null, from: found?.file ?? null, chunks }, null, 2));
  else {
    if (found) console.error(`（${found.file} 裡這一句有 say，念 say）`);
    for (const c of chunks) console.log(c);
  }
  return EXIT.ok;
}

async function cmdRoutes(opts) {
  const map = featureMap();
  if (opts.json) console.log(JSON.stringify(map, null, 2));
  else for (const r of map) console.log(`${r.id.padEnd(9)} ${r.paths.map((p) => `#${p}`).join(' ').padEnd(36)} ${r.title}｜${r.reach}`);
  return EXIT.ok;
}

async function cmdDoctor(opts) {
  const items = [];
  items.push({ item: 'dist/index.html', ok: existsSync(join(DIST, 'index.html')), fix: 'npx vite build（audit 預設會自己建置）' });
  let pw = false;
  try {
    await import('playwright');
    pw = true;
  } catch {}
  items.push({ item: 'playwright 套件', ok: pw, fix: 'npm ci' });
  let browserName = '';
  if (pw) {
    try {
      const { browser, name } = await launch();
      browserName = name;
      await browser.close();
    } catch (e) {
      browserName = e.message;
    }
  }
  items.push({ item: '瀏覽器', ok: pw && !browserName.startsWith('開不了'), detail: browserName, fix: 'npx playwright install chromium，或安裝 Google Chrome' });
  let portFree = true;
  try {
    const s = await serveDist().catch((e) => {
      if (e instanceof Inconclusive && /埠/.test(e.message)) portFree = false;
      return null;
    });
    s?.close();
  } catch {}
  items.push({ item: `${PORT} 埠`, ok: portFree, fix: `關掉占用 ${PORT} 的程式，或設 FRA_PORT` });
  const ok = items.every((i) => i.ok);
  if (opts.json) console.log(JSON.stringify({ ok, items }, null, 2));
  else for (const i of items) console.log(`${i.ok ? '✓' : '✗'} ${i.item}${i.detail ? `（${i.detail}）` : ''}${i.ok ? '' : `　→ ${i.fix}`}`);
  return ok ? EXIT.ok : EXIT.inconclusive;
}

async function cmdServe(opts) {
  if (!opts.noBuild) build();
  await serveDist();
  console.log(`法文自學教室（稽核用）：http://127.0.0.1:${PORT}/　Ctrl+C 結束`);
  await new Promise(() => {});
}

function viewFrom(opts) {
  const base = opts.touch ? VIEW.phone : VIEW.desktop;
  const width = opts.width || base.viewport.width;
  const height = opts.height || base.viewport.height;
  return { ...base, viewport: { width, height } };
}

async function cmdShot(opts) {
  const path = opts._[1];
  if (!path) throw new Usage('shot 要接網址，例如 node tools/fra.mjs shot /lessons/1 --out /tmp/l11.png');
  if (!opts.noBuild) build();
  const server = await serveDist();
  const { browser } = await launch().catch((e) => (server.close(), Promise.reject(e)));
  try {
    const { page, errors } = await openPage(browser, path, viewFrom(opts), { dark: opts.dark, seed: opts.seed || 'fresh' });
    const file = resolve(opts.out || join(ROOT, '.fra-evidence', `shot-${slug(path)}-${stamp()}.png`));
    mkdirSync(dirname(file), { recursive: true });
    await page.screenshot({ path: file, fullPage: !!opts.full });
    const info = { path, title: await page.title(), file, viewport: viewFrom(opts).viewport, pageErrors: errors };
    console.log(opts.json ? JSON.stringify(info, null, 2) : `已截圖：${file}（${info.title}）${errors.length ? `\n頁面錯誤：${errors.join('；')}` : ''}`);
    return errors.length ? EXIT.fail : EXIT.ok;
  } finally {
    await browser.close();
    server.close();
  }
}

async function cmdDo(opts) {
  const path = opts._[1];
  if (!path || !opts.steps.length) throw new Usage('do 要接網址和至少一個步驟，例如 node tools/fra.mjs do /review/all --click "顯示答案"');
  if (!opts.noBuild) build();
  const server = await serveDist();
  const { browser } = await launch().catch((e) => (server.close(), Promise.reject(e)));
  const log = [];
  let status = EXIT.ok;
  try {
    const { page, errors } = await openPage(browser, path, viewFrom(opts), { dark: opts.dark, seed: opts.seed || 'fresh' });
    const focus = () =>
      page.evaluate(() => {
        const a = document.activeElement;
        if (!a || a === document.body) return '（焦點在頁面最上層 body）';
        return `${a.tagName.toLowerCase()}${a.id ? '#' + a.id : ''}「${(a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 30)}」`;
      });
    // 先找名稱完全一樣的按鈕、連結；找不到再找名稱包含這段字的（例如「顯示答案 空白鍵」）
    const locate = async (s) => {
      if (s.startsWith('css=')) return page.locator(s.slice(4)).first();
      const exact = page.getByRole('button', { name: s, exact: true }).or(page.getByRole('link', { name: s, exact: true }));
      if (await exact.count()) return exact.first();
      return page.getByRole('button', { name: s }).or(page.getByRole('link', { name: s })).or(page.getByText(s)).first();
    };
    for (const step of opts.steps) {
      const entry = { step };
      try {
        if (step.click) await (await locate(step.click)).click({ timeout: 5000 });
        else if (step.fill) {
          const [label, ...rest] = step.fill.split('=');
          await page.getByLabel(label, { exact: true }).first().fill(rest.join('='), { timeout: 5000 });
        } else if (step.press) await page.keyboard.press(step.press);
        else if (step.wait) await page.waitForTimeout(step.wait);
        else if (step.shot) {
          mkdirSync(dirname(resolve(step.shot)), { recursive: true });
          await page.screenshot({ path: resolve(step.shot), fullPage: !!opts.full });
        }
        await page.waitForTimeout(150);
        entry.ok = true;
      } catch (e) {
        entry.ok = false;
        entry.error = String(e.message).split('\n')[0];
        if (step.click || step.fill) {
          const names = await page.evaluate(() =>
            [...document.querySelectorAll('button, a[href], [role=button], label')]
              .filter((el) => el.getBoundingClientRect().width > 0)
              .map((el) => (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' '))
              .filter((t) => t && t.length <= 20),
          );
          entry.error += `。這頁看得到的按鈕、連結、標籤：${[...new Set(names)].slice(0, 20).join('、')}（選擇器寫 css=… 也可以）`;
        }
        status = EXIT.fail;
      }
      entry.focus = await focus();
      entry.url = page.url().replace(`http://127.0.0.1:${PORT}/`, '');
      log.push(entry);
      if (!entry.ok) break;
    }
    const result = { path, steps: log, pageErrors: errors };
    if (opts.json) console.log(JSON.stringify(result, null, 2));
    else {
      for (const e of log)
        console.log(`${e.ok ? '✓' : '✗'} ${JSON.stringify(e.step)}　焦點：${e.focus}　網址：${e.url}${e.ok ? '' : `\n    ${e.error}`}`);
      if (errors.length) console.log(`頁面錯誤：${errors.join('；')}`);
    }
    return errors.length ? EXIT.fail : status;
  } finally {
    await browser.close();
    server.close();
  }
}

/* ---------- 離線實測 ---------- */

/**
 * 開一次網站、等 service worker 接管，切成離線，再依序打開功能地圖的每個網址（含種子狀態）：
 * 每一頁都要畫出自己的大標題（routes.json 的 h1）、沒有頁面錯誤，也不能停在「載入中」。
 * 只有這個指令讓 service worker 跑；稽核、截圖都擋掉它（量的是目前的程式，不是快取）。
 */
async function cmdOffline(opts) {
  if (!opts.noBuild) build();
  const server = await serveDist();
  // 開不了瀏覽器時也要關掉伺服器，不然程式不會結束
  const { browser, name } = await launch().catch((e) => {
    server.close();
    throw e;
  });
  const rows = [];
  let serverOpen = true;
  const closeServer = () => {
    if (serverOpen) server.close();
    serverOpen = false;
  };
  try {
    const context = await browser.newContext({ ...VIEW.phone, serviceWorkers: 'allow', locale: 'zh-TW' });
    // 打不開的頁不要每一步都等預設的 30 秒：整個指令要在總舖師驗收的時限內結束
    context.setDefaultTimeout(15000);
    await context.route((url) => url.hostname !== '127.0.0.1', (route) => route.abort());
    const first = await context.newPage();
    await first.goto(`http://127.0.0.1:${PORT}/#/`, { waitUntil: 'load' });
    // 第一次開：service worker 下載完預先下載的檔案、接管這一頁，才算離線版準備好
    const ready = await first
      .waitForFunction(() => !!navigator.serviceWorker && navigator.serviceWorker.controller !== null, null, { timeout: 60000 })
      .then(() => true, () => false);
    if (!ready) throw new Error('60 秒內 service worker 沒有接管頁面：離線版沒有準備好（看 scripts/fra-pwa.mjs 與 src/lib/pwa.ts 的註冊）');
    await first.close();
    // 真的離線：伺服器也關掉（只靠瀏覽器的離線模式，預先下載清單漏掉的檔仍可能從伺服器拿到）
    closeServer();
    await context.setOffline(true);

    // 每一頁從乾淨的狀態開始：先清掉這個瀏覽器的紀錄，再寫進這次要的種子（只在這一頁有效，不會疊到下一頁）
    const stateScript = (seed) =>
      `(() => { if (sessionStorage.getItem('fra-offline-state')) return; sessionStorage.setItem('fra-offline-state', '1'); localStorage.clear(); })();` +
      (seed === 'fresh' ? '' : seedScript(seed));
    // 整個指令的期限（總舖師驗收給 900 秒）：時間到了剩下的頁不再開，直接算沒過
    const deadline = Date.now() + 600_000;
    const visit = async (r, path, seed) => {
      if (Date.now() > deadline) {
        rows.push({ id: r.id, path, seed, ok: false, h1: '', errors: ['時間到（整個指令超過 10 分鐘），沒有打開'] });
        return;
      }
      const page = await context.newPage();
      await page.addInitScript(stateScript(seed));
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e.message)));
      let h1 = '';
      try {
        await page.goto(`http://127.0.0.1:${PORT}/#${path}`, { waitUntil: 'load', timeout: 15000 });
        await page
          .waitForFunction(() => document.querySelector('#root main h1') && !document.querySelector('#root .loading'), null, { timeout: 15000 })
          .catch(() => {});
        h1 = ((await page.textContent('#root main h1', { timeout: 1000 }).catch(() => '')) || '').replace(/\s+/g, ' ').trim();
      } catch (e) {
        errors.push(String(e.message).split('\n')[0]);
      }
      await page.close();
      const ok = !errors.length && !!r.h1 && h1.includes(r.h1);
      rows.push({ id: r.id, path, seed, ok, h1, errors });
    };
    const routes = featureMap();
    for (const r of routes) for (const path of r.paths) await visit(r, path, 'fresh');
    // 有種子的頁面（例如上完課、有到期卡片）也離線打開一次：種子在每次載入前寫進這個瀏覽器的儲存
    const seeded = [...new Set(routes.flatMap((r) => (r.seeds || []).filter((s) => s !== 'fresh')))];
    for (const seed of seeded)
      for (const r of routes.filter((x) => (x.seeds || []).includes(seed))) for (const path of r.paths) await visit(r, path, seed);
    await context.close();
  } finally {
    try {
      await browser.close();
    } finally {
      closeServer();
    }
  }
  const failed = rows.filter((r) => !r.ok);
  if (opts.json) console.log(JSON.stringify({ tool: 'fra offline', browser: name, rows }, null, 2));
  else {
    for (const r of rows)
      console.log(`${r.ok ? '✓' : '✗'} #${r.path}${r.seed !== 'fresh' ? ` [${r.seed}]` : ''}  ${r.ok ? `大標題「${r.h1}」` : `大標題「${r.h1 || '（沒有）'}」${r.errors.length ? `，錯誤：${r.errors.join('；').slice(0, 200)}` : ''}`}`);
    console.log(`\n${failed.length ? '✗' : '✓'} 離線打開 ${rows.length} 個網址：${failed.length ? `${failed.length} 個打不開或畫不出來` : '都畫得出來'}（瀏覽器：${name}）`);
    if (failed.length) console.log('  怎麼修：看 scripts/fra-pwa.mjs 的預先下載清單（懶載入的頁面與課文要在裡面）、scripts/sw-template.js 的離線規則');
  }
  return failed.length ? EXIT.fail : EXIT.ok;
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    return EXIT.usage;
  }
  const cmd = opts._[0];
  if (opts.help || !cmd) {
    console.log(HELP());
    return cmd || opts.help ? EXIT.ok : EXIT.usage;
  }
  const table = { routes: cmdRoutes, doctor: cmdDoctor, serve: cmdServe, shot: cmdShot, do: cmdDo, audit: runAudit, offline: cmdOffline, say: cmdSay };
  if (!table[cmd]) {
    console.error(`不認得的指令 ${cmd}；看 node tools/fra.mjs --help`);
    return EXIT.usage;
  }
  try {
    return await table[cmd](opts);
  } catch (e) {
    if (e instanceof Usage) {
      console.error(e.message);
      return EXIT.usage;
    }
    if (e instanceof Inconclusive) {
      console.error(`無法判斷：${e.message}`);
      // 總舖師的驗收看到 INCONCLUSIVE 開頭的行或結束碼 78，這一項就標 inconclusive（不算通過、也不算失敗）
      console.log(`INCONCLUSIVE ${e.message}`);
      return EXIT.inconclusive;
    }
    console.error(e.stack || e.message);
    return EXIT.fail;
  }
}

process.exitCode = await main();
