#!/usr/bin/env node
// 課多了測試照樣全過（F-05）：測試不能寫死「1 課」「9 張卡」「幾個檔」，之後的內容卡加課時才不會一加就紅。
// npm run verify 的一步（「44 課假資料（scale-check）」，tools/verify.mjs），失敗 verify 就失敗；也可以單獨跑。
// 做法：
//   1. 把工作區現在的檔案複製到暫存資料夾：git ls-files -co --exclude-standard（git 追蹤的＋沒追蹤但沒被 .gitignore 擋的；
//      還沒 commit 的改動也算，刪掉的不算）。不碰工作區，也不把假資料留在 repo。
//   2. node_modules：暫存複本裡是真的資料夾，套件一個一個連結過去；vitest、vite 的快取（.vitest-cache、.vite、.vite-temp）不連結，
//      寫在暫存資料夾裡，跑完一起刪（不會讓真的 node_modules/.vitest-cache 每跑一次就變大）。
//   3. 用第 1 課和它的單字卡複製出還沒有的課（預設補到第 44 課；卡片 id 接著現有的最大號往下編，lemmas 與課文裡的卡片 id 跟著換），
//      補登 id、跑一次內容檢查（假資料本身要過 new-word、locked-id）。
//   4. 暫存複本自己是一個 git repo：git 追蹤的檔照樣追蹤、沒追蹤的照樣沒追蹤（殘留檢查只看 git 追蹤的檔，和真的 repo 一樣），
//      加上補出來的假課。
//   5. 用 node（process.execPath）＋vitest 的進入點跑全部測試（不經過 npx），環境變數 FRA_SCALE_CHECK=1
//      （tests/scale-check.test.ts 看到它就不再開一層 scale-check）；TMPDIR 也指到暫存資料夾裡（測試建的暫存檔一起刪）。
// 跑完、失敗、被 Ctrl+C（SIGINT）或 kill（SIGTERM）中斷都刪掉暫存資料夾：中斷時先停掉跑測試的程序，等它結束再刪。
// 用法：node tools/scale-check.mjs [--lessons 44] [--keep]（--keep：留著暫存資料夾，印出路徑，查失敗用）
// 結束碼對齊總舖師：0 全部通過、1 有測試失敗（或假資料沒過內容檢查）、2 用法錯誤、130／143 被 Ctrl+C／kill 中斷、
// 78 驗不了（不是 git 的複本、沒有 node_modules、測試沒跑完：印出 INCONCLUSIVE 開頭的行）
import { spawn, spawnSync } from 'node:child_process';
import {
  chmodSync, copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, rmSync, statSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const INCONCLUSIVE = 78;
const CARD = /^(a1|a2|b1)-(\d{4})$/;
/** 被中斷時的結束碼（128＋訊號的編號） */
const SIGNAL_EXIT = { SIGINT: 130, SIGTERM: 143 };

/** 跑外部程式的環境：拿掉外面的 GIT_ 環境變數（在 git hook 裡跑時 GIT_DIR、GIT_INDEX_FILE 會指到 repo 本身） */
function cleanEnv() {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (k.startsWith('GIT_')) delete env[k];
  return env;
}

function run(cmd, args, opts = {}) {
  return spawnSync(cmd, args, { encoding: 'utf8', env: cleanEnv(), maxBuffer: 64 * 1024 * 1024, ...opts });
}

/** git ls-files（-z：中文檔名不加引號）列出的檔，只留工作區裡真的有的檔（刪掉的、子 repo 的資料夾不算） */
function lsFiles(root, args) {
  const r = run('git', ['ls-files', '-z', ...args], { cwd: root });
  if (r.status !== 0) throw new Error(`git ls-files 失敗：${(r.stderr || r.error?.message || '').trim()}`);
  return [...new Set(r.stdout.split('\0').filter(Boolean))].filter((f) => {
    try {
      const st = lstatSync(join(root, f));
      return st.isFile() || st.isSymbolicLink();
    } catch {
      return false;
    }
  });
}

/** 工作區現在的檔案（相對路徑）：git 追蹤的＋沒追蹤但沒被 .gitignore 擋的（git ls-files -co --exclude-standard）；刪掉的不算 */
export function workingFiles(root) {
  return lsFiles(root, ['-co', '--exclude-standard']);
}

/** git 追蹤、工作區裡也還在的檔（相對路徑） */
export function trackedFiles(root) {
  return lsFiles(root, ['-c']);
}

/** 把工作區現在的檔案（workingFiles）複製到 dir：內容是工作區現在的、執行權限照舊；回傳複製了幾個檔 */
export function copyWorkingTree(root, dir, files = workingFiles(root)) {
  for (const f of files) {
    const from = join(root, f);
    const to = join(dir, f);
    mkdirSync(dirname(to), { recursive: true });
    const st = lstatSync(from);
    if (st.isSymbolicLink()) symlinkSync(readlinkSync(from), to);
    else {
      copyFileSync(from, to);
      chmodSync(to, st.mode & 0o777);
    }
  }
  return files.length;
}

/** node_modules 裡不連結的：vitest、vite 的快取與暫存檔（暫存複本自己寫一份，跑完跟著刪） */
export const NODE_MODULES_CACHES = new Set(['.vitest-cache', '.vite', '.vite-temp', '.cache']);

/**
 * 暫存複本的 node_modules：真的資料夾，套件（含 .bin、@scope）一個一個連結到 root 的 node_modules；快取不連結。
 * 整個 node_modules 連結過去的話，vitest 的 .vitest-cache、vite 的 .vite 會寫進真的 node_modules。回傳連結了幾個。
 */
export function linkNodeModules(root, dir) {
  const from = join(root, 'node_modules');
  const to = join(dir, 'node_modules');
  mkdirSync(to, { recursive: true });
  let n = 0;
  for (const name of readdirSync(from)) {
    if (NODE_MODULES_CACHES.has(name)) continue;
    const target = join(from, name);
    const type = process.platform === 'win32' ? (statSync(target).isDirectory() ? 'junction' : 'file') : undefined;
    symlinkSync(target, join(to, name), type);
    n++;
  }
  return n;
}

/** 跑全部測試的指令：node＋vitest 的進入點（不經過 npx）；vitest 的模組快取（fsModuleCachePath）放在暫存資料夾 tmp 裡 */
export function vitestCommand(dir, tmp) {
  return { cmd: process.execPath, args: [join(dir, 'node_modules', 'vitest', 'vitest.mjs'), 'run', '--fsModuleCachePath', join(tmp, 'vitest-cache')] };
}

const pad = (n) => String(n).padStart(3, '0');

/** 把物件裡等於舊卡片 id 的字串換成新的 id（meta.words、單字區塊的 id、lemmas 裡寫的卡片 id） */
function remapIds(value, map) {
  if (typeof value === 'string') return map.get(value) ?? value;
  if (Array.isArray(value)) return value.map((v) => remapIds(v, map));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, remapIds(v, map)]));
  return value;
}

/**
 * 在 dir（工作區的複本）裡補課：第 1 課的課文與單字卡複製到還沒有的課次（2～lessons），回傳補了幾課、幾張卡、現在一共幾張卡、
 * 補出來的檔（相對路徑）。單字卡 id 接著 a1 現有的最大號往下編（a1-0010、a1-0011…），lesson 寫新的課次；
 * 課文的 meta.id、meta.words 與裡面寫到的卡片 id 跟著換。
 */
export function addFakeLessons(dir, lessons) {
  const lessonDir = join(dir, 'content/lessons');
  const vocabDir = join(dir, 'content/vocab');
  const lesson1 = JSON.parse(readFileSync(join(lessonDir, '001.json'), 'utf8'));
  const vocab1 = JSON.parse(readFileSync(join(vocabDir, '001.json'), 'utf8'));
  let next = 0;
  let total = 0;
  for (const f of readdirSync(vocabDir).filter((x) => /^\d{3}\.json$/.test(x)))
    for (const it of JSON.parse(readFileSync(join(vocabDir, f), 'utf8')).items) {
      total++;
      const m = CARD.exec(it.id);
      if (m && m[1] === 'a1') next = Math.max(next, Number(m[2]));
    }
  let added = 0;
  let cards = 0;
  const files = [];
  for (let n = 2; n <= lessons; n++) {
    if (existsSync(join(lessonDir, `${pad(n)}.json`))) continue;
    const map = new Map();
    const items = vocab1.items.map((it) => {
      next++;
      const id = `a1-${String(next).padStart(4, '0')}`;
      map.set(it.id, id);
      return { ...it, id, lesson: n };
    });
    const doc = remapIds(lesson1, map);
    doc.meta = { ...doc.meta, id: n };
    writeFileSync(join(lessonDir, `${pad(n)}.json`), `${JSON.stringify(doc, null, 2)}\n`);
    writeFileSync(join(vocabDir, `${pad(n)}.json`), `${JSON.stringify({ ...vocab1, items }, null, 2)}\n`);
    files.push(`content/lessons/${pad(n)}.json`, `content/vocab/${pad(n)}.json`);
    added++;
    cards += items.length;
  }
  return { added, cards, total: total + cards, files };
}

/** 刪掉暫存資料夾：跑測試的主程序結束後，它開的 worker 可能還在寫最後幾個檔（刪到一半又多出檔案，ENOTEMPTY），等一下再刪 */
async function removeTmp(dir) {
  for (let left = 50; ; left--) {
    try {
      rmSync(dir, { recursive: true, force: true });
      return;
    } catch (e) {
      if (!left || !['ENOTEMPTY', 'EBUSY', 'EPERM'].includes(e.code)) throw e;
      await new Promise((r) => setTimeout(r, 100));
    }
  }
}

/** 讓事件迴圈轉一圈：收到的 Ctrl+C、kill 在這裡才處理得到（同步的步驟之間檢查一次） */
const tick = () => new Promise((r) => setImmediate(r));

async function main(argv) {
  let lessons = 44;
  let keep = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--keep') keep = true;
    else if (a === '--lessons' && /^[1-9]\d*$/.test(argv[i + 1] ?? '')) lessons = Number(argv[++i]);
    else {
      console.error('用法：node tools/scale-check.mjs [--lessons 44] [--keep]');
      return 2;
    }
  }
  if (!existsSync(join(ROOT, 'node_modules', 'vitest', 'vitest.mjs'))) {
    console.log('INCONCLUSIVE scale-check：沒有 node_modules（先跑 npm ci），跑不了測試');
    return INCONCLUSIVE;
  }
  const head = run('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT });
  let files;
  let tracked;
  try {
    if (head.status !== 0) throw new Error((head.stderr || head.error?.message || '').trim());
    files = workingFiles(ROOT);
    tracked = trackedFiles(ROOT);
  } catch (e) {
    console.log(`INCONCLUSIVE scale-check：這裡不是 git 的複本，列不出工作區的檔（${e instanceof Error ? e.message : e}）`);
    return INCONCLUSIVE;
  }
  const changed = run('git', ['status', '--porcelain'], { cwd: ROOT }).stdout.split('\n').filter(Boolean).length;

  const tmp = mkdtempSync(join(tmpdir(), 'fra-scale-'));
  const dir = join(tmp, 'repo');
  const started = Date.now();
  /** 跑測試的程序（中斷時要先停掉它，再刪暫存資料夾） */
  let child = null;
  /** 收到的中斷訊號 */
  let stopped = null;
  const onSignal = (sig) => {
    if (stopped) return;
    stopped = sig;
    console.log(`\nscale-check：收到 ${sig}，停掉跑測試的程序、刪掉暫存資料夾…`);
    if (child && child.exitCode === null && child.signalCode === null) {
      child.kill(sig);
      // 5 秒還沒停就強制停掉
      setTimeout(() => child?.kill('SIGKILL'), 5000).unref();
    }
  };
  process.on('SIGINT', onSignal);
  process.on('SIGTERM', onSignal);
  /**
   * Ctrl+C 會同時送給 scale-check 和它開的程序；那個程序可能先結束，這裡才處理到自己的訊號（Mac 驗收 A-0078）。
   * 所以程序不正常結束時，最多等 500 毫秒看自己有沒有也收到，再決定是被中斷還是失敗
   */
  const lateSignal = async () => {
    for (let t = Date.now(); !stopped && Date.now() - t < 500; ) await new Promise((r) => setTimeout(r, 10));
    return stopped;
  };
  const interrupted = () => {
    console.log(`scale-check：被 ${stopped} 中斷（${stopped === 'SIGINT' ? 'Ctrl+C' : 'kill'}），沒有跑完${keep ? '' : '；刪掉暫存資料夾'}`);
    return SIGNAL_EXIT[stopped] ?? 1;
  };
  try {
    // 1. 工作區現在的檔案（還沒 commit 的改動也算）
    mkdirSync(dir);
    copyWorkingTree(ROOT, dir, files);
    // 2. node_modules：真的資料夾，套件一個一個連結；快取寫在暫存複本裡
    linkNodeModules(ROOT, dir);
    await tick();
    if (stopped) return interrupted();
    // 3. 補課、補登 id、內容檢查（假資料本身要過）
    const fake = addFakeLessons(dir, lessons);
    const lock = run(process.execPath, ['tools/check-fr.mjs', '--lock'], { cwd: dir });
    const check = lock.status === 0 ? run(process.execPath, ['tools/check-fr.mjs'], { cwd: dir }) : lock;
    await tick();
    if (stopped) return interrupted();
    if (check.status !== 0) {
      if (await lateSignal()) return interrupted();
      console.log(`${check.stdout}${check.stderr}`.trim().split('\n').slice(-20).join('\n'));
      console.log('scale-check：補出來的假資料沒過內容檢查（tools/check-fr.mjs）：是這個工具或第 1 課的問題，測試還沒跑');
      return 1;
    }
    // 4. 暫存複本自己是一個 git repo：追蹤的檔和真的 repo 一樣（加上假課），沒追蹤的照樣沒追蹤
    const git = (args, input) =>
      run('git', ['-c', 'user.name=scale-check', '-c', 'user.email=scale-check@localhost', '-c', 'commit.gpgsign=false', ...args], { cwd: dir, input });
    const steps = [
      [['init', '-q']],
      // --literal-pathspecs：檔名裡的 * ? [ ] 照字面，不當成萬用字元
      [['--literal-pathspecs', 'add', '--pathspec-from-file=-', '--pathspec-file-nul'], [...tracked, ...fake.files].join('\0')],
      [['commit', '-q', '--no-verify', '-m', `scale-check：工作區（HEAD ${head.stdout.trim()}）＋假資料到第 ${lessons} 課`]],
    ];
    for (const [args, input] of steps) {
      const r = git(args, input);
      if (r.status !== 0) {
        if (await lateSignal()) return interrupted();
        console.log(`INCONCLUSIVE scale-check：暫存複本的 git ${args.find((a) => !a.startsWith('-'))} 失敗（${(r.stderr || r.error?.message || '').trim()}）`);
        return INCONCLUSIVE;
      }
    }
    await tick();
    if (stopped) return interrupted();
    const where = `工作區（HEAD ${head.stdout.trim()}${changed ? `＋${changed} 個沒 commit 的改動` : ''}）`;
    console.log(`scale-check：${where}，補了 ${fake.added} 課、${fake.cards} 張卡（一共 ${lessons} 課、${fake.total} 張卡），跑全部測試…`);
    // 5. 全部測試：node＋vitest 的進入點；FRA_SCALE_CHECK=1 讓 tests/scale-check.test.ts 不再開一層 scale-check。
    //    暫存檔（TMPDIR：vitest 自己的、測試建的暫存資料夾）也放在暫存資料夾裡：被中斷、測試來不及收拾時一起刪掉
    const t0 = Date.now();
    const { cmd, args } = vitestCommand(dir, tmp);
    const innerTmp = join(tmp, 'tmp');
    mkdirSync(innerTmp);
    child = spawn(cmd, args, { cwd: dir, stdio: 'inherit', env: { ...cleanEnv(), FRA_SCALE_CHECK: '1', TMPDIR: innerTmp, TMP: innerTmp, TEMP: innerTmp } });
    const done = await new Promise((resolve) => {
      child.on('error', (error) => resolve({ code: null, signal: null, error }));
      child.on('close', (code, signal) => resolve({ code, signal, error: null }));
    });
    child = null;
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    if (done.code !== 0) await lateSignal();
    if (stopped) return interrupted();
    if (done.code === 0) {
      console.log(`scale-check：通過（${lessons} 課、${fake.total} 張卡，全部測試 ${secs} 秒；整個檢查 ${((Date.now() - started) / 1000).toFixed(1)} 秒）`);
      return 0;
    }
    if (done.code === null) {
      console.log(`INCONCLUSIVE scale-check：vitest 沒有跑完（${done.error?.message ?? done.signal ?? '不明原因'}）`);
      return INCONCLUSIVE;
    }
    console.log(`scale-check：失敗：${lessons} 課、${fake.total} 張卡時有測試不過（${secs} 秒）。上面 × 開頭的就是寫死課數、卡數或檔數的測試：改成照 content 算`);
    return 1;
  } finally {
    if (keep) console.log(`暫存資料夾留著：${dir}（看完自己刪）`);
    else await removeTmp(tmp);
    // 刪完才拿掉：等 worker 的時候再按一次 Ctrl+C 也會刪完
    process.off('SIGINT', onSignal);
    process.off('SIGTERM', onSignal);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv.slice(2));
