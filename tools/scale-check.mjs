#!/usr/bin/env node
// 課多了測試照樣全過（F-05）：測試不能寫死「1 課」「9 張卡」「幾個檔」，之後的內容卡加課時才不會一加就紅。
// 做法：用 git archive 把 HEAD 匯出到暫存資料夾（不碰工作區，也不把假資料留在 repo），node_modules 連結過去，
// 用第 1 課和它的單字卡複製出還沒有的課（預設補到第 44 課；卡片 id 接著現有的最大號往下編，lemmas 與課文裡的卡片 id 跟著換），
// 補登 id、跑一次內容檢查（假資料本身要過 new-word、locked-id），再在暫存資料夾裡跑 npx vitest run（全部測試）。跑完刪掉暫存資料夾。
// 用法：node tools/scale-check.mjs [--lessons 44] [--keep]（--keep：留著暫存資料夾，印出路徑，查失敗用）
// 結束碼對齊總舖師：0 全部通過、1 有測試失敗（或假資料沒過內容檢查）、2 用法錯誤、
// 78 驗不了（沒有 git、HEAD 匯不出來、沒有 node_modules：印出 INCONCLUSIVE 開頭的行）
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const INCONCLUSIVE = 78;
const CARD = /^(a1|a2|b1)-(\d{4})$/;

/** 跑外部程式的環境：拿掉外面的 GIT_ 環境變數（在 git hook 裡跑時 GIT_DIR、GIT_INDEX_FILE 會指到 repo 本身） */
function cleanEnv() {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (k.startsWith('GIT_')) delete env[k];
  return env;
}

function run(cmd, args, opts = {}) {
  return spawnSync(cmd, args, { encoding: 'utf8', env: cleanEnv(), ...opts });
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
 * 在 dir（匯出的複本）裡補課：第 1 課的課文與單字卡複製到還沒有的課次（2～lessons），回傳補了幾課、幾張卡、現在一共幾張卡。
 * 單字卡 id 接著 a1 現有的最大號往下編（a1-0010、a1-0011…），lesson 寫新的課次；課文的 meta.id、meta.words 與裡面寫到的卡片 id 跟著換。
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
    added++;
    cards += items.length;
  }
  return { added, cards, total: total + cards };
}

function main(argv) {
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
  if (!existsSync(join(ROOT, 'node_modules', 'vitest'))) {
    console.log('INCONCLUSIVE scale-check：沒有 node_modules（先跑 npm ci），跑不了測試');
    return INCONCLUSIVE;
  }
  const head = run('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT });
  if (head.status !== 0) {
    console.log(`INCONCLUSIVE scale-check：這裡不是 git 的複本，匯不出 HEAD（${(head.stderr || head.error?.message || '').trim()}）`);
    return INCONCLUSIVE;
  }
  const tmp = mkdtempSync(join(tmpdir(), 'fra-scale-'));
  const dir = join(tmp, 'repo');
  const started = Date.now();
  try {
    // 1. 匯出 HEAD（只有 commit 過的檔：工作區沒 commit 的改動不算）
    mkdirSync(dir);
    const tar = join(tmp, 'head.tar');
    const ar = run('git', ['archive', '--format=tar', '-o', tar, 'HEAD'], { cwd: ROOT });
    const ex = ar.status === 0 ? run('tar', ['-xf', tar, '-C', dir]) : ar;
    if (ar.status !== 0 || ex.status !== 0) {
      console.log(`INCONCLUSIVE scale-check：git archive HEAD 匯不出來（${(ex.stderr || ex.error?.message || '').trim()}）`);
      return INCONCLUSIVE;
    }
    rmSync(tar);
    // 2. node_modules 連結過去（.gitignore 的 node_modules 不加斜線：連結也不會進暫存複本的 git）
    symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
    // 3. 補課、補登 id、內容檢查（假資料本身要過）
    const { added, cards, total } = addFakeLessons(dir, lessons);
    const lock = run(process.execPath, ['tools/check-fr.mjs', '--lock'], { cwd: dir });
    const check = lock.status === 0 ? run(process.execPath, ['tools/check-fr.mjs'], { cwd: dir }) : lock;
    if (check.status !== 0) {
      console.log(`${check.stdout}${check.stderr}`.trim().split('\n').slice(-20).join('\n'));
      console.log('scale-check：補出來的假資料沒過內容檢查（tools/check-fr.mjs）：是這個工具或第 1 課的問題，測試還沒跑');
      return 1;
    }
    // 4. 暫存複本自己是一個 git repo：殘留檢查、repo-hygiene 用 git ls-files 看「git 追蹤的檔」
    const git = (...args) => run('git', ['-c', 'user.name=scale-check', '-c', 'user.email=scale-check@localhost', '-c', 'commit.gpgsign=false', ...args], { cwd: dir });
    for (const args of [['init', '-q'], ['add', '-A'], ['commit', '-q', '--no-verify', '-m', `scale-check：HEAD ${head.stdout.trim()}＋假資料到第 ${lessons} 課`]]) {
      const r = git(...args);
      if (r.status !== 0) {
        console.log(`INCONCLUSIVE scale-check：暫存複本的 git ${args[0]} 失敗（${r.stderr.trim()}）`);
        return INCONCLUSIVE;
      }
    }
    console.log(`scale-check：HEAD ${head.stdout.trim()}，補了 ${added} 課、${cards} 張卡（一共 ${lessons} 課、${total} 張卡），跑全部測試…`);
    // 5. 全部測試
    const t0 = Date.now();
    const vt = spawnSync('npx', ['vitest', 'run'], { cwd: dir, stdio: 'inherit', env: cleanEnv(), shell: process.platform === 'win32' });
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    if (vt.status === 0) {
      console.log(`scale-check：通過（${lessons} 課、${total} 張卡，全部測試 ${secs} 秒；整個檢查 ${((Date.now() - started) / 1000).toFixed(1)} 秒）`);
      return 0;
    }
    if (vt.status === null) {
      console.log(`INCONCLUSIVE scale-check：npx vitest run 沒有跑完（${vt.error?.message ?? vt.signal ?? '不明原因'}）`);
      return INCONCLUSIVE;
    }
    console.log(`scale-check：失敗：${lessons} 課、${total} 張卡時有測試不過（${secs} 秒）。上面 × 開頭的就是寫死課數、卡數或檔數的測試：改成照 content 算`);
    return 1;
  } finally {
    if (keep) console.log(`暫存資料夾留著：${dir}（看完自己刪）`);
    else rmSync(tmp, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
