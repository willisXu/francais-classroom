// App Store 截圖與封存的腳本（ios/tools/store-shots.*、archive.sh）。沙盒和 CI 沒有 Xcode：用假的 xcodebuild、xcrun 跑流程，
// 真的拍、真的封存在 Mac 上由 Willis 跑。
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SHOTS, checkShot, planDevices, shotScript } from '../ios/tools/store-shots.mjs';

const read = (p: string) => readFileSync(p, 'utf8');
const type = (name: string) => ({ name, identifier: `t.${name.replace(/\W+/g, '-')}` });
const types = { devicetypes: ['iPhone 16 Pro Max', 'iPhone 17 Pro Max', 'iPhone 17 Pro', 'iPhone 17', 'iPad Pro 13-inch (M4)', 'iPad Pro 13-inch (M5)'].map(type) };
const runtime = (version: string, extra: object = {}) => ({ identifier: `com.apple.CoreSimulator.SimRuntime.iOS-${version.replace('.', '-')}`, version, isAvailable: true, ...extra });
const png = (w: number, h: number) => {
  const b = Buffer.alloc(33);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  b.writeUInt32BE(w, 16);
  b.writeUInt32BE(h, 20);
  return b;
};
const hasBash = !spawnSync('bash', ['--version']).error;

describe('挑機型、判斷截圖', () => {
  it('三種尺寸各挑型號最新的機型和最新的 iOS；最新的 iOS 不支援時退一版；沒有機型時是空的', () => {
    const plan = planDevices(types, { runtimes: [runtime('26.2'), runtime('27.1')] });
    expect(plan.map((p) => p.type)).toEqual(['t.iPhone-17-Pro-Max', 't.iPhone-17-Pro', 't.iPad-Pro-13-inch-M5-']);
    expect(plan.every((p) => p.runtime.endsWith('iOS-27-1'))).toBe(true);
    const older = planDevices(types, { runtimes: [runtime('26.2'), runtime('27.1', { supportedDeviceTypes: [] })] });
    expect(older[0].runtime).toContain('iOS-26-2');
    expect(planDevices({ devicetypes: [] }, { runtimes: [runtime('27.1')] }).map((p) => p.type)).toEqual(['', '', '']);
  });

  it('App 說沒拍成、沒有回應、大小不對都不算過', () => {
    const ok = JSON.stringify({ result: { ok: true } });
    expect(checkShot(ok, png(1206, 2622), ['1206x2622'])).toBeNull();
    expect(checkShot(ok, null, [''])).toBeNull();
    expect(checkShot(ok, png(1170, 2532), ['1206x2622'])).toContain('1170x2532');
    expect(checkShot(JSON.stringify({ result: { ok: false, why: '這個模擬器沒有法文語音' } }), null, [])).toBe('這個模擬器沒有法文語音');
    expect(checkShot(JSON.stringify({ result: { error: 'SyntaxError' } }), null, [])).toBe('SyntaxError');
    expect(checkShot('沒有結果（逾時）', null, [])).toContain('沒有回應');
  });

  it('每一張的 JS 都能當 async 函式的本體；seed 帶學習紀錄，其他的不帶', () => {
    const AsyncFunction = Object.getPrototypeOf(async () => undefined).constructor as new (...args: string[]) => unknown;
    for (const shot of ['seed', ...SHOTS]) expect(() => new AsyncFunction(shotScript(shot)), shot).not.toThrow();
    expect(shotScript('seed')).toContain('fra.lessons');
    expect(shotScript('1-today').split('\n')[1]).toBe('const SEED = [];');
    expect(() => shotScript('9-nope')).toThrow('9-nope');
  });

  it('截圖要等的大標題和頁面上的一樣', () => {
    const js = read('ios/tools/store-shots.js');
    const routes = JSON.parse(read('docs/features/routes.json')).routes as { paths: string[]; h1: string }[];
    for (const path of ['/', '/sounds', '/dictation', '/articles']) {
      const h1 = /open\('([^']+)', '([^']+)'\)/g;
      const waits = [...js.matchAll(h1)].find((m) => m[1] === path)?.[2];
      expect(routes.find((r) => r.paths.includes(path))?.h1, path).toContain(waits);
    }
    expect(JSON.parse(read('content/lessons/009.json')).meta.title).toContain('Je voudrais');
  });
});

describe.skipIf(!hasBash || process.platform === 'win32')('腳本在假的 Xcode 上跑', { timeout: 60_000 }, () => {
  const FAKES: Record<string, string> = {
    xcodebuild: [
      '#!/bin/sh',
      'echo "$*" >>"$FAKE_DIR/xcodebuild.log"',
      '[ "$1" = -version ] && exit 0',
      '[ -n "$FAKE_BUILD_FAIL" ] && { echo "error: fake build failure"; exit 65; }',
      'prev=""; for a in "$@"; do case "$a" in SYMROOT=*) A="${a#SYMROOT=}/Debug-iphonesimulator/Francais.app" ;; esac; [ "$prev" = -archivePath ] && A="$a/Products/Applications/Francais.app"; prev="$a"; done',
      'mkdir -p "$A/dist"; : >"$A/dist/index.html"; : >"$A/PrivacyInfo.xcprivacy"; : >"$A/Info.plist"',
    ].join('\n'),
    xcrun: [
      '#!/bin/sh',
      'shift',
      'echo "$*" >>"$FAKE_DIR/simctl.log"',
      'case "$1" in',
      '  list) cat "$FAKE_DIR/$2.json" ;;',
      '  create) echo "NEW-$3" ;;',
      '  get_app_container) echo "$FAKE_DIR/container" ;;',
      '  launch) mkdir -p "$FAKE_DIR/container/tmp"; echo "$FAKE_RESULT" >"$FAKE_DIR/container/tmp/selftest.json" ;;',
      '  io) case "$2" in *Max) cp "$FAKE_DIR/69.png" "$4" ;; *iPad*) cp "$FAKE_DIR/13.png" "$4" ;; *) cp "$FAKE_DIR/63.png" "$4" ;; esac ;;',
      'esac',
      'exit 0',
    ].join('\n'),
    sips: '#!/bin/sh\nfor a in "$@"; do o="$a"; done\n: >"$o"',
    npm: '#!/bin/sh\nexit 0',
    git: ['#!/bin/sh', 'case "$1" in', '  status) printf "%s" "$FAKE_DIRTY" ;;', '  rev-parse) if [ "$2" = --abbrev-ref ]; then echo "${FAKE_BRANCH:-main}"; else echo abc1234; fi ;;', 'esac'].join('\n'),
    open: '#!/bin/sh\necho "$1" >"$FAKE_DIR/opened"',
    PlistBuddy: '#!/bin/sh\necho 1.0',
  };

  function run(script: string, env: Record<string, string> = {}, devicetypes: object = types) {
    const dir = mkdtempSync(join(tmpdir(), 'fra-store-'));
    try {
      const bin = join(dir, 'bin');
      mkdirSync(bin);
      for (const [name, body] of Object.entries(FAKES)) {
        writeFileSync(join(bin, name), `${body}\n`);
        chmodSync(join(bin, name), 0o755);
      }
      writeFileSync(join(dir, 'devicetypes.json'), JSON.stringify(devicetypes));
      writeFileSync(join(dir, 'runtimes.json'), JSON.stringify({ runtimes: [runtime('27.1')] }));
      writeFileSync(join(dir, '69.png'), png(1320, 2868));
      writeFileSync(join(dir, '63.png'), png(1206, 2622));
      writeFileSync(join(dir, '13.png'), png(2064, 2752));
      const r = spawnSync('bash', [script, ...(script.includes('shots') ? [join(dir, 'out')] : [])], {
        encoding: 'utf8',
        timeout: 60_000,
        killSignal: 'SIGKILL',
        env: { PATH: `${bin}:${dirname(process.execPath)}:/usr/bin:/bin`, HOME: dir, TMPDIR: dir, PLISTBUDDY: join(bin, 'PlistBuddy'), FAKE_DIR: dir, FAKE_RESULT: '{"result":{"ok":true}}', ...env },
      });
      const log = (f: string) => (existsSync(join(dir, f)) ? read(join(dir, f)).trim().split('\n') : []);
      const files = ['iPhone-6.9', 'iPhone-6.3', 'iPad-13'].flatMap((d) => SHOTS.map((s) => `${d}/${s}.jpg`)).filter((f) => existsSync(join(dir, 'out', f)));
      return { code: r.status, out: `${r.stdout}${r.stderr}`, simctl: log('simctl.log'), xcodebuild: log('xcodebuild.log'), opened: log('opened'), files };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  it('截圖：三種尺寸各 5 張；只動自己建的模擬器，拍完都刪掉', () => {
    const r = run('ios/tools/store-shots.sh');
    expect(r.out).toContain('PASS 商店截圖');
    expect(r.code).toBe(0);
    expect(r.files).toHaveLength(15);
    const touched = r.simctl.filter((l) => /^(boot|shutdown|delete|ui|status_bar|install) /.test(l));
    expect(touched.every((l) => l.split(' ')[1].startsWith('NEW-'))).toBe(true);
    expect(r.simctl.filter((l) => l.startsWith('delete '))).toHaveLength(3);
  });

  it('截圖：App 說拍不成是 1，也照樣刪掉模擬器；沒有機型是 78；編譯失敗是 1', () => {
    const bad = run('ios/tools/store-shots.sh', { FAKE_RESULT: '{"result":{"ok":false,"why":"這個模擬器沒有法文語音"}}' });
    expect(bad.out).toContain('這個模擬器沒有法文語音');
    expect(bad.code).toBe(1);
    expect(bad.files).toEqual([]);
    expect(bad.simctl.filter((l) => l.startsWith('delete '))).toHaveLength(3);
    const none = run('ios/tools/store-shots.sh', {}, { devicetypes: [] });
    expect(none.out).toContain('INCONCLUSIVE 沒有 iPhone-6.9');
    expect(none.code).toBe(78);
    const broken = run('ios/tools/store-shots.sh', { FAKE_BUILD_FAIL: '1' });
    expect(broken.out).toContain('Xcode 編譯失敗');
    expect(broken.code).toBe(1);
  });

  it('封存：main、沒有未提交的修改才做；Release、建置號碼是日期時間；不上傳', () => {
    const ok = run('ios/tools/archive.sh');
    expect(ok.out).toContain('PASS 封存完成');
    expect(ok.code).toBe(0);
    expect(ok.xcodebuild.join('\n')).toMatch(/-scheme Francais -configuration Release .*CURRENT_PROJECT_VERSION=\d{12} archive/);
    expect(ok.opened).toHaveLength(1);
    expect(read('ios/tools/archive.sh')).not.toMatch(/exportArchive|altool|notarytool/);
    const refused: Record<string, string>[] = [{ FAKE_DIRTY: ' M src/App.tsx' }, { FAKE_BRANCH: 'bot/T-1' }];
    for (const env of refused) {
      const no = run('ios/tools/archive.sh', env);
      expect(no.code).toBe(1);
      expect(no.xcodebuild).toEqual([]);
    }
    expect(run('ios/tools/archive.sh', { FAKE_BUILD_FAIL: '1' }).code).toBe(1);
  });

  it('共用的 scheme 指到 Francais 這個 target（archive.sh 用它封存）', () => {
    const scheme = read('ios/Francais.xcodeproj/xcshareddata/xcschemes/Francais.xcscheme');
    const target = /(\w{24}) \/\* Francais \*\/ = \{\s+isa = PBXNativeTarget/.exec(read('ios/Francais.xcodeproj/project.pbxproj'))?.[1];
    expect([...scheme.matchAll(/BlueprintIdentifier = "(\w+)"/g)].map((m) => m[1])).toEqual([target, target, target]);
    expect(scheme).toMatch(/<ArchiveAction buildConfiguration = "Release"/);
  });
});
