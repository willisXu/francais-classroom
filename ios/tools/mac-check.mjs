#!/usr/bin/env node
// mac-check.sh 用的小工具（tests/ios-shell.test.ts 也直接測這裡的函式）：
//   node ios/tools/mac-check.mjs pick <devices.json>    從 `xcrun simctl list devices available -j` 挑 iPhone 與 iPad 的模擬器，
//                                                       每行印「標籤<TAB>udid<TAB>狀態<TAB>名稱」（找不到的那一行 udid 是空的）
//   node ios/tools/mac-check.mjs judge <selftest.json>  判斷 App 自我測試（ios/tools/selftest.js）的結果：通過結束碼 0，不通過 1 並列出原因
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// iPhone：App Store 必填的是 Dynamic Island 中尺寸（6.3 吋）那一級，挑型號最新的 Pro；iPad：13 吋
const PHONE = [/^iPhone (\d+) Pro$/, /^iPhone (\d+)$/];
const PAD = [/^iPad Pro 13-inch \(M(\d+)\)$/, /^iPad Air 13-inch \(M(\d+)\)$/];

export function pickSimulators(list) {
  const all = [];
  for (const [runtime, devices] of Object.entries((list && list.devices) || {})) {
    const m = /iOS-(\d+)-(\d+)/.exec(runtime);
    if (!m) continue;
    for (const d of devices) if (d.isAvailable !== false) all.push({ ...d, os: [Number(m[1]), Number(m[2])] });
  }
  const best = (patterns) => {
    for (const re of patterns) {
      const hits = all.map((d) => ({ d, model: Number((re.exec(d.name) || [])[1]) })).filter((h) => h.model > 0);
      if (!hits.length) continue;
      // 型號最新 → 系統最新 → 已經開著的
      hits.sort((a, b) => a.model - b.model || a.d.os[0] - b.d.os[0] || a.d.os[1] - b.d.os[1] || Number(a.d.state === 'Booted') - Number(b.d.state === 'Booted'));
      const { os, ...device } = hits[hits.length - 1].d;
      return { ...device, os: os.join('.') };
    }
    return null;
  };
  return { iphone: best(PHONE), ipad: best(PAD) };
}

/** 空白（含法文標點前的不換行空格 U+202F、U+00A0）當成一個一般空格：畫面上是「Bonjour\u202F!」，routes.json 寫「Bonjour !」 */
const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();

export function judgeSelftest(raw, routes) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, problems: [`自我測試沒有結果（逾時，或 App 沒有開起來）：${String(raw).trim().slice(0, 200)}`], voices: [] };
  }
  const r = data && data.result;
  if (!r || typeof r !== 'object') return { ok: false, problems: ['自我測試沒有回傳結果'], voices: [] };
  if (r.error) return { ok: false, problems: [`自我測試執行出錯：${r.error}`], voices: [] };
  const problems = [];
  if (!r.native || r.platform !== 'ios') problems.push('網頁沒看到 window.francaisNative（platform: ios）：App 沒有注入，或網頁認不得');
  const pages = new Map((r.pages || []).map((p) => [p.path, p]));
  for (const route of routes) {
    for (const path of route.paths) {
      const page = pages.get(path);
      if (!page) problems.push(`#${path} 沒有測到`);
      else if (!page.h1) problems.push(`#${path} 沒有畫出大標題（一直在載入，或頁面沒畫出來）`);
      else if (!page.fresh) problems.push(`#${path} 沒有換頁：大標題還是上一頁的「${page.h1}」`);
      else if (!flat(page.h1).includes(flat(route.h1))) problems.push(`#${path} 的大標題是「${page.h1}」，要包含「${route.h1}」`);
    }
  }
  if (Number(r.serviceWorkers) !== 0) problems.push(`App 裡註冊了 ${r.serviceWorkers} 個 service worker`);
  if (!r.storage) problems.push(`學習紀錄寫不進 localStorage${r.storageError ? `：${r.storageError}` : ''}`);
  for (const name of ['privacy', 'support', 'licenses']) {
    const f = (r.files || {})[name];
    if (!f || !f.ok) problems.push(`App 裡打不開 ${name} 頁：${JSON.stringify(f || null)}`);
  }
  const s = r.settings || {};
  if (!s.appEdition) problems.push('設定頁沒有說「這是 App 版」');
  if (s.browserWording) problems.push('設定頁還寫「這個瀏覽器」');
  if (s.installHint) problems.push('App 裡還教「加入主畫面」');
  const errors = r.errors || [];
  if (errors.length) problems.push(`頁面有錯誤：${errors.slice(0, 3).join('；')}`);
  return { ok: problems.length === 0, problems, voices: r.voices || [] };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, file] = process.argv.slice(2);
  if (cmd === 'pick' && file) {
    const picked = pickSimulators(JSON.parse(readFileSync(file, 'utf8')));
    for (const label of ['iphone', 'ipad']) {
      const d = picked[label];
      console.log([label, d ? d.udid : '', d ? d.state : '', d ? `${d.name}（iOS ${d.os}）` : ''].join('\t'));
    }
  } else if (cmd === 'judge' && file) {
    const routes = JSON.parse(readFileSync(new URL('../../docs/features/routes.json', import.meta.url), 'utf8')).routes;
    const result = judgeSelftest(readFileSync(file, 'utf8'), routes);
    for (const p of result.problems) console.log(`  ✗ ${p}`);
    console.log(`  法文語音：${result.voices.length ? result.voices.join('、') : '沒有（模擬器沒下載語音；不算失敗）'}`);
    process.exitCode = result.ok ? 0 : 1;
  } else {
    console.log('用法：node ios/tools/mac-check.mjs pick <devices.json> | judge <selftest.json>');
    process.exitCode = 2;
  }
}
