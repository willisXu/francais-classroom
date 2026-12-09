#!/usr/bin/env node
// 內容檢查：content/ 的課文、單字卡、範例課。內容卡（工作 bot）交件前一定要過；審稿抓到的錯一律加進規則表。
// 用法：node tools/check-fr.mjs                       檢查全部內容
//       node tools/check-fr.mjs content/lessons/009.json …   只報這幾個檔的問題（其他內容照樣當作背景：單字卡、課次）
//       node tools/check-fr.mjs --files <檔> --as <路徑>      拿一個檔當成某個路徑檢查（prove-checks 用 fixture）
//       node tools/check-fr.mjs --lock                  把現在的單字卡 id 補登到 tools/content-ids.json（程式卡、R-01 用）
//       加 --json 輸出 JSON
// 結束碼：0 沒有問題、1 有問題、2 用法錯誤
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FUNCTION_WORDS, MAINLAND_TERMS, SIMPLIFIED_ONLY, SPELLING_RULES } from './check-fr-rules.mjs';
import { validateLesson, validateVocab } from './content-schema.mjs';
import { buildLexicon, checkArticles, joinTiles } from '../src/lib/french.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const LOCK_FILE = 'tools/content-ids.json';

/** 每條規則的名稱（報告與 prove-checks 用） */
export const RULES = {
  json: 'JSON 格式',
  nfc: '重音用組合好的字',
  schema: '欄位與格式',
  ...Object.fromEntries(SPELLING_RULES.map((r) => [r.id, r.title])),
  article: '冠詞推導',
  elision: "省略（l'、d'、j'、qu'）",
  contraction: '縮合（au、aux、du、des）',
  possessive: '所有格與冠詞',
  simplified: '簡體字',
  'mainland-term': '台灣用語',
  'duplicate-options': '選項重複',
  'unknown-id': '對不到單字卡',
  'duplicate-id': '單字卡 id 重複',
  'locked-id': '舊 id 不能改',
  'lesson-mismatch': '單字卡的課次',
  'new-word': '新詞沒有單字卡',
};

/** 路徑是哪一種內容：課文、單字；範例課（content/samples/）另外標 sample */
export function kindOf(path) {
  if (/^content\/lessons\/\d{3}\.json$/.test(path)) return { kind: 'lesson', sample: false };
  if (/^content\/vocab\/\d{3}\.json$/.test(path)) return { kind: 'vocab', sample: false };
  if (/^content\/samples\/\d{3}-sample\.json$/.test(path)) return { kind: 'lesson', sample: true };
  if (/^content\/samples\/\d{3}-vocab\.json$/.test(path)) return { kind: 'vocab', sample: true };
  return null;
}
const fileNo = (path) => Number(/(\d{3})[^/]*\.json$/.exec(path)?.[1] ?? NaN);

/** 讀進全部內容：路徑（相對 repo）→ 檔案文字 */
export function loadContent(root = ROOT) {
  const files = new Map();
  for (const dir of ['content/lessons', 'content/vocab', 'content/samples']) {
    const abs = join(root, dir);
    if (!existsSync(abs)) continue;
    for (const name of readdirSync(abs).sort()) {
      const path = `${dir}/${name}`;
      if (kindOf(path)) files.set(path, readFileSync(join(abs, name), 'utf8'));
    }
  }
  return files;
}

export function readLock(root = ROOT) {
  const abs = join(root, LOCK_FILE);
  return existsSync(abs) ? JSON.parse(readFileSync(abs, 'utf8')).ids ?? {} : {};
}

/* ---------------- 課文裡的文字：哪些是法文 ---------------- */

/** 中文欄位裡標起來的法文：[[Ciao]]、[[顯示|念法]] */
const inlineFrench = (text) => [...String(text).matchAll(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g)].flatMap((m) => [m[1], m[2]].filter(Boolean));

/**
 * 一課裡的每一段文字：{ path, text, fr: 是不是法文, sentence: 要不要檢查冠詞, lemmas?: 這一句的原形 }
 * 中文欄位裡 [[ ]] 標起來的部分也當法文檢查。
 */
function* lessonTexts(doc) {
  const zh = (path, text) => ({ path, text, fr: false });
  const it = (path, text, sentence = true, lemmas) => ({ path, text, fr: true, sentence, lemmas });
  const m = doc.meta ?? {};
  yield it('meta.title', m.title, false);
  for (const k of ['unit', 'headline', 'summary']) yield zh(`meta.${k}`, m[k]);
  for (const [k, list] of [['goals', m.goals], ['grammar', m.grammar]]) for (const [i, g] of (list ?? []).entries()) yield zh(`meta.${k}[${i}]`, g);
  for (const [si, sec] of (doc.sections ?? []).entries()) {
    const sp = `sections[${si}]`;
    yield zh(`${sp}.title`, sec.title);
    for (const [bi, b] of (sec.blocks ?? []).entries()) {
      const p = `${sp}.blocks[${bi}]`;
      for (const k of ['title', 'scene', 'note', 'text', 'label', 'intro']) if (typeof b[k] === 'string') yield zh(`${p}.${k}`, b[k]);
      if (b.type === 'callout') for (const [i, x] of (b.items ?? []).entries()) yield zh(`${p}.items[${i}]`, x);
      if (b.type === 'table') {
        for (const [i, h] of (b.head ?? []).entries()) yield zh(`${p}.head[${i}]`, h);
        for (const [ri, r] of (b.rows ?? []).entries()) for (const [ci, cell] of (r ?? []).entries()) yield zh(`${p}.rows[${ri}][${ci}]`, cell);
      }
      if (b.type === 'dialog')
        for (const [i, ln] of (b.lines ?? []).entries()) {
          yield zh(`${p}.lines[${i}].who`, ln.who);
          yield it(`${p}.lines[${i}].fr`, ln.fr, true, ln.lemmas);
          if (ln.say) yield it(`${p}.lines[${i}].say`, ln.say);
          yield zh(`${p}.lines[${i}].zh`, ln.zh);
        }
      if (b.type === 'examples')
        for (const [i, ex] of (b.items ?? []).entries()) {
          yield it(`${p}.items[${i}].fr`, ex.fr, true, ex.lemmas);
          if (ex.say) yield it(`${p}.items[${i}].say`, ex.say);
          yield zh(`${p}.items[${i}].zh`, ex.zh);
          if (ex.note) yield zh(`${p}.items[${i}].note`, ex.note);
        }
      if (b.type === 'vocab')
        for (const [i, w] of (b.items ?? []).entries()) {
          // 單字區塊常寫成「冠詞＋名詞」（lo zucchero）：冠詞也檢查
          yield it(`${p}.items[${i}].fr`, w.fr, true);
          yield zh(`${p}.items[${i}].zh`, w.zh);
          if (w.note) yield zh(`${p}.items[${i}].note`, w.note);
        }
      if (b.type === 'drill')
        for (const [i, d] of (b.items ?? []).entries()) {
          const q = `${p}.items[${i}]`;
          for (const k of ['q', 'zh', 'why']) if (typeof d[k] === 'string') yield zh(`${q}.${k}`, d[k]);
          if (typeof d.fr === 'string') yield it(`${q}.fr`, d.fr.replace(/_{3,}/g, '…'), true, d.lemmas);
          if (typeof d.say === 'string') yield it(`${q}.say`, d.say);
          const optionsFr = d.kind === 'choice' ? !d.optionsZh : !!d.optionsFr;
          // 考拼寫的題目（spellingOptions）：選項裡故意有錯的寫法，選項不做拼寫與冠詞檢查（簡體字照樣檢查）
          const spelling = d.kind === 'choice' && d.spellingOptions === true;
          for (const [oi, o] of (d.options ?? []).entries()) {
            const lem = oi === 0 && !d.fr ? d.lemmas : undefined;
            if (spelling) yield { path: `${q}.options[${oi}]`, text: o, fr: true, raw: true, lemmas: lem };
            else yield optionsFr ? it(`${q}.options[${oi}]`, o, false, lem) : zh(`${q}.options[${oi}]`, o);
          }
          if (d.kind === 'order') {
            // 和畫面一樣接起來（l'、un' 直接接下一個字），冠詞才檢查得到
            yield it(`${q}.tiles`, joinTiles(d.tiles ?? []), true, d.lemmas);
            for (const [ai, a] of (d.also ?? []).entries()) yield it(`${q}.also[${ai}]`, joinTiles(a ?? []));
          }
          for (const [li, ln] of (d.lines ?? []).entries()) {
            yield zh(`${q}.lines[${li}].who`, ln.who);
            yield it(`${q}.lines[${li}].fr`, ln.fr, true, ln.lemmas);
            if (ln.say) yield it(`${q}.lines[${li}].say`, ln.say);
          }
        }
    }
  }
  for (const [i, h] of (doc.homework ?? []).entries()) {
    if (typeof h === 'string') yield zh(`homework[${i}]`, h);
    else if (h && typeof h === 'object') {
      yield zh(`homework[${i}].text`, h.text);
      for (const [ai, a] of (h.answers ?? []).entries()) yield it(`homework[${i}].answers[${ai}]`, a);
      for (const [ci, x] of (h.check ?? []).entries()) yield zh(`homework[${i}].check[${ci}]`, x);
    }
  }
}

function* vocabTexts(doc) {
  for (const [i, v] of (doc.items ?? []).entries()) {
    const p = `items[${i}]`;
    yield { path: `${p}.lemma`, text: v.lemma, fr: true, sentence: false };
    if (v.plural) yield { path: `${p}.plural`, text: v.plural, fr: true, sentence: false };
    if (v.say) yield { path: `${p}.say`, text: v.say, fr: true, sentence: false };
    yield { path: `${p}.zh`, text: v.zh, fr: false };
    if (v.note) yield { path: `${p}.note`, text: v.note, fr: false };
    if (v.ex) {
      yield { path: `${p}.ex.fr`, text: v.ex.fr, fr: true, sentence: true };
      if (v.ex.say) yield { path: `${p}.ex.say`, text: v.ex.say, fr: true, sentence: false };
      yield { path: `${p}.ex.zh`, text: v.ex.zh, fr: false };
    }
  }
}

/* ---------------- 檢查 ---------------- */

const fold = (s) => String(s).normalize('NFC').trim().toLowerCase();

/** 一段文字的拼寫、冠詞、簡體字問題 */
function textProblems(t, lexicon) {
  const out = [];
  if (typeof t.text !== 'string') return out;
  for (const ch of t.text) if (SIMPLIFIED_ONLY.includes(ch)) out.push({ rule: 'simplified', found: ch, message: `「${ch}」是簡體字，要用繁體（台灣用字）` });
  if (t.raw) return out;
  if (!t.fr)
    for (const [cn, tw] of Object.entries(MAINLAND_TERMS))
      if (t.text.replace(/\{\{[^}]*\}\}|\[\[[^\]]*\]\]/g, '').includes(cn)) out.push({ rule: 'mainland-term', found: cn, fix: tw, message: `台灣說「${tw}」` });
  const french = t.fr ? [t.text] : inlineFrench(t.text);
  for (const s of french) {
    for (const r of SPELLING_RULES)
      for (const m of s.matchAll(r.pattern)) out.push({ rule: r.id, found: m[0], fix: r.fix(...m, m.index, s), message: r.message });
    if (t.sentence !== false || !t.fr) for (const p of checkArticles(s, lexicon)) out.push({ rule: p.rule, found: p.found, fix: p.fix, message: p.message });
  }
  return out;
}

/**
 * 檢查內容：files 是「路徑 → 檔案文字」（loadContent 讀進來的，可以換掉其中幾個檔）。
 * only：只回報這些檔的問題（其他檔照樣當背景）。lock：舊 id 登記表（id → { lemma, file }）。
 * 回傳 [{ file, path, rule, found?, fix?, message }]
 */
export function checkContent(files, { only = null, lock = {} } = {}) {
  const findings = [];
  const add = (file, path, f) => findings.push({ file, path, ...f });
  const docs = new Map();
  for (const [file, text] of files) {
    const k = kindOf(file);
    if (!k) continue;
    if (text !== text.normalize('NFC')) add(file, '', { rule: 'nfc', message: '有分開的重音符號：存檔時用組合好的字（NFC）' });
    let doc;
    try {
      doc = JSON.parse(text);
    } catch (e) {
      add(file, '', { rule: 'json', message: `不是正確的 JSON：${e.message}` });
      continue;
    }
    const schema = k.kind === 'lesson' ? validateLesson(doc) : validateVocab(doc);
    for (const p of schema) add(file, p.path, { rule: 'schema', message: p.message });
    docs.set(file, { ...k, doc, n: fileNo(file) });
  }
  // 全部單字卡（範例課的另外標 sample）
  const cards = [];
  for (const [file, d] of docs) if (d.kind === 'vocab') for (const [i, it] of (d.doc.items ?? []).entries()) if (it && typeof it === 'object') cards.push({ ...it, file, sample: d.sample, index: i });
  const byId = new Map();
  for (const c of cards) {
    if (byId.has(c.id)) add(c.file, `items[${c.index}].id`, { rule: 'duplicate-id', found: c.id, message: `和 ${byId.get(c.id).file} 的卡片 id 重複` });
    else byId.set(c.id, c);
    const want = c.sample ? 0 : fileNo(c.file);
    if (c.lesson === undefined) add(c.file, `items[${c.index}].lesson`, { rule: 'lesson-mismatch', message: `要寫課次 lesson：${want}（沒寫的話，課文用到這個字會被當成沒有單字卡）` });
    else if (c.lesson !== want) add(c.file, `items[${c.index}].lesson`, { rule: 'lesson-mismatch', found: String(c.lesson), message: `這張卡在 ${c.file}，課次要寫 ${want}` });
  }
  const lexicon = buildLexicon(cards.filter((c) => typeof c.lemma === 'string'));
  // 舊 id 不能改：登記過的 id 要還在、原形一樣
  for (const [id, entry] of Object.entries(lock)) {
    const c = byId.get(id);
    if (!c) add(entry.file, '', { rule: 'locked-id', found: id, message: `舊的單字卡 ${id}（${entry.lemma}）不見了：id 只增不改（學習紀錄用 id 記）` });
    else if (fold(c.lemma) !== fold(entry.lemma))
      add(c.file, `items[${c.index}].lemma`, { rule: 'locked-id', found: `${id}：${c.lemma}`, fix: entry.lemma, message: `舊的單字卡 ${id} 原本是「${entry.lemma}」：要換字請加一張新卡，不要改舊卡` });
  }
  for (const [file, d] of docs) {
    const texts = d.kind === 'lesson' ? lessonTexts(d.doc) : vocabTexts(d.doc);
    for (const t of texts) for (const f of textProblems(t, lexicon)) add(file, t.path, f);
    if (d.kind !== 'lesson') continue;
    const n = d.doc.meta?.id;
    if (typeof n === 'number' && n !== d.n) add(file, 'meta.id', { rule: 'schema', found: String(n), message: `meta.id 要和檔名一樣：${file} 是第 ${d.n} 課` });
    const visible = (c) => (d.sample ? true : !c.sample);
    // 對得到單字卡：meta.words 是這一課教的卡，單字區塊的 id 要有卡
    for (const [i, id] of (d.doc.meta?.words ?? []).entries()) {
      const c = byId.get(id);
      if (!c || !visible(c)) add(file, `meta.words[${i}]`, { rule: 'unknown-id', found: id, message: `沒有這張單字卡：${id}` });
      else if (!d.sample && c.lesson !== undefined && c.lesson !== n) add(file, `meta.words[${i}]`, { rule: 'unknown-id', found: id, message: `${id} 是第 ${c.lesson} 課的卡：meta.words 只列這一課新教的卡` });
    }
    for (const [si, sec] of (d.doc.sections ?? []).entries())
      for (const [bi, b] of (sec.blocks ?? []).entries()) {
        const p = `sections[${si}].blocks[${bi}]`;
        if (b.type === 'vocab') for (const [i, w] of (b.items ?? []).entries()) if (w.id && !(byId.has(w.id) && visible(byId.get(w.id)))) add(file, `${p}.items[${i}].id`, { rule: 'unknown-id', found: w.id, message: `沒有這張單字卡：${w.id}` });
        if (b.type === 'drill')
          for (const [i, it] of (b.items ?? []).entries()) {
            const seen = new Map();
            for (const [oi, o] of (it.options ?? []).entries()) {
              const key = fold(o).replace(/[.!?。！？]+$/, '');
              if (seen.has(key)) add(file, `${p}.items[${i}].options[${oi}]`, { rule: 'duplicate-options', found: o, message: `和第 ${seen.get(key) + 1} 個選項一樣` });
              else seen.set(key, oi);
            }
          }
      }
    // 新詞：每一句的原形要在「到這一課為止的單字卡」或功能詞清單裡
    if (typeof n === 'number') {
      const known = new Set(FUNCTION_WORDS);
      for (const c of cards) if (visible(c) && typeof c.lemma === 'string' && (d.sample || (c.lesson ?? Infinity) <= n)) known.add(fold(c.lemma));
      for (const t of lessonTexts(d.doc))
        for (const lemma of t.lemmas ?? [])
          if (typeof lemma === 'string' && !known.has(fold(lemma)))
            add(file, `${t.path.replace(/\.(fr|tiles|options\[\d+\])$/, '')}.lemmas`, {
              rule: 'new-word',
              found: lemma,
              message: d.sample ? `「${lemma}」沒有單字卡：加進範例課的單字檔` : `「${lemma}」沒有單字卡（到第 ${n} 課為止）：在 content/vocab/${String(n).padStart(3, '0')}.json 加卡片並列進 meta.words，或改用學過的字`,
            });
    }
  }
  return only ? findings.filter((f) => only.has(f.file)) : findings;
}

function summary(files) {
  const n = { lesson: 0, vocab: 0, sample: 0 };
  for (const f of files) {
    const k = kindOf(f);
    if (!k) continue;
    if (k.sample) n.sample++;
    else n[k.kind]++;
  }
  return `${files.length} 個檔：課文 ${n.lesson}、單字 ${n.vocab}、範例 ${n.sample}`;
}

function main(argv) {
  const files = [];
  let as = null;
  let json = false;
  let lock = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--as') as = argv[++i];
    else if (a === '--json') json = true;
    else if (a === '--lock') lock = true;
    else if (a === '--files') while (argv[i + 1] && !argv[i + 1].startsWith('--')) files.push(argv[++i]);
    else if (a.startsWith('--')) {
      console.error(`不認得的參數 ${a}；用法見檔案開頭`);
      return 2;
    } else files.push(a);
  }
  const content = loadContent();
  let only = null;
  if (as) {
    if (files.length !== 1 || !kindOf(as)) {
      console.error('--as 要接一個 content/ 底下的路徑（例如 content/lessons/001.json），而且只能配一個檔');
      return 2;
    }
    content.set(as, readFileSync(resolve(files[0]), 'utf8'));
    only = new Set([as]);
  } else if (files.length) {
    only = new Set(files.map((f) => relative(ROOT, resolve(f)).split('\\').join('/')));
    const bad = [...only].filter((f) => !content.has(f));
    if (bad.length) {
      console.error(`不是 content/ 裡的課文、單字或範例檔：${bad.join('、')}`);
      return 2;
    }
  }
  const lockData = readLock();
  const findings = checkContent(content, { only, lock: lockData });
  const checked = only ? [...only] : [...content.keys()];
  if (lock) {
    const broken = findings.filter((f) => f.rule === 'locked-id');
    if (broken.length) {
      console.error('舊 id 被改了，先修好再登記：\n' + broken.map((f) => `  ${f.file} ${f.found}`).join('\n'));
      return 1;
    }
    const next = { ...lockData };
    let added = 0;
    for (const [file, text] of content) {
      const k = kindOf(file);
      if (k?.kind !== 'vocab' || k.sample) continue;
      for (const it of JSON.parse(text).items ?? []) if (!next[it.id]) (next[it.id] = { lemma: it.lemma, file }), added++;
    }
    const ids = Object.keys(next).sort();
    // 一個 id 一行：diff 看得清楚是哪幾張卡補登
    const body = ids.map((id) => `    ${JSON.stringify(id)}: ${JSON.stringify(next[id])}`).join(',\n');
    const note = '登記過的單字卡 id 與原形：只增不改（學習紀錄用 id 記）。node tools/check-fr.mjs --lock 補登新的 id。';
    writeFileSync(join(ROOT, LOCK_FILE), `{\n  "note": ${JSON.stringify(note)},\n  "ids": {\n${body}\n  }\n}\n`);
    console.log(`登記了 ${added} 個新 id（共 ${ids.length} 個）：${LOCK_FILE}`);
    return 0;
  }
  if (json) {
    console.log(JSON.stringify(findings));
    return findings.length ? 1 : 0;
  }
  for (const f of findings) {
    const where = f.path ? `${f.file}  ${f.path}` : f.file;
    const change = f.fix !== undefined ? `「${f.found}」→「${f.fix}」` : f.found ? `「${f.found}」` : '';
    console.log(`${where}\n  [${f.rule}] ${RULES[f.rule] ?? f.rule}：${change}${change ? '　' : ''}${f.message}`);
  }
  console.log(findings.length ? `\n${findings.length} 個問題（${summary(checked)}）` : `沒有問題（${summary(checked)}）`);
  return findings.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
