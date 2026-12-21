#!/usr/bin/env node
// 證明每條規則「在真的發生過的錯誤上會報錯」：拿重現當時寫法的 fixture 跑檢查，必須失敗；現在的程式必須通過。
// 一個從沒失敗過的檢查，什麼都證明不了。新增規則或新的寫法時，在 PROOFS 加一筆
// （fixture 放 tests/fixtures/lint/，副檔名 .txt 才不會被型別檢查）。
// fixture 裡每個要報錯的行尾寫「// ← 要報錯」：這條規則要剛好在這些行報錯（少報＝漏抓、多報＝誤抓），也不能觸發別的規則。
// 內容檢查（tools/check-fr.mjs）同樣證明：每份 JSON fixture 只錯一個地方，那條規則要報錯、別的規則不能報。
// 法文規則（F-02）的 fixture 是一行一句（tests/fixtures/content/fr-*.txt，格式見 check-fr.mjs 的 checkLines）：
// 行尾標「// ← 要報錯」的行要剛好報這條規則（少報＝漏抓、多報＝誤抓），沒標的正確句子不能報任何規則。
// 用法：node tools/prove-checks.mjs      結束碼：0 全部證明了、1 有規則漏抓或誤抓、現在的程式或內容沒過
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkLines } from './check-fr.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LINT = join(ROOT, 'tools/lint-rules.mjs');

const PROOFS = [
  {
    id: 'focus-timer',
    mistake: '日文教室 r1～r4 審查：用 setTimeout／requestAnimationFrame 放焦點，焦點常掉到頁首',
    fixture: 'tests/fixtures/lint/focus-timer.tsx.txt',
    as: 'src/pages/Fixture.tsx',
  },
  {
    id: 'direct-time',
    mistake: '日文教室換日、手機時間錯亂修了四輪：頁面各自 new Date()／Date.now()',
    fixture: 'tests/fixtures/lint/direct-time.tsx.txt',
    as: 'src/components/Fixture.tsx',
  },
  {
    id: 'local-storage',
    mistake: '日文教室兩個分頁互蓋紀錄修了四次：繞過 store 就沒有保護',
    fixture: 'tests/fixtures/lint/local-storage.ts.txt',
    as: 'src/lib/fixture.ts',
  },
  {
    id: 'storage-prefix',
    mistake: '照抄日文教室或範本（2228dae）的儲存鍵、快取名稱（舊的前綴）：同源會讀到或刪掉對方的資料',
    fixture: 'tests/fixtures/lint/storage-prefix.ts.txt',
    as: 'src/state/fixture.ts',
  },
  {
    id: 'focus-timer',
    mistake: '換個寫法：setTimeout(go)、requestAnimationFrame(later)、queueMicrotask、多行的箭頭函式',
    fixture: 'tests/fixtures/lint/focus-timer-variants.tsx.txt',
    as: 'src/pages/Fixture.tsx',
  },
  {
    id: 'direct-time',
    mistake: '換個寫法：Date() 不加 new',
    fixture: 'tests/fixtures/lint/direct-time-variants.tsx.txt',
    as: 'src/components/Fixture.tsx',
  },
  {
    id: 'log-once',
    mistake: '「全部重做」（I-02 第一次獨立驗收）、「再來一輪」（I-04 獨立驗收）把同一題的學習紀錄又記一次；之後新加的練習種類也要抓到',
    fixture: 'tests/fixtures/lint/log-once.tsx.txt',
    as: 'src/pages/Fixture.tsx',
  },
  {
    id: 'storage-prefix',
    mistake: '換個寫法：Cache Storage、IndexedDB、sessionStorage、service worker 的安裝記號、名字不是 KEY／PREFIX 的常數',
    fixture: 'tests/fixtures/lint/storage-prefix-variants.ts.txt',
    as: 'src/state/fixture.ts',
  },
];

const MARK = '← 要報錯';
const RULES = new Set(PROOFS.map((p) => p.id));

/** 內容檢查的證明：fixture 放 tests/fixtures/content/，as 是拿它當成哪個內容檔 */
const SAMPLE = 'content/samples/000-sample.json';
const CONTENT_PROOFS = [
  { id: 'simplified', fixture: 'simplified.json', as: SAMPLE, mistake: '中文欄位有簡體字（们）' },
  { id: 'duplicate-options', fixture: 'duplicate-options.json', as: SAMPLE, mistake: '選擇題有兩個一樣的選項（un、une、un）' },
  { id: 'locked-id', fixture: 'locked-id.json', as: 'content/vocab/001.json', mistake: '改了舊的單字卡（a1-0003 的原形 au revoir）' },
  { id: 'new-word', fixture: 'new-word.json', as: 'content/lessons/001.json', mistake: '第 1 課的會話用了沒有單字卡的字（編出來的 zorblanc，不會有卡）' },
  { id: 'schema', fixture: 'schema.json', as: SAMPLE, mistake: '例句沒附 lemmas（原形清單）' },
  {
    id: 'schema',
    fixture: 'irregular-plural.json',
    as: 'content/samples/000-vocab.json',
    mistake: 'F-02 複驗：œil 的卡沒寫 plural，check-fr 回「沒有問題」、背面推成 les œils（推導不了的複數一定要寫：œil → yeux）',
  },
  {
    id: 'schema',
    fixture: 'proper-noun.json',
    as: 'content/samples/000-vocab.json',
    mistake: 'F-05 第一輪審查：國名（États-Unis）、語言名（français）的卡沒寫 proper，冠詞練習出 des États-Unis、un français（大寫開頭的名詞與語言名要寫 "proper": true）',
  },
  { id: 'mainland-term', fixture: 'mainland-term.json', as: SAMPLE, mistake: '中文寫「出租車」（台灣說計程車）' },
  { id: 'apostrophe-typographic', fixture: 'apostrophe.json', as: SAMPLE, mistake: "法文句子用了彎的撇號（J’aime，要寫 J'aime）" },
  { id: 'apostrophe-typographic', fixture: 'apostrophe-fullwidth.json', as: SAMPLE, mistake: '換個寫法：全形撇號（J＇aime）；F-01 第一次審查發現內容檢查不擋、詞塊接合也不認得' },
  { id: 'apostrophe-typographic', fixture: 'apostrophe-modifier.json', as: SAMPLE, mistake: '換個寫法：ʼ（U+02BC，Jʼaime）；F-01 第一次審查發現內容檢查不擋、詞塊接合也不認得' },
];
/**
 * 法文規則的證明（F-02）：每條規則一份一行一句的 fixture（tests/fixtures/content/fr-<規則>.txt），
 * 做錯的句子行尾標「// ← 要報錯」，同一份裡放幾句不能報錯的正確句子（le héros、Ce n'est pas du pain…）。
 */
const FR_PROOFS = [
  { id: 'elision', mistake: '該省略沒省略、撇號後面空格、h aspiré 前面省略（le ami、je ai、ce est、si il、Je m\' appelle、l\'haricot）；F-02 第一輪審查：le hypermarché、j\'hume、à le hôtel' },
  { id: 'contraction', mistake: 'à le、à les、de le、de les 接名詞沒有縮合（à le cinéma；de le voir 的 le 是代名詞不報）；F-02 第一輪審查：au aéroport、du argent；F-02 複驗：au États-Unis、au Italie、du Italie（地名：aux、en、d\'）' },
  { id: 'vowel-form', mistake: '母音前沒換形（ma amie、ce homme、un beau ami），或子音前用了 cet、bel；F-02 第一輪審查：ce après-midi、une bel table（Le nouveau arrive 不報）' },
  { id: 'article-gender', mistake: '冠詞和單字卡的陰陽性不合（une café、le table），同形不同性的 livre 用錯卡或沒寫卡片 id；F-02 第一輪審查：cet table 只報 cette' },
  { id: 'negation-de', mistake: '否定以後還用 un、du、de la（Je n\'ai pas un chat）；être、venir du、pas du tout、對比句不報；F-02 第一輪審查：pas une voiture、Pourquoi … pas de la viande ?（de lait、強調、客氣的請求不報）' },
  { id: 'accent', mistake: '漏了重音、ç、œ 與傳統拼法的 î、û（ca va、tres、soeur、mangons、Ou est、plait、connaitre）；F-02 第一輪審查：Merci, a demain !（Marie, ma sœur, a ce soir… 不報）；F-02 複驗：Merci, a demain matin !、Merci, a midi !' },
  { id: 'inversion', mistake: '倒裝少了 -t-（parle-il、a-elle、va-on），或寫成 -t\'' },
  { id: 'number', mistake: 'quatre-vingt、deux cent 在最後沒加 s、mille 加了 s（page quatre-vingt、deux cent mille 不報）' },
  { id: 'capital', mistake: '句中的星期、月份、parler 後面的語言名大寫（Lundi、Janvier、il parle Français）；F-02 第一輪審查：J\'apprends l\'Anglais（引語、14-Juillet 不報）' },
  { id: 'punct-fr', mistake: '? ! : ; 前面沒空格、« » 內側沒空格（Ça va?、«Bonjour»）' },
  { id: 'marks', mistake: '念法標記拿掉標記後和 fr 不同、et‿、h aspiré 前與子音前的連音（les‿haricots、les‿croissants）' },
  { id: 'say-needed', mistake: '會念的句子有 M.、Mme、8 h、€ 卻沒有 say，或 say 裡還是縮寫' },
  {
    id: 'dictation-accept',
    mistake: 'F-04 規劃：聽寫題 Il parle avec le serveur. 只收一種寫法，寫 Ils parlent（念法一樣）被判錯；accept 寫錯另一種寫法（Elles parlent）也一樣；F-04 第一輪審查：lemmas 漏列動詞就放過、Elle gèle. 當成天氣的非人稱',
  },
];
const CHECK_IT = join(ROOT, 'tools/check-fr.mjs');
const runCheckIt = (args) => spawnSync(process.execPath, [CHECK_IT, ...args], { cwd: ROOT, encoding: 'utf8' });

const run = (args) => spawnSync(process.execPath, [LINT, ...args], { cwd: ROOT, encoding: 'utf8' });

let ok = true;
for (const p of PROOFS) {
  const want = readFileSync(join(ROOT, p.fixture), 'utf8')
    .split('\n')
    .flatMap((line, i) => (line.includes(MARK) ? [i + 1] : []));
  const r = run(['--files', join(ROOT, p.fixture), '--as', p.as, '--json']);
  let got = [];
  try {
    got = JSON.parse(r.stdout);
  } catch {
    got = [{ rule: '(讀不懂輸出)', line: 0 }];
  }
  const lines = got.filter((x) => x.rule === p.id).map((x) => x.line);
  const missed = want.filter((l) => !lines.includes(l));
  const extra = lines.filter((l) => !want.includes(l));
  const others = got.filter((x) => x.rule !== p.id);
  const proved = want.length > 0 && r.status === 1 && !missed.length && !extra.length && !others.length;
  ok &&= proved;
  console.log(`${proved ? '✓' : '✗'} ${p.id}：${proved ? `每個標記處都報錯了（${want.length} 處）` : '沒有剛好在標記的地方報錯'}　← ${p.mistake}`);
  if (!want.length) console.log(`    ${p.fixture} 沒有標「${MARK}」的行`);
  if (missed.length) console.log(`    漏抓：第 ${missed.join('、')} 行（這條規則證明不了什麼）`);
  if (extra.length) console.log(`    誤抓：第 ${extra.join('、')} 行（沒有標記的寫法也報錯）`);
  for (const x of others) console.log(`    別的規則也報錯：[${x.rule}] 第 ${x.line} 行`);
}
const now = run([]);
const clean = now.status === 0;
ok &&= clean;
console.log(`${clean ? '✓' : '✗'} 現在的程式：${clean ? `${RULES.size} 條規則都通過` : '有問題'}`);
if (!clean) console.log(now.stdout.replace(/^/gm, '    '));

console.log('');
const contentRules = new Set();
for (const p of CONTENT_PROOFS) {
  const r = runCheckIt(['--files', join(ROOT, 'tests/fixtures/content', p.fixture), '--as', p.as, '--json']);
  let got = [];
  try {
    got = JSON.parse(r.stdout);
  } catch {
    got = [{ rule: '(讀不懂輸出)' }];
  }
  const mine = got.filter((x) => x.rule === p.id);
  const others = got.filter((x) => x.rule !== p.id);
  const proved = r.status === 1 && mine.length > 0 && !others.length;
  ok &&= proved;
  if (proved) contentRules.add(p.id);
  console.log(`${proved ? '✓' : '✗'} 內容 ${p.id}：${proved ? `在 fixture 上報錯了（${mine.length} 處）` : mine.length ? '還有別的規則也報錯' : '沒有報錯（這條規則證明不了什麼）'}　← ${p.mistake}`);
  for (const x of others) console.log(`    別的規則也報錯：[${x.rule}] ${x.path ?? ''} ${x.message ?? ''}`);
}
console.log('');
const frRules = new Set();
for (const p of FR_PROOFS) {
  const fixture = `tests/fixtures/content/fr-${p.id}.txt`;
  let r;
  try {
    r = checkLines(readFileSync(join(ROOT, fixture), 'utf8'));
  } catch (e) {
    r = { findings: [{ rule: '(讀不懂 fixture)', path: '', message: String(e) }], marked: [], lineOf: () => 0 };
  }
  const lines = r.findings.filter((x) => x.rule === p.id).map((x) => r.lineOf(x));
  const missed = r.marked.filter((l) => !lines.includes(l));
  const extra = [...new Set(lines.filter((l) => !r.marked.includes(l)))];
  const others = r.findings.filter((x) => x.rule !== p.id);
  const proved = r.marked.length > 0 && !missed.length && !extra.length && !others.length;
  ok &&= proved;
  if (proved) frRules.add(p.id);
  console.log(`${proved ? '✓' : '✗'} 法文 ${p.id}：${proved ? `每個標記處都報錯了（${r.marked.length} 處），正確句沒有誤報` : '沒有剛好在標記的地方報錯'}　← ${p.mistake}`);
  if (!r.marked.length) console.log(`    ${fixture} 沒有標「${MARK}」的行`);
  if (missed.length) console.log(`    漏抓：第 ${missed.join('、')} 行（這條規則證明不了什麼）`);
  if (extra.length) console.log(`    誤抓：第 ${extra.map((l) => l || '（對不到行）').join('、')} 行（沒有標記的句子也報錯）`);
  for (const x of others) console.log(`    別的規則也報錯：[${x.rule}] 第 ${r.lineOf(x) || '?'} 行 ${x.path ?? ''} ${x.message ?? ''}`);
}

const content = runCheckIt([]);
const contentClean = content.status === 0;
ok &&= contentClean;
console.log(`${contentClean ? '✓' : '✗'} 現在的內容：${contentClean ? '全部通過內容檢查' : '有問題'}`);
if (!contentClean) console.log(content.stdout.replace(/^/gm, '    '));
console.log(
  ok
    ? `\n證明完成：程式規則 ${RULES.size} 條（${PROOFS.length} 份 fixture）、內容檢查 ${contentRules.size} 條（${CONTENT_PROOFS.length} 份 fixture）、法文規則 ${frRules.size} 條（${FR_PROOFS.length} 份一行一句的 fixture）都在做錯的例子上報錯，現在的程式與內容都通過。`
    : '\n證明失敗：看上面打 ✗ 的項目。',
);
process.exitCode = ok ? 0 : 1;
