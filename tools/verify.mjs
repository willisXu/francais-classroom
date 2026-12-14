#!/usr/bin/env node
// 唯一的驗證入口：npm run verify。Node 版本、型別、單元測試、單元測試（打亂檔案順序）、44 課假資料（scale-check）、規則檢查、
// 內容檢查、建置、UI 稽核、腳本 lint 依序跑，最後印一張表。
// 結束碼對齊總舖師：0 全部通過、1 有項目失敗、78 沒有失敗但有項目無法判斷（例如沒有瀏覽器），並印出 INCONCLUSIVE 開頭的行。
// CI 綠燈不等於這裡通過。
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUMMARY_HEAD, pickTail } from './report-lines.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const bin = (p) => join(ROOT, 'node_modules', p);
const INCONCLUSIVE = 78;
const MIN_NODE = [22, 12];

/** 交付的 shell 腳本（.command、.sh）：Mac 的 bash 3.2 遇到 $VAR 緊接全形字會中途停掉。根目錄的啟動檔，加上 iOS App 在 Mac 上用的腳本 */
function scriptFiles() {
  const top = readdirSync(ROOT).filter((n) => /\.(command|sh)$/.test(n)).map((n) => join(ROOT, n));
  const iosTools = join(ROOT, 'ios', 'tools');
  const ios = existsSync(iosTools) ? readdirSync(iosTools).filter((n) => n.endsWith('.sh')).map((n) => join(iosTools, n)) : [];
  return [...top, ...ios];
}

/** 找總舖師的腳本 lint：先看 ZONGPU_HOME，再看 ~/projects/zongpu */
function zongpuLint() {
  for (const home of [process.env.ZONGPU_HOME, join(homedir(), 'projects', 'zongpu')]) {
    if (home && existsSync(join(home, 'bin', 'zongpu.py'))) return join(home, 'bin', 'zongpu.py');
  }
  return null;
}

/** 找不到總舖師時的簡易版：bash -n，加上「$VAR 緊接全形字」 */
function builtinScriptLint(files) {
  const problems = [];
  for (const f of files) {
    const r = spawnSync('bash', ['-n', f], { encoding: 'utf8' });
    if (r.status !== 0) problems.push(`${f}：bash -n 失敗 ${r.stderr.trim()}`);
    readFileSync(f, 'utf8')
      .split('\n')
      .forEach((line, i) => {
        if (/\$[A-Za-z_][A-Za-z0-9_]*[^\x00-\x7F]/.test(line)) problems.push(`${f}:${i + 1}：$VAR 緊接全形字，改成 \${VAR}`);
      });
  }
  return problems;
}

const STEPS = [
  {
    name: 'Node 版本',
    inline() {
      const [maj, min] = process.versions.node.split('.').map(Number);
      const ok = maj > MIN_NODE[0] || (maj === MIN_NODE[0] && min >= MIN_NODE[1]);
      return ok
        ? { status: 'PASS', tail: `v${process.versions.node}` }
        : { status: 'INCONCLUSIVE', tail: `現在是 v${process.versions.node}，專案要求 ${MIN_NODE.join('.')} 以上（結果可能和 CI 不同）` };
    },
  },
  { name: '型別', cmd: bin('.bin/tsc'), args: ['--noEmit'] },
  // 失敗時多印失敗的測試名稱（× 開頭的行），不然最後幾行只有「幾個失敗」看不出是哪個
  { name: '單元測試', cmd: process.execPath, args: [bin('vitest/vitest.mjs'), 'run'], pick: /^\s*×\s/ },
  // 測試檔共用 worker（vitest.config.ts 的 isolate: false）：換一個檔案順序、只用一個 worker 再跑一次，
  // 一個檔留下的全域變數害下一個檔失敗（糾正紀錄第 18 條，看檔案順序、偶發）在這裡就會出現，不用等到 Mac 驗收
  {
    name: '單元測試（打亂檔案順序）',
    cmd: process.execPath,
    args: [bin('vitest/vitest.mjs'), 'run', '--sequence.shuffle.files', '--sequence.seed=6', '--maxWorkers=1'],
    pick: /^\s*×\s/,
  },
  // 課多了測試照樣全過（糾正紀錄第 29 條）：工作區現在的檔案複製到暫存資料夾、用第 1 課補到 44 課，再跑一次全部測試；
  // 寫死課數、卡數、檔數的測試在這裡失敗（結束碼 1 → FAIL，verify 跟著失敗）。暫存資料夾與 vitest 的快取跑完就刪
  { name: '44 課假資料（scale-check）', cmd: process.execPath, args: [join(ROOT, 'tools/scale-check.mjs')], pick: /^\s*×\s/ },
  { name: '規則檢查', cmd: process.execPath, args: [join(ROOT, 'tools/lint-rules.mjs')] },
  { name: '內容檢查', cmd: process.execPath, args: [join(ROOT, 'tools/check-fr.mjs')] },
  { name: '建置', cmd: process.execPath, args: [bin('vite/bin/vite.js'), 'build', '--logLevel', 'error'] },
  // 失敗時印 fra audit 依元素整理的那一段到最後：每個有問題的元素、出現在哪些網址，一次看完
  { name: 'UI 稽核', cmd: process.execPath, args: [join(ROOT, 'tools/fra.mjs'), 'audit', '--no-build'], from: SUMMARY_HEAD },
  {
    name: '腳本 lint',
    inline() {
      const files = scriptFiles();
      const zp = zongpuLint();
      if (zp) {
        const r = spawnSync('python3', [zp, 'lint-scripts', ...files], { cwd: ROOT, encoding: 'utf8' });
        return { status: r.status === 0 ? 'PASS' : 'FAIL', tail: `${r.stdout}${r.stderr}`.trim().split('\n').slice(-4).join('\n') };
      }
      const problems = builtinScriptLint(files);
      return { status: problems.length ? 'FAIL' : 'PASS', tail: problems.length ? problems.join('\n') : `找不到總舖師，用內建檢查：${files.length} 個腳本沒有問題` };
    },
  },
];

const results = [];
for (const step of STEPS) {
  const started = Date.now();
  let status;
  let tail;
  let command = 'inline';
  if (step.inline) ({ status, tail } = step.inline());
  else {
    const r = spawnSync(step.cmd, step.args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const out = `${r.stdout || ''}${r.stderr || ''}`;
    status = r.status === 0 ? 'PASS' : r.status === INCONCLUSIVE || r.status === 3 ? 'INCONCLUSIVE' : 'FAIL';
    tail = pickTail(out, { from: step.from, pick: step.pick });
    command = [step.cmd, ...step.args].join(' ').replace(ROOT + '/', '');
  }
  results.push({ step: step.name, status, seconds: Math.round((Date.now() - started) / 100) / 10, command, tail });
  const mark = status === 'PASS' ? '✓' : status === 'FAIL' ? '✗' : '?';
  console.log(`${mark} ${step.name}（${results.at(-1).seconds} 秒）${status === 'PASS' ? '' : `\n${tail.replace(/^/gm, '    ')}`}`);
  if (status === 'INCONCLUSIVE') console.log(`INCONCLUSIVE ${step.name}：${tail.split('\n').at(-1)}`);
  if (status === 'FAIL' && step.name === '建置') break;
}

const failed = results.filter((r) => r.status === 'FAIL');
const unsure = results.filter((r) => r.status === 'INCONCLUSIVE');
const verdict = failed.length ? 'FAIL' : unsure.length ? 'INCONCLUSIVE' : 'PASS';
const file = join(ROOT, '.fra-evidence', `verify-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.json`);
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, JSON.stringify({ verdict, results }, null, 2));
console.log(`\n${verdict}：${results.map((r) => `${r.step} ${r.status}`).join('、')}\n紀錄：${file}`);
if (verdict === 'INCONCLUSIVE') console.log('無法判斷的項目照上面的訊息補環境；回報時這幾項寫 inconclusive，不要寫通過。');
process.exitCode = failed.length ? 1 : unsure.length ? INCONCLUSIVE : 0;
