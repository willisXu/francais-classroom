#!/usr/bin/env node
// 跨模型第二意見：把任務（Done means／Keep）、diff、驗證結果交給另一家的模型（預設 Gemini）挑毛病。
// 預設只印出要送的內容與估計費用，不連網；加 --send 才會真的送出（要 GEMINI_API_KEY，會產生費用）。
// 在任何 git repo 都能用：node tools/second-opinion.mjs --base main [--task 任務.md] [--evidence .fra-evidence/verify-….json]
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// 2026-11-25 查 https://ai.google.dev/gemini-api/docs/pricing（Standard、提示 ≤ 200k tokens，美元／百萬 tokens）
const PRICES = {
  'gemini-3.1-pro-preview': { input: 2.0, output: 12.0 },
  'gemini-3.5-flash': { input: 1.5, output: 9.0 },
};
const DEFAULT_MODEL = 'gemini-3.1-pro-preview';
const EXPECTED_OUTPUT_TOKENS = 3000;
const SECRET = /(sk-ant-[a-z0-9]{2,}-[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{35}|-----BEGIN [A-Z ]*PRIVATE KEY-----|\b\d{8,10}:AA[A-Za-z0-9_-]{30,})/;

const SYSTEM = `你是第二位審查者，和寫這段程式、做第一次驗收的都不是同一個模型。用繁體中文（台灣用語）回答。
只根據下面的任務條件、diff 與驗證輸出判斷，不要假設看不到的程式。
第一行只能是 PASS、PASS+NOTES 或 FAIL。接著逐條列出：哪一條 Done means 或 Keep 沒有被證據證明、
diff 裡可能的錯誤（寫檔名與行號）、驗證輸出和宣稱不一致的地方。沒有問題就說沒有，不要湊數。`;

function args(argv) {
  const o = { base: null, task: null, evidence: [], model: DEFAULT_MODEL, send: false, endpoint: 'https://generativelanguage.googleapis.com', maxChars: 400_000 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const v = () => argv[++i];
    if (a === '--base') o.base = v();
    else if (a === '--task') o.task = v();
    else if (a === '--evidence') o.evidence.push(v());
    else if (a === '--model') o.model = v();
    else if (a === '--send') o.send = true;
    else if (a === '--dry-run') o.send = false;
    else if (a === '--endpoint') o.endpoint = v();
    else if (a === '--max-chars') o.maxChars = Number(v());
    else if (a === '--help' || a === '-h') o.help = true;
    else throw new Error(`不認得的選項 ${a}`);
  }
  return o;
}

function git(...a) {
  const r = spawnSync('git', a, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`git ${a.join(' ')} 失敗：${r.stderr.trim()}`);
  return r.stdout;
}

function estimateTokens(text) {
  let ascii = 0;
  let other = 0;
  for (const ch of text) ch.charCodeAt(0) < 128 ? ascii++ : other++;
  return Math.ceil(ascii / 4 + other / 1.5);
}

const opts = args(process.argv.slice(2));
if (opts.help || !opts.base) {
  console.log(`用法：node tools/second-opinion.mjs --base <基準分支或 commit> [--task 任務.md] [--evidence 檔案]… [--model ${Object.keys(PRICES).join('|')}] [--send]
預設只印出要送的內容與估計費用（不連網）。--send 才送出，要先設定環境變數 GEMINI_API_KEY，會產生費用。`);
  process.exit(opts.help ? 0 : 2);
}

const repo = git('rev-parse', '--show-toplevel').trim();
const head = git('rev-parse', '--short', 'HEAD').trim();
// 鎖定檔只是套件版本，不值得花 token
const diff = git('diff', '--no-color', `${opts.base}...HEAD`, '--', '.', ':(exclude)package-lock.json', ':(exclude)uv.lock', ':(exclude)*.lock');
const task = opts.task ? readFileSync(opts.task, 'utf8') : '（沒有提供任務檔：請在 PASS 之前指出缺少 Done means／Keep）';
const evidence = opts.evidence.map((f) => `### ${f}\n${readFileSync(f, 'utf8').slice(0, 20_000)}`).join('\n\n') || '（沒有提供驗證輸出）';
const user = `## 任務\n${task}\n\n## 驗證輸出\n${evidence}\n\n## diff（${opts.base}...${head}）\n\`\`\`diff\n${diff}\n\`\`\``;

if (SECRET.test(user)) {
  console.error('停止：要送出的內容裡有看起來像金鑰或私鑰的字串。先把它從 diff 或證據裡拿掉。');
  process.exit(1);
}
if (user.length > opts.maxChars) {
  console.error(`停止：內容 ${user.length.toLocaleString()} 字，超過上限 ${opts.maxChars.toLocaleString()}。把 diff 拆小（PR 拆窄），或用 --max-chars 調高。`);
  process.exit(1);
}

const price = PRICES[opts.model];
const inTok = estimateTokens(SYSTEM + user);
const cost = price ? (inTok * price.input + EXPECTED_OUTPUT_TOKENS * price.output) / 1e6 : null;
const body = {
  systemInstruction: { parts: [{ text: SYSTEM }] },
  contents: [{ role: 'user', parts: [{ text: user }] }],
};
const outDir = join(repo, '.fra-evidence');
mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const requestFile = join(outDir, `second-opinion-${stamp}.request.json`);
writeFileSync(requestFile, JSON.stringify({ model: opts.model, endpoint: opts.endpoint, body }, null, 2));

console.log(`模型：${opts.model}　端點：${opts.endpoint}`);
console.log(`內容：${user.length.toLocaleString()} 字，估計輸入約 ${inTok.toLocaleString()} tokens，輸出以 ${EXPECTED_OUTPUT_TOKENS} tokens 估`);
console.log(cost === null ? '費用：這個模型沒有價格表，不估' : `估計費用：約 US$${cost.toFixed(4)}（價格 2026-11-25 查，以官方頁為準）`);
console.log(`要送出的完整內容：${requestFile}`);

if (!opts.send) {
  console.log('這是 dry-run：沒有連網、沒有費用。確認內容與費用後，加 --send 才會送出。');
  process.exit(0);
}

const key = process.env.GEMINI_API_KEY;
if (!key) {
  console.error('沒有 GEMINI_API_KEY：在 https://aistudio.google.com/apikey 建立後 export GEMINI_API_KEY=…（不要寫進 repo）');
  process.exit(3);
}
const res = await fetch(`${opts.endpoint.replace(/\/$/, '')}/v1beta/models/${opts.model}:generateContent`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
  body: JSON.stringify(body),
});
const data = await res.json().catch(() => ({}));
writeFileSync(requestFile.replace('.request.json', '.response.json'), JSON.stringify(data, null, 2));
if (!res.ok) {
  console.error(`送出失敗（HTTP ${res.status}）：${data.error?.message || JSON.stringify(data).slice(0, 300)}`);
  process.exit(1);
}
const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
const u = data.usageMetadata || {};
const outTok = (u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0);
const real = price ? ((u.promptTokenCount || 0) * price.input + outTok * price.output) / 1e6 : null;
console.log(`\n${text.trim()}\n`);
console.log(`用量：輸入 ${u.promptTokenCount ?? '?'}、輸出 ${outTok} tokens${real === null ? '' : `，約 US$${real.toFixed(4)}`}`);
