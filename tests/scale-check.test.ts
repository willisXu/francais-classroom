// 課多了測試照樣全過（F-05，tools/scale-check.mjs）：補出來的假課本身要過內容檢查（id 不撞、lemmas 與 new-word 照過、
// 課次對得上），之後才能拿它檢查「測試沒有寫死課數、卡數」。整個檢查（匯出 HEAD、跑全部測試）在 node tools/scale-check.mjs。
import { afterEach, describe, expect, it } from 'vitest';
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { addFakeLessons, copyWorkingTree, linkNodeModules, vitestCommand, workingFiles } from '../tools/scale-check.mjs';
import { checkContent, loadContent, readLock } from '../tools/check-fr.mjs';

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

/** content/ 的複本（只複製 content，tools 照樣用這裡的） */
function copyContent(): string {
  const dir = mkdtempSync(join(tmpdir(), 'fra-scale-test-'));
  dirs.push(dir);
  cpSync('content', join(dir, 'content'), { recursive: true });
  return dir;
}
const read = (dir: string, sub: string) =>
  readdirSync(join(dir, sub))
    .filter((f) => /^\d{3}\.json$/.test(f))
    .sort()
    .map((f) => ({ file: f, doc: JSON.parse(readFileSync(join(dir, sub, f), 'utf8')) }));

describe('scale-check 補出來的假課', () => {
  it('補到第 6 課：課次、卡片 id 接著編不重複、課文裡的卡片 id 換成新的；內容檢查（含 new-word、locked-id、lesson-mismatch）照過', () => {
    const dir = copyContent();
    const before = read(dir, 'content/lessons').length;
    const r = addFakeLessons(dir, 6);
    const lessons = read(dir, 'content/lessons');
    expect(lessons.map((l) => l.doc.meta.id)).toEqual(Array.from({ length: Math.max(6, before) }, (_, i) => i + 1));
    expect(r.added).toBe(Math.max(0, 6 - before));
    const vocab = read(dir, 'content/vocab').flatMap((v) => v.doc.items.map((it: { id: string; lesson: number }) => ({ ...it, file: v.file })));
    expect(vocab).toHaveLength(r.total);
    expect(new Set(vocab.map((it) => it.id)).size).toBe(vocab.length);
    for (const it of vocab) expect(it.lesson, it.id).toBe(Number(it.file.slice(0, 3)));
    for (const l of lessons.slice(1)) {
      const own = new Set(vocab.filter((it) => it.lesson === l.doc.meta.id).map((it) => it.id));
      expect(l.doc.meta.words.every((id: string) => own.has(id)), `第 ${l.doc.meta.id} 課的 meta.words`).toBe(true);
    }
    expect(checkContent(loadContent(dir), { lock: readLock() })).toEqual([]);
  });

  it('已經有的課不蓋掉（之後內容卡加的真課照樣留著）', () => {
    const dir = copyContent();
    const first = readFileSync(join(dir, 'content/lessons/001.json'), 'utf8');
    addFakeLessons(dir, 3);
    const second = readFileSync(join(dir, 'content/lessons/002.json'), 'utf8');
    expect(addFakeLessons(dir, 3)).toMatchObject({ added: 0, cards: 0 });
    expect(readFileSync(join(dir, 'content/lessons/001.json'), 'utf8')).toBe(first);
    expect(readFileSync(join(dir, 'content/lessons/002.json'), 'utf8')).toBe(second);
  });
});

/* ---------------- F-05 第一輪審查：先寫會失敗的重現，修正在下一個 commit ---------------- */

const ROOT = process.cwd();
/** 暫存資料夾（每個測試完刪掉） */
const tmp = (prefix = 'fra-scale-test-') => {
  const d = mkdtempSync(join(tmpdir(), prefix));
  dirs.push(d);
  return d;
};
/** 跑外部程式的環境：拿掉外面的 GIT_ 環境變數（在 git hook 裡跑時會指到 repo 本身） */
const cleanEnv = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_'))) as NodeJS.ProcessEnv;
const git = (cwd: string, ...args: string[]) => {
  const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@localhost', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8', env: cleanEnv() });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}：${r.stderr}`);
  return r.stdout;
};

describe('F-05 第一輪審查：scale-check 用工作區現在的檔案（不只 HEAD），不寫進真的 node_modules', () => {
  it('工作區的檔案：git 追蹤的用工作區現在的內容、沒追蹤但沒被 .gitignore 擋的也算；刪掉的、被擋的不算；執行權限照舊', () => {
    const src = tmp();
    git(src, 'init', '-q');
    writeFileSync(join(src, '.gitignore'), 'node_modules\nignored/\n');
    writeFileSync(join(src, 'a.txt'), 'commit 過\n');
    writeFileSync(join(src, 'gone.txt'), '之後刪掉\n');
    mkdirSync(join(src, 'sub'));
    writeFileSync(join(src, 'sub', 'run.command'), '#!/bin/bash\necho hi\n');
    chmodSync(join(src, 'sub', 'run.command'), 0o755);
    git(src, 'add', '-A');
    git(src, 'commit', '-q', '-m', 'init');
    writeFileSync(join(src, 'a.txt'), '改過、還沒 commit\n');
    rmSync(join(src, 'gone.txt'));
    writeFileSync(join(src, 'new.txt'), '還沒 git add\n');
    mkdirSync(join(src, 'ignored'));
    writeFileSync(join(src, 'ignored', 'x.txt'), '被 .gitignore 擋\n');
    mkdirSync(join(src, 'node_modules'));
    writeFileSync(join(src, 'node_modules', 'y.js'), '');
    expect(workingFiles(src).sort()).toEqual(['.gitignore', 'a.txt', 'new.txt', 'sub/run.command']);
    const dst = tmp();
    copyWorkingTree(src, dst);
    expect(readFileSync(join(dst, 'a.txt'), 'utf8')).toBe('改過、還沒 commit\n');
    expect(readFileSync(join(dst, 'new.txt'), 'utf8')).toBe('還沒 git add\n');
    for (const f of ['gone.txt', 'ignored', 'node_modules', '.git']) expect(existsSync(join(dst, f)), f).toBe(false);
    expect(statSync(join(dst, 'sub', 'run.command')).mode & 0o111).not.toBe(0);
  });

  it('node_modules：暫存複本裡是真的資料夾、套件一個一個連結過去；快取（.vitest-cache、.vite、.vite-temp）不連結，寫在暫存資料夾裡', () => {
    const root = tmp();
    for (const d of ['react', 'vitest', '.bin', '@types/node', '.vitest-cache', '.vite/vitest', '.vite-temp']) mkdirSync(join(root, 'node_modules', d), { recursive: true });
    writeFileSync(join(root, 'node_modules', '.package-lock.json'), '{}');
    const dir = tmp();
    linkNodeModules(root, dir);
    const nm = join(dir, 'node_modules');
    expect(lstatSync(nm).isSymbolicLink()).toBe(false);
    for (const d of ['react', 'vitest', '.bin', '@types']) {
      expect(lstatSync(join(nm, d)).isSymbolicLink(), d).toBe(true);
      expect(realpathSync(join(nm, d)), d).toBe(realpathSync(join(root, 'node_modules', d)));
    }
    for (const c of ['.vitest-cache', '.vite', '.vite-temp']) expect(existsSync(join(nm, c)), c).toBe(false);
    // 暫存複本寫快取，不會寫到真的 node_modules
    mkdirSync(join(nm, '.vitest-cache'));
    writeFileSync(join(nm, '.vitest-cache', 'x'), 'cache');
    expect(readdirSync(join(root, 'node_modules', '.vitest-cache'))).toEqual([]);
  });

  it('跑全部測試用 node（process.execPath）＋vitest 的進入點，不用 npx；vitest 的快取（fsModuleCachePath）指到暫存資料夾', () => {
    const { cmd, args } = vitestCommand('/tmp/x/repo', '/tmp/x');
    expect(cmd).toBe(process.execPath);
    expect(args.slice(0, 2)).toEqual([join('/tmp/x/repo', 'node_modules', 'vitest', 'vitest.mjs'), 'run']);
    const at = args.indexOf('--fsModuleCachePath');
    expect(at).toBeGreaterThan(0);
    expect(args[at + 1].startsWith('/tmp/x/')).toBe(true);
    const src = readFileSync('tools/scale-check.mjs', 'utf8');
    expect(src).not.toMatch(/['"]npx['"]/);
    expect(src).not.toMatch(/['"]archive['"]/);
  });
});

describe('F-05 第一輪審查：scale-check 接進 npm run verify', () => {
  const VERIFY = readFileSync('tools/verify.mjs', 'utf8');
  const start = VERIFY.indexOf('const STEPS = [');
  const STEPS = VERIFY.slice(start, VERIFY.indexOf('\n];', start));
  const step = /\{\s*name:\s*'([^']+)',\s*cmd:\s*process\.execPath,\s*args:\s*\[join\(ROOT,\s*'tools\/scale-check\.mjs'\)\]/.exec(STEPS);
  const name = step?.[1] ?? '（找不到）';

  it('tools/verify.mjs 有一步跑 tools/scale-check.mjs（在單元測試之後）；結束碼不是 0、78 就是 FAIL，verify 跟著失敗', () => {
    expect(step, 'tools/verify.mjs 的 STEPS 沒有跑 tools/scale-check.mjs 的一步').not.toBeNull();
    expect(STEPS.indexOf("'tools/scale-check.mjs'")).toBeGreaterThan(STEPS.indexOf("name: '單元測試（打亂檔案順序）'"));
    expect(VERIFY).toContain("status = r.status === 0 ? 'PASS' : r.status === INCONCLUSIVE || r.status === 3 ? 'INCONCLUSIVE' : 'FAIL';");
    expect(VERIFY).toContain('process.exitCode = failed.length ? 1 : unsure.length ? INCONCLUSIVE : 0;');
  });

  it('README 的 verify 那一列、CLAUDE.md 的指令與規則表都寫到這一步', () => {
    const readme = readFileSync('README.md', 'utf8').split('\n').find((l) => l.startsWith('| `npm run verify` |')) ?? '';
    expect(readme).toContain(name);
    const claude = readFileSync('CLAUDE.md', 'utf8').split('\n');
    expect(claude.find((l) => l.startsWith('npm run verify')) ?? '').toContain('scale-check');
    expect(claude.find((l) => l.startsWith('|') && l.includes('tools/scale-check.mjs')) ?? '').toContain(`npm run verify 的「${name}」`);
  });

  it('糾正紀錄第 29 條：「由什麼強制」寫 npm run verify 的哪一步，那一步真的在 verify 裡才標「已下沉」', () => {
    const row = readFileSync('docs/corrections.md', 'utf8').split('\n').find((l) => l.startsWith('| 29 |')) ?? '';
    // | # | 糾正 | 次數 | 由什麼強制 | 在哪個壞版本證明 | 狀態 |
    const cols = row.split('|').map((c) => c.trim());
    expect(cols[6]).toBe('已下沉');
    expect(cols[4]).toContain(`npm run verify 的「${name}」`);
  });
});

// scale-check 自己跑的全部測試（暫存複本裡）不再跑下面這組：不然會一層一層再開 scale-check
const NESTED = process.env.FRA_SCALE_CHECK === '1';

describe.skipIf(NESTED)('F-05 第一輪審查：scale-check 被中斷（Ctrl+C、kill）時也刪掉暫存資料夾', () => {
  for (const [sig, group, code] of [
    ['SIGINT', true, 130],
    ['SIGTERM', false, 143],
  ] as const)
    it(`${sig}（${group ? 'Ctrl+C：整個程序群組都收到' : 'kill：只送給 scale-check'}）：測試跑到一半停掉 → 結束碼 ${code}、暫存資料夾刪掉、跑測試的程序也停了`, async () => {
      const parent = tmp('fra-scale-sig-');
      // scale-check 的 TMPDIR：裡面只該有 scale-check 自己的暫存資料夾（跑測試的暫存檔也放在它裡面），中斷以後要是空的
      const leftovers = () => readdirSync(parent);
      const child = spawn(process.execPath, ['tools/scale-check.mjs', '--lessons', '2'], {
        cwd: ROOT,
        detached: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...cleanEnv(), TMPDIR: parent, FRA_SCALE_CHECK: '1' },
      });
      let out = '';
      child.stdout!.on('data', (d) => (out += d));
      child.stderr!.on('data', (d) => (out += d));
      const exited = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve) => child.on('exit', (c, s) => resolve({ code: c, signal: s })));
      try {
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error(`等不到「跑全部測試」：\n${out}`)), 60_000);
          child.stdout!.on('data', () => {
            if (out.includes('跑全部測試')) {
              clearTimeout(timer);
              resolve();
            }
          });
          child.on('exit', () => {
            clearTimeout(timer);
            reject(new Error(`scale-check 還沒跑測試就結束了：\n${out}`));
          });
        });
        expect(leftovers(), '跑測試的時候暫存資料夾在').toHaveLength(1);
        process.kill(group ? -child.pid! : child.pid!, sig);
        const r = await exited;
        expect(leftovers(), `暫存資料夾沒刪掉：\n${out}`).toEqual([]);
        expect(r, out).toEqual({ code, signal: null });
        // 跑測試的程序也停了：等一下也沒有東西再寫回暫存資料夾
        await new Promise((r) => setTimeout(r, 800));
        expect(leftovers()).toEqual([]);
      } finally {
        try {
          process.kill(-child.pid!, 'SIGKILL');
        } catch {
          /* 整個群組都結束了 */
        }
      }
    }, 120_000);

  // Mac 驗收（A-0078）：Ctrl+C 時跑測試的程序先結束，scale-check 還沒處理到自己收到的訊號，結束碼就不是 130。
  // 這裡固定成這個順序：先中斷跑測試的程序，等它結束，再送給 scale-check
  it('SIGINT：跑測試的程序先結束、scale-check 晚一點才收到 → 結束碼還是 130、暫存資料夾刪掉', async () => {
    const parent = tmp('fra-scale-late-');
    const child = spawn(process.execPath, ['tools/scale-check.mjs', '--lessons', '2'], {
      cwd: ROOT,
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...cleanEnv(), TMPDIR: parent, FRA_SCALE_CHECK: '1' },
    });
    let out = '';
    child.stdout!.on('data', (d) => (out += d));
    child.stderr!.on('data', (d) => (out += d));
    const exited = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve) => child.on('exit', (c, s) => resolve({ code: c, signal: s })));
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const runner = () => Number(spawnSync('pgrep', ['-f', '-P', String(child.pid), 'vitest.mjs'], { encoding: 'utf8' }).stdout.trim().split('\n')[0]);
    try {
      const until = Date.now() + 60_000;
      let pid = 0;
      while (!(out.includes('跑全部測試') && (pid = runner()))) {
        if (Date.now() > until || child.exitCode !== null) throw new Error(`等不到跑測試的程序：\n${out}`);
        await sleep(10);
      }
      process.kill(pid, 'SIGINT');
      while (runner() && Date.now() < until) await sleep(5);
      await sleep(30);
      if (child.exitCode === null && child.signalCode === null) process.kill(child.pid!, 'SIGINT');
      expect(await exited, out).toEqual({ code: 130, signal: null });
      expect(readdirSync(parent)).toEqual([]);
    } finally {
      try {
        process.kill(-child.pid!, 'SIGKILL');
      } catch {
        /* 整個群組都結束了 */
      }
    }
  }, 120_000);
});
