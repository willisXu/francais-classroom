// 法文教室 App 的自我測試（Debug 版才跑）：ios/tools/run-selftest.sh 把檔案路徑交給 App（環境變數 SELFTEST_JS），
// 首頁載入後由 WKWebView 的 callAsyncJavaScript 當成 async 函式的本體執行，回傳值寫進 App 的 tmp/selftest.json。
// 這裡只收集，判斷在 ios/tools/mac-check.mjs 的 judgeSelftest()。mac-check.sh 會在最前面加上
// const ROUTES = docs/features/routes.json 的內容，逐頁打開、比對大標題；單獨跑時只看首頁和設定頁。
const routes =
  typeof ROUTES === 'object' && ROUTES && Array.isArray(ROUTES.routes)
    ? ROUTES.routes
    : [
        { id: 'home', paths: ['/'], h1: '今天的學習' },
        { id: 'settings', paths: ['/settings'], h1: '設定與資料' },
      ];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const waitFor = async (check, ms) => {
  const end = Date.now() + ms;
  for (;;) {
    let value = null;
    try {
      value = check();
    } catch (e) {
      value = null;
    }
    if (value || Date.now() > end) return value;
    await sleep(100);
  }
};
const errors = [];
const onError = (e) => errors.push(String((e && (e.message || e.reason)) || e));
window.addEventListener('error', onError);
window.addEventListener('unhandledrejection', onError);
// 目前的網址（HashRouter）：'' 和 '#/' 都是首頁；每一頁自己的大標題在 main 裡
const here = () => location.hash.replace(/^#/, '').split('?')[0] || '/';
const heading = () => document.querySelector('main h1') || document.querySelector('h1');
// 大標題的字：空白（含 ? ! ; : 前面的不換行空格 U+202F、U+00A0）一律當成一個一般空格再比。畫面上的法文經過 displayFr
// （src/lib/french.mjs），第 1 課的大標題是「Bonjour\u202F!」，routes.json 寫的是一般空格的「Bonjour !」（和 tests/render-smoke.test.ts 一樣的比法）
const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
// 打開一頁，等它畫出來：換網址時整頁會重新掛上（Layout 的 ErrorBoundary 用網址當 key），所以先在舊的大標題做記號，
// 等沒有記號的新大標題出現、而且包含功能地圖寫的字（routes.json 的 h1 是「要包含的字」）。
// 兩頁大標題一樣時（#/review/all、#/review/lesson-1）也不會拿上一頁的充數：還是舊的就回報 fresh: false。
const open = async (path, h1) => {
  const moving = here() !== path;
  const old = heading();
  if (moving && old) old.setAttribute('data-selftest-old', '');
  if (moving) location.hash = '#' + path;
  await waitFor(() => {
    const el = heading();
    return !!el && !el.hasAttribute('data-selftest-old') && flat(el.textContent).includes(flat(h1));
  }, 6000);
  const el = heading();
  return { h1: flat(el && el.textContent), fresh: !!el && !el.hasAttribute('data-selftest-old') };
};

const out = {
  native: !!window.francaisNative,
  platform: (window.francaisNative && window.francaisNative.platform) || null,
  href: location.href,
  pages: [],
};

// 每一頁都畫得出來：大標題包含功能地圖（docs/features/routes.json）寫的字
for (const route of routes) {
  for (const path of route.paths) {
    const seen = await open(path, route.h1);
    out.pages.push({ id: route.id, path, expect: route.h1, h1: seen.h1, fresh: seen.fresh });
  }
}

// 設定頁說的是 App 版（不是網頁版的「這個瀏覽器」「加入主畫面」）
await open('/settings', '設定與資料');
const settingsText = (document.querySelector('main') || document.body).textContent || '';
out.settings = {
  appEdition: settingsText.includes('這是 App 版'),
  browserWording: settingsText.includes('這個瀏覽器'),
  installHint: settingsText.includes('加入主畫面'),
};

// App 裡不註冊 service worker（檔案本來就在 App 裡）
out.serviceWorkers =
  navigator.serviceWorker && navigator.serviceWorker.getRegistrations ? (await navigator.serviceWorker.getRegistrations()).length : 0;

// 學習紀錄寫得進去、讀得回來（測試用的鍵，讀完就刪）
try {
  localStorage.setItem('fra.selftest', '1');
  out.storage = localStorage.getItem('fra.selftest') === '1';
  localStorage.removeItem('fra.selftest');
  out.storageError = null;
} catch (e) {
  out.storage = false;
  out.storageError = String(e);
}

// 打包在 App 裡的頁面：隱私權政策、支援頁、授權全文（設定頁與頁尾的連結）
const readPage = async (file) => {
  try {
    const res = await fetch('./' + file, { cache: 'no-store' });
    return { status: res.status, text: await res.text(), fetchError: null };
  } catch (e) {
    // fetch 不行時改用看不見的 iframe 讀（同一個來源）
    const frame = document.createElement('iframe');
    frame.style.display = 'none';
    frame.src = './' + file;
    document.body.appendChild(frame);
    const text = await waitFor(() => {
      const doc = frame.contentDocument;
      return doc && doc.readyState === 'complete' && doc.body ? doc.body.textContent : null;
    }, 5000);
    frame.remove();
    return { status: text ? 200 : 0, text: text || '', fetchError: String(e) };
  }
};
out.files = {};
for (const [name, file, must] of [
  ['privacy', 'privacy.html', '隱私權政策'],
  ['support', 'support.html', '支援'],
  ['licenses', 'THIRD-PARTY-LICENSES.md', 'MIT'],
]) {
  const page = await readPage(file);
  out.files[name] = { status: page.status, ok: page.status === 200 && page.text.includes(must), fetchError: page.fetchError };
}

// 法文語音（模擬器不一定有；只記錄，不算失敗）
out.voices = (window.speechSynthesis && speechSynthesis.getVoices ? speechSynthesis.getVoices() : [])
  .filter((v) => /^fr/i.test(v.lang))
  .map((v) => v.name + ' ' + v.lang);

// 回到首頁再截圖
await open('/', '今天的學習');
await sleep(800);
window.removeEventListener('error', onError);
window.removeEventListener('unhandledrejection', onError);
out.errors = errors;
return out;
