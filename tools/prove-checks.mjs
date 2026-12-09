#!/usr/bin/env node
// 證明每條規則「在真的發生過的錯誤上會報錯」：拿重現當時寫法的 fixture 跑檢查，必須失敗；現在的程式必須通過。
// 一個從沒失敗過的檢查，什麼都證明不了。新增規則或新的寫法時，在 PROOFS 加一筆
// （fixture 放 tests/fixtures/lint/，副檔名 .txt 才不會被型別檢查）。
// fixture 裡每個要報錯的行尾寫「// ← 要報錯」：這條規則要剛好在這些行報錯（少報＝漏抓、多報＝誤抓），也不能觸發別的規則。
// 內容檢查（tools/check-fr.mjs）同樣證明：每份 JSON fixture 只錯一個地方，那條規則要報錯、別的規則不能報。
// 用法：node tools/prove-checks.mjs      結束碼：0 全部證明了、1 有規則漏抓或誤抓、現在的程式或內容沒過
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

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
    mistake: '照抄日文教室的儲存鍵、快取名稱（舊的前綴）：同源會讀到或刪掉日文教室的資料',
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
    mistake: '「全部重做」（I-02 第一次獨立驗收）、「再來一輪」（I-04 獨立驗收）把同一題的學習紀錄又記一次',
    fixture: 'tests/fixtures/lint/log-once.tsx.txt',
    as: 'src/pages/Fixture.tsx',
  },
  {
    id: 'storage-prefix',
    mistake: '換個寫法：Cache Storage、IndexedDB、名字不是 KEY／PREFIX 的常數',
    fixture: 'tests/fixtures/lint/storage-prefix-variants.ts.txt',
    as: 'src/state/fixture.ts',
  },
];

const MARK = '← 要報錯';
const RULES = new Set(PROOFS.map((p) => p.id));

/** 內容檢查的證明：fixture 放 tests/fixtures/content/，as 是拿它當成哪個內容檔 */
const SAMPLE = 'content/samples/000-sample.json';
const CONTENT_PROOFS = [
  { id: 'article', fixture: 'article.json', as: SAMPLE, mistake: '冠詞和陰陽性對不上：La sucre（sucre 是陽性，要用 Le）' },
  { id: 'elision', fixture: 'elision.json', as: SAMPLE, mistake: "母音前沒省略：Le ami（要寫 L'ami）" },
  { id: 'contraction', fixture: 'contraction.json', as: SAMPLE, mistake: 'de le sucre（要合寫成 du sucre）' },
  { id: 'possessive', fixture: 'possessive.json', as: SAMPLE, mistake: 'La ma mère（所有格前面不加冠詞）' },
  { id: 'simplified', fixture: 'simplified.json', as: SAMPLE, mistake: '中文欄位有簡體字（们）' },
  { id: 'duplicate-options', fixture: 'duplicate-options.json', as: SAMPLE, mistake: '選擇題有兩個一樣的選項' },
  { id: 'locked-id', fixture: 'locked-id.json', as: 'content/vocab/001.json', mistake: '改了舊的單字卡（a1-0003 的原形）' },
  { id: 'new-word', fixture: 'new-word.json', as: 'content/lessons/001.json', mistake: '第 1 課的會話用了第 3 課才教的字（thé）' },
  { id: 'schema', fixture: 'schema.json', as: SAMPLE, mistake: '例句沒附 lemmas（原形清單）' },
  { id: 'missing-accent', fixture: 'missing-accent.json', as: SAMPLE, mistake: 'cafe（漏打重音，要寫 café）' },
  { id: 'accent-direction', fixture: 'accent-direction.json', as: SAMPLE, mistake: 'mére（重音方向錯，要寫 mère）' },
  { id: 'a-grave', fixture: 'a-grave.json', as: SAMPLE, mistake: 'A demain（介系詞要寫 À）' },
  { id: 'space-before', fixture: 'space-before.json', as: SAMPLE, mistake: 'café!（! 前面要空一格）' },
  { id: 'mainland-term', fixture: 'mainland-term.json', as: SAMPLE, mistake: '中文寫「酸奶」（台灣說優格）' },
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
const content = runCheckIt([]);
const contentClean = content.status === 0;
ok &&= contentClean;
console.log(`${contentClean ? '✓' : '✗'} 現在的內容：${contentClean ? '全部通過內容檢查' : '有問題'}`);
if (!contentClean) console.log(content.stdout.replace(/^/gm, '    '));
console.log(
  ok
    ? `\n證明完成：程式規則 ${RULES.size} 條（${PROOFS.length} 份 fixture）、內容檢查 ${contentRules.size} 條（${CONTENT_PROOFS.length} 份 fixture）都在做錯的例子上報錯，現在的程式與內容都通過。`
    : '\n證明失敗：看上面打 ✗ 的項目。',
);
process.exitCode = ok ? 0 : 1;
