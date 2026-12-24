#!/usr/bin/env node
// store-shots.sh 用的小工具（tests/store-shots.test.ts 也直接測這裡的函式）：
//   node ios/tools/store-shots.mjs plan <devicetypes.json> <runtimes.json>  挑三種尺寸的機型與最新的 iOS，
//                                            每行印「資料夾<TAB>機型 id<TAB>系統 id<TAB>名稱<TAB>像素」（沒有的那一行 id 是空的）
//   node ios/tools/store-shots.mjs js <seed 或截圖名稱>                      印出要在 App 裡跑的 JS
//   node ios/tools/store-shots.mjs check <selftest.json> [png] [像素]         App 說畫面好了、而且 PNG 的大小對，結束碼 0
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEEDS } from '../../tools/fra-seeds.mjs';

export const SHOTS = ['1-today', '2-lesson', '3-sounds', '4-dictation', '5-articles'];
/** App Store Connect 收的直向大小（docs/app-store.md「截圖」） */
export const SLOTS = [
  { dir: 'iPhone-6.9', re: /^iPhone (\d+) Pro Max$/, sizes: ['1320x2868', '1290x2796'] },
  { dir: 'iPhone-6.3', re: /^iPhone (\d+) Pro$/, sizes: ['1206x2622', '1179x2556'] },
  { dir: 'iPad-13', re: /^iPad Pro 13-inch \(M(\d+)\)/, sizes: ['2064x2752', '2048x2732'] },
];

/** 每種尺寸挑型號最新、而且裝得了最新 iOS 的機型 */
export function planDevices(types, runtimes) {
  const ios = ((runtimes && runtimes.runtimes) || [])
    .filter((r) => r.isAvailable !== false && /SimRuntime\.iOS-/.test(r.identifier))
    .map((r) => ({ ...r, v: String(r.version).split('.').map(Number) }))
    .sort((a, b) => b.v[0] - a.v[0] || (b.v[1] || 0) - (a.v[1] || 0));
  const all = (types && types.devicetypes) || [];
  return SLOTS.map((slot) => {
    const models = all
      .map((t) => ({ t, model: Number((slot.re.exec(t.name) || [])[1]) }))
      .filter((m) => m.model > 0)
      .sort((a, b) => b.model - a.model);
    for (const { t } of models)
      for (const r of ios) {
        const supported = r.supportedDeviceTypes;
        if (!supported || supported.some((s) => s.identifier === t.identifier))
          return { dir: slot.dir, type: t.identifier, runtime: r.identifier, name: `${t.name}（iOS ${r.version}）`, sizes: slot.sizes };
      }
    return { dir: slot.dir, type: '', runtime: '', name: '', sizes: slot.sizes };
  });
}

export function shotScript(shot, now = Date.now()) {
  if (shot !== 'seed' && !SHOTS.includes(shot)) throw new Error(`沒有 ${shot} 這張；可用 ${SHOTS.join('、')}`);
  const seed = shot === 'seed' ? Object.entries(SEEDS['a1-done'](now)).map(([k, v]) => [k, JSON.stringify(v)]) : [];
  const body = readFileSync(new URL('./store-shots.js', import.meta.url), 'utf8');
  return `const SHOT = ${JSON.stringify(shot)};\nconst SEED = ${JSON.stringify(seed)};\n${body}`;
}

/** App 回傳的結果；png 是截圖的內容（seed 那一步沒有截圖，不用給）。沒問題回傳 null，有問題回傳原因 */
export function checkShot(raw, png, sizes) {
  let result;
  try {
    result = JSON.parse(raw).result;
  } catch {
    return `App 沒有回應（逾時或沒開起來）：${String(raw).trim().slice(0, 120)}`;
  }
  if (!result || !result.ok) return (result && (result.why || result.error)) || 'App 沒有回傳結果';
  if (!png) return null;
  if (png.length < 24 || png.subarray(1, 4).toString() !== 'PNG') return '截圖不是 PNG';
  const size = `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
  return sizes.includes(size) ? null : `截圖大小是 ${size}，App Store Connect 要 ${sizes.join(' 或 ')}`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, a, b, c] = process.argv.slice(2);
  const json = (f) => JSON.parse(readFileSync(f, 'utf8'));
  if (cmd === 'plan' && a && b) for (const d of planDevices(json(a), json(b))) console.log([d.dir, d.type, d.runtime, d.name, d.sizes.join('|')].join('\t'));
  else if (cmd === 'js' && a) process.stdout.write(shotScript(a));
  else if (cmd === 'check' && a) {
    const why = checkShot(readFileSync(a, 'utf8'), b ? readFileSync(b) : null, (c || '').split('|'));
    if (why) console.log(`  ✗ ${why}`);
    process.exitCode = why ? 1 : 0;
  } else {
    console.log('用法：node ios/tools/store-shots.mjs plan <devicetypes.json> <runtimes.json> | js <seed 或截圖名稱> | check <selftest.json> [png] [像素]');
    process.exitCode = 2;
  }
}
