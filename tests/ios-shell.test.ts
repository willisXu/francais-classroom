// iOS App 外殼（F-A2）：Xcode 專案設定、注入的名稱和網頁對得上、隱私清單、圖示、Mac 腳本的寫法、自我測試與判斷、沒有範本的殘留。
// 沙盒和 CI 沒有 Xcode：真的編譯、在模擬器開 App 由 Mac 上的 bash ios/tools/mac-check.sh 做（合併核准裡跑）。
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import routesJson from '../docs/features/routes.json';
import { judgeSelftest, pickSimulators, type SimulatorList } from '../ios/tools/mac-check.mjs';

const read = (p: string) => readFileSync(p, 'utf8');
const PBX = read('ios/Francais.xcodeproj/project.pbxproj');
const WEB = read('ios/Francais/WebContainer.swift');
const SCHEME = read('ios/Francais/BundleSchemeHandler.swift');
const APP = read('ios/Francais/FrancaisApp.swift');
const routes = routesJson.routes as { id: string; paths: string[]; h1: string }[];
/** pbxproj 裡某個設定的所有值（Debug、Release 各一個） */
const setting = (key: string) => [...PBX.matchAll(new RegExp(`\\b${key} = ([^;]+);`, 'g'))].map((m) => m[1].trim());
const walk = (p: string): string[] => (statSync(p).isDirectory() ? readdirSync(p).flatMap((n) => walk(join(p, n))) : [p]);
const hasBash = !spawnSync('bash', ['--version']).error;

interface Env { native?: boolean; settingsText?: string; brokenPath?: string; stalePath?: string; blankPath?: string; serviceWorkers?: number; storageThrows?: boolean; missingFile?: string }
/** 上一次 runSelftest 在假時鐘上花了多久（毫秒）：每一頁都等到逾時的話會很長 */
let selftestMs = 0;
/** 假的 DOM 元素：只有大標題的文字和 selftest.js 用的記號 */
class FakeHeading {
  private marks = new Set<string>();
  constructor(public textContent: string) {}
  setAttribute(name: string) {
    this.marks.add(name);
  }
  hasAttribute(name: string) {
    return this.marks.has(name);
  }
}
/**
 * 真的頁面上，有些大標題比 routes.json 寫的長（routes.json 的 h1 是「要包含的字」）。
 * 畫面上的法文經過 displayFr：! 前面是窄的不換行空格（U+202F），routes.json 寫的是一般空格的「Bonjour !」。
 */
const REAL_H1: Record<string, string> = { '/': 'Bonjour\u202F! 今天的學習', '/lessons/1': 'Bonjour\u202F! 打招呼與自我介紹' };

/**
 * 在假的頁面上跑 selftest.js（和 mac-check.sh 一樣在前面加上 ROUTES），回傳 App 會寫進 tmp/selftest.json 的內容。
 * 換網址時整頁重新掛上（新的大標題元素）；stalePath 那一頁模擬「沒換過去」（還是舊的元素）。
 */
async function runSelftest(env: Env = {}): Promise<string> {
  const AsyncFunction = Object.getPrototypeOf(async () => undefined).constructor as new (...args: string[]) => (...a: unknown[]) => Promise<unknown>;
  const src = `const ROUTES = ${JSON.stringify(routesJson)};\n${read('ios/tools/selftest.js')}`;
  const h1Of = new Map<string, string>(routes.flatMap((r) => r.paths.map((p): [string, string] => [p, REAL_H1[p] ?? r.h1])));
  const pathOf = (hash: string) => hash.replace(/^#/, '') || '/';
  const render = (path: string) => (path === env.blankPath ? null : new FakeHeading(path === env.brokenPath ? '這一頁出了點問題' : (h1Of.get(path) ?? '找不到這一頁')));
  let hash = '';
  let heading: FakeHeading | null = render('/');
  const location = {
    href: 'francais://app/index.html',
    get hash() {
      return hash;
    },
    set hash(value: string) {
      const next = value.startsWith('#') ? value : `#${value}`;
      if (pathOf(next) !== pathOf(hash) && pathOf(next) !== env.stalePath) heading = render(pathOf(next));
      hash = next;
    },
  };
  const settings = env.settingsText ?? '這是 App 版：課程、練習和程式都在 App 裡，沒有網路也能用。發音用裝置內建的法文語音。';
  const document = {
    querySelector: (sel: string) => (sel === 'main h1' || sel === 'h1' ? heading : sel === 'main' ? { textContent: pathOf(hash) === '/settings' ? settings : '' } : null),
    body: { textContent: '' },
    createElement: () => {
      throw new Error('fetch 可以用時不該用到 iframe');
    },
  };
  const speechSynthesis = { getVoices: () => [{ name: 'Thomas', lang: 'fr-FR' }, { name: 'Amélie', lang: 'fr-CA' }, { name: 'Samantha', lang: 'en-US' }] };
  const window = { francaisNative: env.native === false ? undefined : { platform: 'ios' }, addEventListener: () => undefined, removeEventListener: () => undefined, speechSynthesis };
  const navigator = { serviceWorker: { getRegistrations: async () => Array.from({ length: env.serviceWorkers ?? 0 }, () => ({})) } };
  const store = new Map<string, string>();
  const localStorage = {
    setItem: (k: string, v: string) => {
      if (env.storageThrows) throw new Error('QuotaExceededError');
      store.set(k, v);
    },
    getItem: (k: string) => store.get(k) ?? null,
    removeItem: (k: string) => store.delete(k),
  };
  const files: Record<string, string> = { 'privacy.html': '<h1>隱私權政策</h1>', 'support.html': '<h1>支援與問題回報</h1>', 'THIRD-PARTY-LICENSES.md': 'react — MIT License' };
  const fetch = async (url: string) => {
    const name = url.replace('./', '');
    return name === env.missingFile ? { status: 404, text: async () => 'not found' } : { status: 200, text: async () => files[name] };
  };
  vi.useFakeTimers();
  const started = Date.now();
  try {
    const run = new AsyncFunction('window', 'document', 'location', 'navigator', 'localStorage', 'fetch', 'speechSynthesis', src)(window, document, location, navigator, localStorage, fetch, speechSynthesis);
    await vi.runAllTimersAsync();
    const result = await run;
    selftestMs = Date.now() - started;
    expect(store.size, '測試用的鍵讀完要刪掉').toBe(0);
    return JSON.stringify({ result });
  } finally {
    vi.useRealTimers();
  }
}

describe('Xcode 專案', () => {
  it('bundle id、主畫面名稱、版本、iOS 17 以上、iPhone 與 iPad、教育類、不用加密說明', () => {
    expect(setting('PRODUCT_BUNDLE_IDENTIFIER')).toEqual(['io.github.willisxu.francais', 'io.github.willisxu.francais']);
    expect(setting('INFOPLIST_KEY_CFBundleDisplayName')).toEqual(['"法文教室"', '"法文教室"']);
    expect(new Set(setting('MARKETING_VERSION'))).toEqual(new Set(['1.0']));
    expect(new Set(setting('IPHONEOS_DEPLOYMENT_TARGET'))).toEqual(new Set(['17.0']));
    expect(new Set(setting('TARGETED_DEVICE_FAMILY'))).toEqual(new Set(['"1,2"']));
    expect(new Set(setting('INFOPLIST_KEY_LSApplicationCategoryType'))).toEqual(new Set(['"public.app-category.education"']));
    expect(new Set(setting('INFOPLIST_KEY_ITSAppUsesNonExemptEncryption'))).toEqual(new Set(['NO']));
  });

  it('npm run build 的 dist/ 整個資料夾打包進 App；ios/Francais 資料夾自動加入（同步群組）', () => {
    expect(PBX).toMatch(/\/\* dist \*\/ = \{isa = PBXFileReference; lastKnownFileType = folder; name = dist; path = \.\.\/dist; sourceTree = SOURCE_ROOT; \};/);
    expect(PBX).toContain('/* dist in Resources */');
    expect(PBX).toContain('isa = PBXFileSystemSynchronizedRootGroup; path = Francais;');
    for (const f of ['FrancaisApp.swift', 'WebContainer.swift', 'BundleSchemeHandler.swift', 'PrivacyInfo.xcprivacy']) expect(statSync(join('ios/Francais', f)).isFile()).toBe(true);
  });

  it('網站用相對路徑：App 用 francais://app/ 開，不是網站的子路徑', () => {
    expect(read('vite.config.ts')).toMatch(/base: '\.\/'/);
  });
});

describe('原生殼和網頁對得上', () => {
  it('注入的 window 名稱就是 isNativeApp() 認的名稱', () => {
    const key = /\{ (\w+)\?: unknown \}\)\.\1/.exec(read('src/lib/pwa.ts'))?.[1];
    expect(key).toBe('francaisNative');
    expect(WEB).toContain(`source: "window.${key} = Object.freeze({ platform: 'ios' });", injectionTime: .atDocumentStart`);
  });

  it('自己的網址 francais://app/，../ 跑不出 dist/', () => {
    expect(SCHEME).toContain('static let scheme = "francais"');
    expect(SCHEME).toContain('static let host = "app"');
    expect(SCHEME).toContain('file.path.hasPrefix(root.path + "/")');
  });

  it('外部連結交給 Safari、下載交給分享選單、原生對話框、網頁被收掉就重新載入、長按不預覽、自我測試結果寫完才出現', () => {
    for (const must of ['UIApplication.shared.open(url)', 'UIActivityViewController', 'runJavaScriptConfirmPanelWithMessage', 'webViewWebContentProcessDidTerminate', 'allowsLinkPreview = false', 'systemItem: .done', 'data.write(to: out, options: .atomic)']) {
      expect(WEB, must).toContain(must);
    }
  });

  it('自我測試（SELFTEST_JS）只在 Debug 版', () => {
    const start = WEB.indexOf('#if DEBUG\n    // 自動測試用');
    const use = WEB.indexOf('environment["SELFTEST_JS"]');
    expect(start).toBeGreaterThan(0);
    expect(use).toBeGreaterThan(start);
    expect(WEB.indexOf('#endif', start)).toBeGreaterThan(use);
  });

  it('靜音開關打開也聽得到發音；底色和網站的紙張顏色一樣（淺色、深色）', () => {
    expect(APP).toContain('setCategory(.playback, mode: .spokenAudio');
    const tokens = read('src/styles/tokens.css');
    const colors = [...tokens.matchAll(/--paper: #([0-9a-f]{6});/g)].map((m) => m[1]);
    expect(new Set(colors).size).toBe(2); // 淺色一個、深色一個（深色在兩個地方寫同一個值）
    for (const hex of new Set(colors)) {
      const [r, g, b] = [0, 2, 4].map((i) => hex.slice(i, i + 2));
      expect(APP).toContain(`UIColor(red: 0x${r} / 255, green: 0x${g} / 255, blue: 0x${b} / 255, alpha: 1)`);
    }
    expect(WEB).toContain('web.backgroundColor = Palette.paper');
  });
});

describe('隱私清單與圖示', () => {
  it('不追蹤、不收集資料', () => {
    const plist = read('ios/Francais/PrivacyInfo.xcprivacy').replace(/\s+/g, '');
    expect(plist).toContain('<key>NSPrivacyTracking</key><false/>');
    expect(plist).toContain('<key>NSPrivacyTrackingDomains</key><array/>');
    expect(plist).toContain('<key>NSPrivacyCollectedDataTypes</key><array/>');
  });

  it('1024×1024 圖示，不透明（App Store 不收有透明的圖示）', () => {
    const dir = 'ios/Francais/Assets.xcassets/AppIcon.appiconset';
    const icon = JSON.parse(read(join(dir, 'Contents.json'))).images[0];
    expect(icon).toMatchObject({ filename: 'AppIcon-1024.png', size: '1024x1024', idiom: 'universal', platform: 'ios' });
    const png = readFileSync(join(dir, icon.filename));
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1024, 1024]);
    expect({ bitDepth: png[24], colorType: png[25] }).toEqual({ bitDepth: 8, colorType: 2 }); // 2 = RGB，沒有 alpha
    // RGB 也能用 tRNS 這一段指定透明色（壓縮工具有時把 RGBA 存成這樣），App Store 一樣會退：逐段看，不能有 tRNS
    const chunks: string[] = [];
    for (let at = 8; at + 8 <= png.length; at += 12 + png.readUInt32BE(at)) chunks.push(png.subarray(at + 4, at + 8).toString('latin1'));
    expect(chunks).not.toContain('tRNS');
    expect(chunks.at(-1)).toBe('IEND');
  });
});

describe('Mac 上的腳本', () => {
  const scripts = readdirSync('ios/tools').filter((n) => n.endsWith('.sh')).map((n) => join('ios/tools', n));

  it('變數一律 ${VAR}（macOS bash 3.2）、用 bash 執行', () => {
    expect(scripts.sort()).toEqual(['ios/tools/archive.sh', 'ios/tools/mac-check.sh', 'ios/tools/run-selftest.sh', 'ios/tools/store-shots.sh']);
    for (const f of scripts) {
      const text = read(f);
      expect(text.startsWith('#!/bin/bash\n'), f).toBe(true);
      const bare = text.split('\n').flatMap((line, i) => (/\$[A-Za-z_]/.test(line) ? [`${f}:${i + 1} ${line.trim()}`] : []));
      expect(bare, '改成 ${VAR}').toEqual([]);
    }
  });

  it.skipIf(!hasBash)('bash -n 語法檢查', () => {
    for (const f of scripts) expect(spawnSync('bash', ['-n', f], { encoding: 'utf8' }).stderr, f).toBe('');
  });

  it('npm run verify 的腳本 lint 也檢查 ios/tools 的腳本', () => {
    expect(read('tools/verify.mjs')).toMatch(/join\(ROOT, 'ios', 'tools'\)/);
  });

  it('selftest.js 可以當 async 函式的本體（callAsyncJavaScript 的用法）', () => {
    const AsyncFunction = Object.getPrototypeOf(async () => undefined).constructor as new (...args: string[]) => unknown;
    expect(() => new AsyncFunction(read('ios/tools/selftest.js'))).not.toThrow();
  });
});

describe('挑模擬器（mac-check.mjs pick）', () => {
  const dev = (name: string, udid: string, state = 'Shutdown', isAvailable = true) => ({ name, udid, state, isAvailable });
  const list: SimulatorList = {
    devices: {
      'com.apple.CoreSimulator.SimRuntime.iOS-26-2': [dev('iPhone 17 Pro', 'p17-26'), dev('iPad Pro 13-inch (M5)', 'pad5-26')],
      'com.apple.CoreSimulator.SimRuntime.iOS-27-1': [
        dev('iPhone 16 Pro', 'p16'),
        dev('iPhone 17 Pro', 'p17-27'),
        dev('iPhone 17 Pro Max', 'p17max'),
        dev('iPhone 17', 'p17plain'),
        dev('iPhone 18 Pro', 'p18-broken', 'Shutdown', false),
        dev('iPad Pro 13-inch (M4)', 'pad4'),
        dev('iPad Pro 13-inch (M5)', 'pad5-27'),
        dev('iPad Pro 11-inch (M5)', 'pad11'),
        dev('iPad Air 13-inch (M3)', 'air3'),
      ],
      'com.apple.CoreSimulator.SimRuntime.watchOS-12-1': [dev('iPhone 99 Pro', 'not-ios')],
    },
  };

  it('iPhone 挑型號最新的 Pro（6.3 吋那一級，不是 Pro Max）、系統最新；iPad 挑 13 吋 Pro；不能用的不挑', () => {
    const picked = pickSimulators(list);
    expect(picked.iphone).toMatchObject({ udid: 'p17-27', name: 'iPhone 17 Pro', os: '27.1' });
    expect(picked.ipad).toMatchObject({ udid: 'pad5-27', name: 'iPad Pro 13-inch (M5)', os: '27.1' });
  });

  it('沒有 Pro 時退一步（一般 iPhone、13 吋 iPad Air）；都沒有時是 null', () => {
    const rest: SimulatorList = { devices: { 'com.apple.CoreSimulator.SimRuntime.iOS-27-1': [dev('iPhone 17', 'plain'), dev('iPad Air 13-inch (M3)', 'air3'), dev('iPad mini (A17 Pro)', 'mini')] } };
    expect(pickSimulators(rest)).toMatchObject({ iphone: { udid: 'plain' }, ipad: { udid: 'air3' } });
    expect(pickSimulators({ devices: {} })).toEqual({ iphone: null, ipad: null });
  });
});

describe('自我測試與判斷（selftest.js → mac-check.mjs judge）', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('App 正常時通過：每一頁都換過、大標題包含該有的字、在 App 裡、沒有 service worker、紀錄寫得進去、三個頁面打得開、設定頁是 App 版', async () => {
    const raw = await runSelftest();
    const result = JSON.parse(raw).result;
    expect(result.pages.map((p: { path: string }) => p.path)).toEqual(routes.flatMap((r) => r.paths));
    const h1 = (path: string) => result.pages.find((p: { path: string }) => p.path === path).h1;
    expect(h1('/')).toBe('Bonjour ! 今天的學習'); // 真的首頁大標題比 routes.json 寫的長
    expect(h1('/lessons/1')).toBe('Bonjour ! 打招呼與自我介紹'); // 記下來的不換行空格換成一般空格
    expect(judgeSelftest(raw, routes)).toEqual({ ok: true, problems: [], voices: ['Thomas fr-FR', 'Amélie fr-CA'] });
    // 每一頁一畫出來就往下走，不是等到逾時才放行（逾時 6 秒，每一頁都等完要好幾十秒；不換行空格沒當成一般空格時，第 1 課會等到逾時）
    expect(selftestMs).toBeLessThan(3000);
  });

  it('每一種問題都會被抓到，並說出是哪裡', async () => {
    const raw = await runSelftest({
      native: false,
      settingsText: '學習紀錄只存在這個瀏覽器。在 Safari 點「分享」按鈕，選「加入主畫面」。',
      brokenPath: '/sounds',
      serviceWorkers: 1,
      storageThrows: true,
      missingFile: 'support.html',
    });
    const { ok, problems } = judgeSelftest(raw, routes);
    expect(ok).toBe(false);
    const all = problems.join('\n');
    for (const must of ['window.francaisNative', '#/sounds 的大標題是「這一頁出了點問題」', 'service worker', 'localStorage：Error: QuotaExceededError', 'support', '沒有說「這是 App 版」', '這個瀏覽器', '加入主畫面']) {
      expect(all, must).toContain(must);
    }
  });

  it('法文標點前的不換行空格：判斷時當成一般空格（第 1 課「Bonjour\u202F!」包含「Bonjour !」）；字真的不一樣時照樣抓得到', async () => {
    const raw = await runSelftest();
    /** App 記下的第 1 課大標題換成 h1（模擬舊版 selftest.js 或單獨跑時，記下來的還有不換行空格） */
    const withLesson = (h1: string) => {
      const data = JSON.parse(raw);
      data.result.pages.find((p: { path: string }) => p.path === '/lessons/1').h1 = h1;
      return JSON.stringify(data);
    };
    expect(judgeSelftest(withLesson('Bonjour\u202F! 打招呼與自我介紹'), routes).ok).toBe(true);
    expect(judgeSelftest(withLesson('Bonjour\u00a0! 打招呼與自我介紹'), routes).ok).toBe(true);
    expect(judgeSelftest(withLesson('Bonsoir\u202F! 打招呼與自我介紹'), routes).problems).toEqual(['#/lessons/1 的大標題是「Bonsoir\u202F! 打招呼與自我介紹」，要包含「Bonjour !」']);
  });

  it('兩頁大標題一樣時，第二頁沒換過去也抓得到（#/review/lesson-1 還是上一頁的畫面）', async () => {
    const { ok, problems } = judgeSelftest(await runSelftest({ stalePath: '/review/lesson-1' }), routes);
    expect(ok).toBe(false);
    expect(problems).toEqual(['#/review/lesson-1 沒有換頁：大標題還是上一頁的「單字複習」']);
  });

  it('一直在載入、沒有大標題的頁面，說的是「沒有畫出大標題」，不是「沒有換頁」', async () => {
    const { ok, problems } = judgeSelftest(await runSelftest({ blankPath: '/stats' }), routes);
    expect(ok).toBe(false);
    expect(problems).toEqual(['#/stats 沒有畫出大標題（一直在載入，或頁面沒畫出來）']);
  });

  it('逾時、出錯、少了頁面都不算通過', () => {
    expect(judgeSelftest('沒有結果（逾時）', routes).ok).toBe(false);
    expect(judgeSelftest(JSON.stringify({ result: { error: 'SyntaxError' } }), routes).problems).toEqual(['自我測試執行出錯：SyntaxError']);
    expect(judgeSelftest(JSON.stringify({ result: { native: true, platform: 'ios', pages: [] } }), routes).problems).toContain('#/ 沒有測到');
  });
});

describe.skipIf(!hasBash || process.platform === 'win32')('mac-check.sh 在假的 Xcode、模擬器上跑（結束碼 0／1／78）', { timeout: 60_000 }, () => {
  // 假的 xcodebuild、xcrun、npm、PlistBuddy：只做 mac-check.sh 用到的那幾件事；node 用真的（挑模擬器、判斷結果）
  const FAKES: Record<string, string> = {
    xcodebuild: [
      '#!/bin/sh',
      'case "$1" in',
      '  -version) [ -n "$FAKE_NO_XCODE" ] && exit 1; echo "Xcode 27.1"; exit 0 ;;',
      '  -showsdks) echo "-sdk iphonesimulator27.1"; exit 0 ;;',
      'esac',
      '[ -n "$FAKE_BUILD_FAIL" ] && { echo "error: fake build failure"; exit 65; }',
      'for a in "$@"; do case "$a" in SYMROOT=*) S="${a#SYMROOT=}" ;; esac; done',
      'A="$S/Debug-iphonesimulator/Francais.app"; mkdir -p "$A/dist"; : >"$A/dist/index.html"; : >"$A/PrivacyInfo.xcprivacy"; : >"$A/Info.plist"',
    ].join('\n'),
    xcrun: [
      '#!/bin/sh',
      '[ "$1" = simctl ] || exit 1',
      'shift',
      'echo "$*" >>"$FAKE_DIR/simctl.log"', // 每一次呼叫都記下來：測試看有沒有改到模擬器、有沒有關掉
      'case "$1" in',
      // 一開始的 `list devices available -j` 給挑模擬器的清單；開機前再看一次的 `list devices` 是文字（FAKE_BOOTED_LATER：那台在編譯時被別人開了）
      '  list) if [ -n "$3" ]; then cat "$FAKE_DIR/devices.json"; elif [ -n "$FAKE_BOOTED_LATER" ]; then echo "    iPhone 17 Pro ($FAKE_BOOTED_LATER) (Booted)"; fi ;;',
      '  install) [ -n "$FAKE_INSTALL_FAIL" ] && { echo "fake install failure"; exit 1; }',
      '    [ -n "$FAKE_INSTALL_HANG" ] && { : >"$FAKE_DIR/hanging"; sleep 20; } ;;',
      '  get_app_container) echo "$FAKE_DIR/container" ;;',
      '  launch) mkdir -p "$FAKE_DIR/container/tmp"; cp "$FAKE_SELFTEST" "$FAKE_DIR/container/tmp/selftest.json" ;;',
      '  io) : >"$4" ;;',
      'esac',
      'exit 0',
    ].join('\n'),
    npm: '#!/bin/sh\nexit 0',
    PlistBuddy: '#!/bin/sh\necho io.github.willisxu.francais',
  };
  const iphone = { name: 'iPhone 17 Pro', udid: 'P', state: 'Shutdown' };
  const ipad = { name: 'iPad Pro 13-inch (M5)', udid: 'D', state: 'Booted' };
  const sims = (...devices: object[]) => ({ devices: { 'com.apple.CoreSimulator.SimRuntime.iOS-27-1': devices } });

  type Opts = { devices?: object; selftest?: string; env?: Record<string, string> };
  /** 假的 Xcode 放進暫存資料夾，回傳資料夾和跑 mac-check.sh 的環境變數 */
  async function fakeXcode(opts: Opts) {
    const selftest = opts.selftest ?? (await runSelftest());
    const dir = mkdtempSync(join(tmpdir(), 'fra-maccheck-'));
    const bin = join(dir, 'bin');
    mkdirSync(bin);
    for (const [name, body] of Object.entries(FAKES)) {
      writeFileSync(join(bin, name), `${body}\n`);
      chmodSync(join(bin, name), 0o755);
    }
    writeFileSync(join(dir, 'devices.json'), JSON.stringify(opts.devices ?? sims(iphone, ipad)));
    writeFileSync(join(dir, 'selftest.json'), selftest);
    const env = { PATH: `${bin}:${dirname(process.execPath)}:/usr/bin:/bin`, HOME: dir, PLISTBUDDY: join(bin, 'PlistBuddy'), FAKE_DIR: dir, FAKE_SELFTEST: join(dir, 'selftest.json'), ...opts.env };
    return { dir, env };
  }
  /** 假的 xcrun simctl 被叫了哪些（每次一行，例如「boot P」） */
  const simctlLog = (dir: string) => (existsSync(join(dir, 'simctl.log')) ? read(join(dir, 'simctl.log')).trim().split('\n') : []);

  async function macCheck(opts: Opts = {}) {
    const { dir, env } = await fakeXcode(opts);
    try {
      const r = spawnSync('bash', ['ios/tools/mac-check.sh', join(dir, 'out')], {
        encoding: 'utf8',
        timeout: 60_000, // 腳本壞掉卡住時一分鐘就失敗，不會等到 run-selftest.sh 的兩分鐘逾時
        killSignal: 'SIGKILL', // 逾時一定停得下來（不管腳本攔了哪些訊號、眼前那一步卡多久）
        env,
      });
      return { code: r.status, out: `${r.stdout}${r.stderr}`, shots: ['iphone.png', 'ipad.png'].filter((f) => existsSync(join(dir, 'out', f))), simctl: simctlLog(dir) };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it('App 正常：iPhone、iPad 都通過，結束碼 0，兩張截圖', async () => {
    const r = await macCheck();
    expect(r.out).toContain('PASS iPhone 17 Pro（iOS 27.1）');
    expect(r.out).toContain('PASS iPad Pro 13-inch (M5)（iOS 27.1）');
    expect(r.out).toContain('PASS iOS 外殼檢查');
    expect(r.code).toBe(0);
    expect(r.shots).toEqual(['iphone.png', 'ipad.png']);
  });

  it('自我測試沒過、編譯失敗：結束碼 1', async () => {
    const bad = await macCheck({ selftest: JSON.stringify({ result: { native: false, pages: [] } }) });
    expect(bad.out).toContain('FAIL iOS 外殼檢查');
    expect(bad.code).toBe(1);
    const broken = await macCheck({ env: { FAKE_BUILD_FAIL: '1' } });
    expect(broken.out).toContain('Xcode 編譯失敗');
    expect(broken.code).toBe(1);
  });

  it('Xcode 不能用、一台模擬器都沒有、少了 iPad：結束碼 78（驗不了，不算通過）', async () => {
    const noXcode = await macCheck({ env: { FAKE_NO_XCODE: '1' } });
    expect(noXcode.out).toContain('INCONCLUSIVE xcodebuild 不能用');
    expect(noXcode.code).toBe(78);
    const none = await macCheck({ devices: { devices: {} } });
    expect(none.out).toContain('INCONCLUSIVE 找不到 iPhone 或 iPad 的模擬器');
    expect(none.out).not.toContain('Xcode 編譯'); // 沒有模擬器就不編譯
    expect(none.code).toBe(78);
    const phoneOnly = await macCheck({ devices: sims(iphone) });
    expect(phoneOnly.out).toContain('PASS iPhone 17 Pro');
    expect(phoneOnly.out).toContain('INCONCLUSIVE 找不到 ipad 的模擬器');
    expect(phoneOnly.code).toBe(78);
  });

  // T-0083 第一輪審查：挑到的模擬器可能正被別的工作用著（例如截圖要的狀態列）；原本是切成淺色、清掉狀態列，裝不了 App 時還留著開機
  it('不改模擬器的外觀和狀態列；原本關著的 iPhone 測完關掉，原本開著的 iPad 不動', async () => {
    const r = await macCheck();
    expect(r.code).toBe(0);
    expect(r.simctl.filter((l) => /^(ui|status_bar) /.test(l))).toEqual([]);
    expect(r.simctl.filter((l) => /^(boot|shutdown) /.test(l))).toEqual(['boot P', 'shutdown P']);
  });

  it('裝不了 App：結束碼 1，這裡開的模擬器一樣關掉', async () => {
    const r = await macCheck({ env: { FAKE_INSTALL_FAIL: '1' } });
    expect(r.out).toContain('FAIL iPhone 17 Pro（iOS 27.1） 裝不了 App');
    expect(r.out).toContain('FAIL iPad Pro 13-inch (M5)（iOS 27.1） 裝不了 App');
    expect(r.code).toBe(1);
    expect(r.simctl.filter((l) => /^(boot|shutdown) /.test(l))).toEqual(['boot P', 'shutdown P']);
  });

  // T-0083 第二輪審查：挑模擬器是在編譯前，編譯的幾分鐘裡別人可能已經開了同一台，不能當成這裡開的、最後把它關掉
  it('開機前再看一次：編譯時被別人開了的那台不再開機，測完也不關', async () => {
    const r = await macCheck({ env: { FAKE_BOOTED_LATER: 'P' } });
    expect(r.code).toBe(0);
    expect(r.simctl.filter((l) => /^(boot|shutdown) /.test(l))).toEqual([]);
  });

  /** 跑 mac-check.sh 到「裝 App」那一步卡住時，送出訊號；回傳結束碼、訊號、送出後多久結束、假 xcrun 的呼叫 */
  async function interrupt(sig: NodeJS.Signals, group: boolean) {
    const { dir, env } = await fakeXcode({ env: { FAKE_INSTALL_HANG: '1' } });
    const child = spawn('bash', ['ios/tools/mac-check.sh', join(dir, 'out')], { detached: true, stdio: 'ignore', env });
    try {
      const exited = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve) => child.on('exit', (code, signal) => resolve({ code, signal })));
      const until = Date.now() + 30_000;
      while (!existsSync(join(dir, 'hanging'))) {
        if (Date.now() > until || child.exitCode !== null) throw new Error(`等不到裝 App 那一步：${simctlLog(dir).join('、')}`);
        await new Promise((r) => setTimeout(r, 20));
      }
      const t0 = Date.now();
      process.kill(group ? -child.pid! : child.pid!, sig);
      const r = await exited;
      return { ...r, ms: Date.now() - t0, simctl: simctlLog(dir) };
    } finally {
      try {
        process.kill(-child.pid!, 'SIGKILL');
      } catch {
        /* 整個群組都結束了 */
      }
      rmSync(dir, { recursive: true, force: true });
    }
  }

  // 會留下 20 秒的假 xcrun：scale-check 自己跑的全部測試（暫存複本裡）不跑這些，免得它在中斷測試之後還寫暫存資料夾
  describe.skipIf(process.env.FRA_SCALE_CHECK === '1')('中途停掉', () => {
    for (const [sig, code, how] of [
      ['SIGINT', 130, '按 Ctrl+C'],
      ['SIGHUP', 129, '關掉終端機視窗'],
    ] as const)
      it(`${how}（整個程序群組收到 ${sig}）：馬上結束、結束碼 ${code}，這裡開的模擬器關掉`, async () => {
        const r = await interrupt(sig, true);
        expect({ code: r.code, signal: r.signal }).toEqual({ code, signal: null });
        expect(r.ms).toBeLessThan(10_000); // 卡住的那一步（20 秒）跟著停，不用等它做完
        expect(r.simctl.filter((l) => /^(boot|shutdown) /.test(l))).toEqual(['boot P', 'shutdown P']);
      }, 60_000);

    // 第二輪審查：攔了 SIGTERM 的話，只送給腳本的 kill（spawnSync 的逾時、kill <pid>）要等眼前這一步做完才停
    it('kill（SIGTERM 只送給腳本）：馬上停，不等眼前這一步做完', async () => {
      const r = await interrupt('SIGTERM', false);
      expect(r.signal).toBe('SIGTERM');
      expect(r.ms).toBeLessThan(10_000);
    }, 60_000);
  });
});

describe('沒有範本 App 的殘留', () => {
  const hitsIn = (pattern: RegExp) =>
    walk('ios')
      .filter((f) => !f.endsWith('.png'))
      .flatMap((f) => read(f).split('\n').flatMap((line, i) => (pattern.test(line) ? [`${f}:${i + 1} ${line.trim()}`] : [])));

  it('ios/ 裡沒有日文教室、開口練習室才有的名稱與功能', () => {
    expect(hitsIn(/nihongo|kaikou|家教|手寫|筆順|KanjiVG|JLPT|五十音|日文/i)).toEqual([]);
  });

  // 外殼是照另一個語言的教室（A-02）改名來的：App 名稱、網址、注入的名稱、儲存的鍵、證據資料夾、語音都要換成法文
  // （名稱寫成字元組與 \u 跳脫：這個檔本身也在 tests/residue.test.ts 的檢查範圍裡）
  it('ios/ 裡沒有範本教室的名稱、舊前綴、語音（只挑法文語音）', () => {
    expect(hitsIn(/ital[i]ano|[Ii]tal[i]an|\u7fa9\u5927\u5229|(^|[^A-Za-z])it[a][.-]|\bit-IT\b|\/\^it\//)).toEqual([]);
    expect(read('ios/tools/selftest.js')).toContain('.filter((v) => /^fr/i.test(v.lang))');
  });

  it('Xcode 的個人設定與建置產物不進 git', () => {
    const ignore = read('.gitignore');
    for (const must of ['xcuserdata/', '*.xcuserstate', 'DerivedData/']) expect(ignore).toContain(must);
  });
});

// T-0083 第一輪審查：改 ios/ 也要算高風險（App 的學習紀錄綁在 francais://app 這個來源，只有 Mac 驗得到）
describe('REVIEW.md 跟著加上 iOS 外殼', () => {
  const lines = read('REVIEW.md').trimEnd().split('\n');
  it('高風險路徑有 ios/**；失敗樣子寫到 App 的來源和 ios/tools 的腳本；還是 60 行以內', () => {
    expect(lines.some((l) => l.startsWith('- `ios/**` — '))).toBe(true);
    expect(lines.find((l) => l.startsWith('- 學習紀錄被蓋掉或丟掉')) ?? '').toContain('francais://app');
    expect(lines.find((l) => l.startsWith('- Mac 上才壞的腳本')) ?? '').toContain('ios/tools/*.sh');
    expect(lines.length).toBeLessThanOrEqual(60);
  });
});
