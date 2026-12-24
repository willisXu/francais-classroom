// 商店截圖用（Debug 版才跑）：和 selftest.js 一樣由 run-selftest.sh 交給 App 執行。store-shots.mjs 會在最前面加上
// const SHOT = 要拍哪一張（或 'seed'）、const SEED = 學習紀錄。畫面停在要拍的樣子才回傳，截圖由 store-shots.sh 拍。
// 只用畫面上真的有的按鈕操作，不改畫面；拍不成就回傳 { ok: false, why }。
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const waitFor = async (check, ms) => {
  const end = Date.now() + ms;
  for (;;) {
    const value = check();
    if (value || Date.now() > end) return value;
    await sleep(100);
  }
};
const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const $ = (sel) => document.querySelector(sel);
const button = (root, text) => [...root.querySelectorAll('button')].find((b) => flat(b.textContent) === text);
const open = async (path, h1) => {
  location.hash = '#' + path;
  return waitFor(() => flat(($('main h1') || {}).textContent).includes(h1), 8000);
};
/** 把某個元素放到畫面上方（留一點空），焦點框拿掉；沒有給元素就捲到最上面 */
const frame = async (el, gap) => {
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  const top = el ? el.getBoundingClientRect().top + window.scrollY - gap : 0;
  window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
  await sleep(700);
};
const type = (input, value) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
};
const fail = (why) => ({ ok: false, why });

if (SHOT === 'seed') {
  for (const [key, value] of SEED) localStorage.setItem(key, value);
  await sleep(2000); // 等 WebKit 寫進檔案：接著 App 會被關掉再開
  return { ok: true };
}
if (localStorage.getItem('fra.lessons') === null) return fail('學習紀錄沒有寫進 App（seed 那一步沒成功）');
// 沒有法文語音時，頁面上方是下載說明、聽寫不出題：不能拿來當商店截圖
const french = () => (window.speechSynthesis ? speechSynthesis.getVoices() : []).some((v) => /^fr/i.test(v.lang));
if (!(await waitFor(french, 15000))) return fail('這個模擬器沒有法文語音');
await waitFor(() => $('main h1'), 8000);

if (SHOT === '1-today') {
  if (!(await open('/', '今天的學習'))) return fail('首頁沒有畫出來');
  await frame(null, 0);
  return { ok: true };
}
if (SHOT === '2-lesson') {
  if (!(await open('/lessons/9', 'Je voudrais'))) return fail('第 9 課沒有畫出來');
  if (!(await waitFor(() => $('.dialog'), 8000))) return fail('第 9 課沒有會話');
  await frame($('.dialog').closest('section') || $('.dialog'), 72);
  return { ok: true };
}
if (SHOT === '3-sounds') {
  if (!(await open('/sounds', '法文怎麼念'))) return fail('發音表沒有畫出來');
  await frame(null, 0);
  return { ok: true };
}
if (SHOT === '4-dictation') {
  if (!(await open('/dictation', '聽寫'))) return fail('聽寫頁沒有畫出來');
  if (!(await waitFor(() => $('#dict-input'), 8000))) return fail('聽寫沒有出題');
  const answer = async (text) => {
    type($('#dict-input'), text);
    await sleep(100);
    button($('.dict-form'), '對答案').click();
    await waitFor(() => $('.dict-card .drill-verdict'), 3000);
    await sleep(150);
    return flat($('.dict-card .drill-verdict strong').textContent);
  };
  // 找一句有 é、è、ê、ç 的：先看正確答案，再照打、只少一個重音，畫面就是「差一點」
  for (let i = 0; i < 60; i++) {
    if (!$('#dict-input')) {
      button($('.dict-card'), '再來一輪').click();
      await waitFor(() => $('#dict-input'), 3000);
    }
    await answer('x');
    const right = flat($('.dict-card .dict-answer').textContent);
    if (/[éèêç]/.test(right) && right.length <= 40) {
      const typed = right.replace(/[éèêç]/, (c) => (c === 'ç' ? 'c' : 'e'));
      if ((await answer(typed)) === '差一點') {
        await frame($('.dict-card'), 64);
        return { ok: true, sentence: right, typed };
      }
    }
    $('.dict-card .drill-verdict .btn-primary').click();
    await sleep(150);
  }
  return fail('找不到可以判「差一點」的句子');
}
if (SHOT === '5-articles') {
  if (!(await open('/articles', '冠詞練習'))) return fail('冠詞練習沒有畫出來');
  // 答對、是冠詞題（不是只猜陰陽性）、也不是酒的那一題；選項隨機挑，最多試 120 題
  for (let i = 0; i < 120; i++) {
    const options = [...document.querySelectorAll('.article-card .dq-opt')];
    if (!options.length) {
      button($('.article-card'), '再來一輪').click();
      await sleep(200);
      continue;
    }
    const prompt = flat($('.article-card .article-prompt').textContent);
    options[Math.floor(Math.random() * options.length)].click();
    await waitFor(() => $('.article-card .drill-verdict'), 3000);
    if ($('.article-card .drill-verdict.is-ok') && !/陰陽性/.test($('.article-card .dq-n').textContent) && !/vin|bière|champagne|alcool/.test(prompt)) {
      await frame(null, 0);
      return { ok: true, question: prompt };
    }
    $('.article-card .drill-verdict .btn-primary').click();
    await sleep(150);
  }
  return fail('沒有答對的冠詞題');
}
return fail('不認得的截圖：' + SHOT);
