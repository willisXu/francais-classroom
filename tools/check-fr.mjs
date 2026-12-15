#!/usr/bin/env node
// 內容檢查：content/ 的課文、單字卡、範例課。內容卡（工作 bot）交件前一定要過；審稿抓到的錯一律加進規則表。
// 語言中立的規則（格式、簡體字與大陸用語、選項重複、舊 id、新詞、排版）加上 F-02 的法文規則（tools/check-fr-rules.mjs 的
// FRENCH_RULES：省略、縮合、母音前的變形、冠詞與陰陽性、否定後的 de、重音與拼字、倒裝、數字、大小寫、標點、念法標記、縮寫要有 say、
// F-04 的聽寫題念法一樣的寫法要有 accept）。
// 用法：node tools/check-fr.mjs                       檢查全部內容
//       node tools/check-fr.mjs content/lessons/009.json …   只報這幾個檔的問題（其他內容照樣當作背景：單字卡、課次）
//       node tools/check-fr.mjs --files <檔> --as <路徑>      拿一個檔當成某個路徑檢查（prove-checks 用 fixture）
//       node tools/check-fr.mjs --lock                  把現在的單字卡 id 補登到 tools/content-ids.json（程式卡、F-R1 用）
//       加 --json 輸出 JSON
// 結束碼：0 沒有問題、1 有問題、2 用法錯誤
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FRENCH_RULES, FUNCTION_WORDS, MAINLAND_TERMS, SIMPLIFIED_ONLY, SPELLING_RULES, frenchProblems, hAspireWords, lemmaContext } from './check-fr-rules.mjs';
import { CARD_ID, validateLesson, validateVocab } from './content-schema.mjs';
import { joinTiles, normalizeText } from '../src/lib/text.mjs';
import { lemmaInSentence, lemmatize } from '../src/lib/verbs.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const LOCK_FILE = 'tools/content-ids.json';

/** 每條規則的名稱（報告與 prove-checks 用） */
export const RULES = {
  json: 'JSON 格式',
  nfc: '重音用組合好的字',
  schema: '欄位與格式',
  ...Object.fromEntries(SPELLING_RULES.map((r) => [r.id, r.title])),
  ...Object.fromEntries(FRENCH_RULES.map((r) => [r.id, r.title])),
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

/**
 * 讀進內容：路徑（相對 repo）→ 檔案文字。
 * only：只要檢查這幾個檔時給。單字檔照樣全部讀（課文的背景：單字卡、課次、舊 id），課文只讀 only 裡的，別課不讀
 * （課多的時候只檢查一課也要讀、查全部課文太慢）。
 */
export function loadContent(root = ROOT, { only = null } = {}) {
  const files = new Map();
  for (const dir of ['content/lessons', 'content/vocab', 'content/samples']) {
    const abs = join(root, dir);
    if (!existsSync(abs)) continue;
    for (const name of readdirSync(abs).sort()) {
      const path = `${dir}/${name}`;
      const k = kindOf(path);
      if (!k || (only && k.kind === 'lesson' && !only.has(path))) continue;
      files.set(path, readFileSync(join(abs, name), 'utf8'));
    }
  }
  return files;
}

export function readLock(root = ROOT) {
  const abs = join(root, LOCK_FILE);
  return existsSync(abs) ? JSON.parse(readFileSync(abs, 'utf8')).ids ?? {} : {};
}

/* ---------------- 課文裡的文字：哪些是法文 ---------------- */

/**
 * 中文欄位裡標起來的法文：[[Bonjour]]、[[顯示|念法]]。點了會念（念法有寫就念念法）：
 * [{ text, say? }]，顯示的字和念法都當法文檢查（念法當成 say）。
 */
const inlineFrench = (text) => [...String(text).matchAll(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g)].map((m) => ({ text: m[1], say: m[2] }));

/**
 * 一課裡的每一段文字：{ path, text, fr: 是不是法文, lemmas?: 這一句的原形, ... }
 * 法文另外帶著：spoken（網站會念出來）、say（這一句的 say）、saySlot（這裡能不能寫 say）、isSay（這段就是 say）、
 * marks（念法標記）、dictation 與 accept（會話與例句會出在聽寫：念法一樣的另一種寫法）。中文欄位裡 [[ ]] 標起來的部分也當法文檢查。
 */
function* lessonTexts(doc) {
  const zh = (path, text) => ({ path, text, fr: false });
  const fr = (path, text, lemmas, extra = {}) => ({ path, text, fr: true, lemmas, ...extra });
  /** 會念的一句（會話、例句、聽力、對話聽力）：自己的 say、marks；say 本身也檢查。會話與例句（lessonLine）另外會出在聽寫：accept 也檢查 */
  const sayable = (path, v, lemmas = v.lemmas, lessonLine = false) => [
    fr(`${path}.fr`, v.fr, lemmas, {
      spoken: true,
      saySlot: true,
      say: v.say,
      marks: lessonLine ? v.marks : undefined,
      // accept 沒寫是 undefined；寫了空的 [] 是「只收這一種」（dictation-accept 不報）
      ...(lessonLine ? { dictation: true, accept: Array.isArray(v.accept) ? v.accept : undefined } : {}),
    }),
    ...(v.say !== undefined ? [fr(`${path}.say`, v.say, undefined, { spoken: true, isSay: true })] : []),
    ...(lessonLine && Array.isArray(v.accept) ? v.accept.map((a, i) => fr(`${path}.accept[${i}]`, a)) : []),
  ];
  const m = doc.meta ?? {};
  yield fr('meta.title', m.title);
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
          yield* sayable(`${p}.lines[${i}]`, ln, ln.lemmas, true);
          yield zh(`${p}.lines[${i}].zh`, ln.zh);
        }
      if (b.type === 'examples')
        for (const [i, ex] of (b.items ?? []).entries()) {
          yield* sayable(`${p}.items[${i}]`, ex, ex.lemmas, true);
          yield zh(`${p}.items[${i}].zh`, ex.zh);
          if (ex.note) yield zh(`${p}.items[${i}].note`, ex.note);
        }
      if (b.type === 'vocab')
        for (const [i, w] of (b.items ?? []).entries()) {
          // 單字區塊的字可以點來念，沒有 say 可以寫
          yield fr(`${p}.items[${i}].fr`, w.fr, undefined, { spoken: true, saySlot: false });
          yield zh(`${p}.items[${i}].zh`, w.zh);
          if (w.note) yield zh(`${p}.items[${i}].note`, w.note);
        }
      if (b.type === 'drill')
        for (const [i, d] of (b.items ?? []).entries()) {
          const q = `${p}.items[${i}]`;
          for (const k of ['q', 'zh', 'why']) if (typeof d[k] === 'string') yield zh(`${q}.${k}`, d[k]);
          // 選擇題答完念整句（fr 填上答案；有 say 念 say）、聽力題念 fr（或 say）
          // whole：填上答案的整句（lemmas 寫變化形時，看它在句子裡是不是動詞）
          if (typeof d.fr === 'string') yield fr(`${q}.fr`, d.fr.replace(/_{3,}/g, '…'), d.lemmas, { spoken: true, saySlot: true, say: d.say, whole: d.fr.replace(/_{3,}/g, () => String(d.options?.[d.answer] ?? '…')) });
          if (typeof d.say === 'string') yield fr(`${q}.say`, d.say, undefined, { spoken: true, isSay: true });
          const optionsFr = d.kind === 'choice' ? !d.optionsZh : !!d.optionsFr;
          // 考拼寫的題目（spellingOptions）：選項裡故意有錯的寫法，選項不做拼寫檢查（簡體字照樣檢查）
          const spelling = d.kind === 'choice' && d.spellingOptions === true;
          for (const [oi, o] of (d.options ?? []).entries()) {
            const lem = oi === 0 && !d.fr ? d.lemmas : undefined;
            if (spelling) yield { path: `${q}.options[${oi}]`, text: o, fr: true, raw: true, lemmas: lem };
            else yield optionsFr ? fr(`${q}.options[${oi}]`, o, lem) : zh(`${q}.options[${oi}]`, o);
          }
          if (d.kind === 'order') {
            // 和畫面一樣接起來（l'、j' 直接接下一個字），檢查的是畫面上排出來的句子；排好以後會念，但沒有 say 可以寫
            yield fr(`${q}.tiles`, joinTiles(d.tiles ?? []), d.lemmas, { spoken: true, saySlot: false });
            // also 和 tiles 是同一組詞：用同一份 lemmas 檢查冠詞（新詞只在 tiles 報一次）
            for (const [ai, a] of (d.also ?? []).entries()) yield fr(`${q}.also[${ai}]`, joinTiles(a ?? []), d.lemmas, { spoken: true, saySlot: false, sharedLemmas: true });
          }
          for (const [li, ln] of (d.lines ?? []).entries()) {
            yield zh(`${q}.lines[${li}].who`, ln.who);
            yield* sayable(`${q}.lines[${li}]`, ln);
          }
        }
    }
  }
  for (const [i, h] of (doc.homework ?? []).entries()) {
    if (typeof h === 'string') yield zh(`homework[${i}]`, h);
    else if (h && typeof h === 'object') {
      yield zh(`homework[${i}].text`, h.text);
      for (const [ai, a] of (h.answers ?? []).entries()) yield fr(`homework[${i}].answers[${ai}]`, a);
      for (const [ci, x] of (h.check ?? []).entries()) yield zh(`homework[${i}].check[${ci}]`, x);
    }
  }
}

function* vocabTexts(doc) {
  for (const [i, v] of (doc.items ?? []).entries()) {
    if (!v || typeof v !== 'object') continue;
    const p = `items[${i}]`;
    // 卡片正面念原形（有 say 念 say）、背面的例句也可以點來念
    yield { path: `${p}.lemma`, text: v.lemma, fr: true, spoken: true, saySlot: true, say: v.say };
    if (v.plural) yield { path: `${p}.plural`, text: v.plural, fr: true };
    if (v.fem) yield { path: `${p}.fem`, text: v.fem, fr: true };
    if (v.say) yield { path: `${p}.say`, text: v.say, fr: true, spoken: true, isSay: true };
    yield { path: `${p}.zh`, text: v.zh, fr: false };
    if (v.note) yield { path: `${p}.note`, text: v.note, fr: false };
    if (v.ex) {
      yield { path: `${p}.ex.fr`, text: v.ex.fr, fr: true, spoken: true, saySlot: true, say: v.ex.say };
      if (v.ex.say) yield { path: `${p}.ex.say`, text: v.ex.say, fr: true, spoken: true, isSay: true };
      yield { path: `${p}.ex.zh`, text: v.ex.zh, fr: false };
    }
  }
}

/* ---------------- 檢查 ---------------- */

/** 比對用的寫法（選項重複、原形）：和網站共用 src/lib/text.mjs 的 normalizeText */
const fold = (s) => normalizeText(s);

/**
 * 一段文字的排版、簡體字、大陸用語、法文規則問題。
 * cards：這段文字看得到的單字卡（課文：到這一課為止；單字檔：全部），用來做這一句的字典與 h aspiré 的字。
 */
function textProblems(t, cards, hAspire) {
  const out = [];
  if (typeof t.text !== 'string') return out;
  for (const ch of t.text) if (SIMPLIFIED_ONLY.includes(ch)) out.push({ rule: 'simplified', found: ch, message: `「${ch}」是簡體字，要用繁體（台灣用字）` });
  if (t.raw) return out;
  if (!t.fr)
    for (const [cn, tw] of Object.entries(MAINLAND_TERMS))
      if (t.text.replace(/\{\{[^}]*\}\}|\[\[[^\]]*\]\]/g, '').includes(cn)) out.push({ rule: 'mainland-term', found: cn, fix: tw, message: `台灣說「${tw}」` });
  // 法文：整段（fr 欄位），或中文欄位裡的 [[顯示|念法]]（點了會念：念法當 say）
  const french = t.fr
    ? [{ text: t.text, ctx: { spoken: t.spoken, say: t.say, saySlot: t.saySlot, isSay: t.isSay, marks: t.marks, dictation: t.dictation, accept: t.accept }, lemmas: t.lemmas }]
    : inlineFrench(t.text).flatMap((x) => [
        { text: x.text, ctx: { spoken: true, say: x.say, saySlot: true } },
        ...(x.say ? [{ text: x.say, ctx: { spoken: true, isSay: true } }] : []),
      ]);
  for (const { text, ctx, lemmas } of french) {
    for (const r of SPELLING_RULES)
      for (const m of text.matchAll(r.pattern)) out.push({ rule: r.id, found: m[0], fix: r.fix(...m, m.index, text), message: r.message });
    const lc = lemmaContext(Array.isArray(lemmas) ? lemmas : undefined, cards);
    for (const f of frenchProblems(text, { ...ctx, ...lc, hAspire })) {
      const { index, ...rest } = f;
      out.push(index < 0 ? { ...rest, atLemmas: true } : rest);
    }
  }
  return out;
}

/**
 * 檢查內容：files 是「路徑 → 檔案文字」（loadContent 讀進來的，可以換掉其中幾個檔）。
 * only：只檢查、只回報這些檔（單字檔照樣讀進來當背景：單字卡、課次、舊 id；別課的內容不讀也不檢查）。
 * lock：舊 id 登記表（id → { lemma, file }）。回傳 [{ file, path, rule, found?, fix?, message }]
 */
export function checkContent(files, { only = null, lock = {} } = {}) {
  const findings = [];
  const add = (file, path, f) => findings.push({ file, path, ...f });
  const checked = (file) => !only || only.has(file);
  const docs = new Map();
  // 只列檔名（keys），要用到的檔才取內容：課文不在 only 裡就不讀
  for (const file of files.keys()) {
    const k = kindOf(file);
    if (!k || (k.kind === 'lesson' && !checked(file))) continue;
    const text = files.get(file);
    if (checked(file) && text !== text.normalize('NFC')) add(file, '', { rule: 'nfc', message: '有分開的重音符號：存檔時用組合好的字（NFC）' });
    let doc;
    try {
      doc = JSON.parse(text);
    } catch (e) {
      add(file, '', { rule: 'json', message: `不是正確的 JSON：${e.message}` });
      continue;
    }
    if (checked(file)) for (const p of k.kind === 'lesson' ? validateLesson(doc) : validateVocab(doc)) add(file, p.path, { rule: 'schema', message: p.message });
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
  // 舊 id 不能改：登記過的 id 要還在、原形一樣
  for (const [id, entry] of Object.entries(lock)) {
    const c = byId.get(id);
    if (!c) add(entry.file, '', { rule: 'locked-id', found: id, message: `舊的單字卡 ${id}（${entry.lemma}）不見了：id 只增不改（學習紀錄用 id 記）` });
    else if (fold(c.lemma) !== fold(entry.lemma))
      add(c.file, `items[${c.index}].lemma`, { rule: 'locked-id', found: `${id}：${c.lemma}`, fix: entry.lemma, message: `舊的單字卡 ${id} 原本是「${entry.lemma}」：要換字請加一張新卡，不要改舊卡` });
  }
  // h aspiré：資料檔（src/data/french-elision.json）以外，單字卡標了 h_aspire 的字也算
  const hAspire = hAspireWords(cards);
  for (const [file, d] of docs) {
    // 背景的單字檔（only 以外）只提供單字卡，不檢查文字
    if (!checked(file)) continue;
    const n = d.doc.meta?.id;
    const visible = (c) => (d.sample ? true : !c.sample);
    // 這個檔看得到的單字卡：課文是到這一課為止（範例課看得到範例的卡）；單字檔是全部
    const visibleCards = cards.filter((c) => visible(c) && (d.kind !== 'lesson' || d.sample || typeof n !== 'number' || (c.lesson ?? Infinity) <= n));
    const texts = d.kind === 'lesson' ? lessonTexts(d.doc) : vocabTexts(d.doc);
    const lemmaFindings = new Set();
    for (const t of texts)
      for (const f of textProblems(t, visibleCards, hAspire)) {
        // 同形不同性的原形是 lemmas 的問題：報在 lemmas，同一份 lemmas（排列題的 tiles 與 also）只報一次
        if (f.atLemmas) {
          const path = `${t.path.replace(/\.(fr|tiles|also\[\d+\]|options\[\d+\])$/, '')}.lemmas`;
          const key = `${path}\u0000${f.found}`;
          if (lemmaFindings.has(key)) continue;
          lemmaFindings.add(key);
          const { atLemmas: _a, ...rest } = f;
          void _a;
          add(file, path, rest);
        } else add(file, t.path, f);
      }
    if (d.kind !== 'lesson') continue;
    if (typeof n === 'number' && n !== d.n) add(file, 'meta.id', { rule: 'schema', found: String(n), message: `meta.id 要和檔名一樣：${file} 是第 ${d.n} 課` });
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
              const key = fold(o).replace(/\s*[.!?。！？]+$/, ''); // 法文的 ? ! 前面有空格：連空格一起拿掉
              if (seen.has(key)) add(file, `${p}.items[${i}].options[${oi}]`, { rule: 'duplicate-options', found: o, message: `和第 ${seen.get(key) + 1} 個選項一樣` });
              else seen.set(key, oi);
            }
          }
      }
    // 新詞：每一句的原形（或卡片 id）要在「到這一課為止的單字卡」或功能詞清單裡
    if (typeof n === 'number') {
      const known = new Set(FUNCTION_WORDS);
      for (const c of visibleCards) {
        if (typeof c.lemma === 'string') known.add(fold(c.lemma));
        if (typeof c.id === 'string') known.add(c.id);
      }
      // lemmas 寫變化形也可以（F-03）：suis → être、ai mangé → avoir＋manger；還原的原形要有卡，而且在這一句裡真的是動詞
      const verbs = visibleCards.filter((c) => c.pos === 'verb' && typeof c.lemma === 'string').map((c) => fold(c.lemma));
      const nouns = new Set(visibleCards.filter((c) => c.pos === 'noun' && typeof c.lemma === 'string').map((c) => fold(c.lemma)));
      const cardOf = d.sample ? '加進範例課的單字檔' : `在 content/vocab/${String(n).padStart(3, '0')}.json 加卡片並列進 meta.words，或改用學過的字`;
      const upTo = d.sample ? '' : `（到第 ${n} 課為止）`;
      for (const t of lessonTexts(d.doc))
        for (const lemma of t.sharedLemmas ? [] : t.lemmas ?? []) {
          if (typeof lemma !== 'string' || known.has(CARD_ID.test(lemma) ? lemma : fold(lemma))) continue;
          if (!CARD_ID.test(lemma) && lemmaInSentence(lemma, t.whole ?? t.text, known, { verbs, nouns })) continue;
          const forms = CARD_ID.test(lemma) ? [] : lemmatize(lemma, verbs);
          const carded = forms.find((f) => f.lemmas.every((l) => known.has(l)));
          const missing = forms[0]?.lemmas.filter((l) => !known.has(l)) ?? [];
          add(file, `${t.path.replace(/\.(fr|tiles|options\[\d+\])$/, '')}.lemmas`, {
            rule: 'new-word',
            found: lemma,
            message: carded
              ? `「${lemma}」沒有單字卡${upTo}，在這一句裡也看不出是動詞 ${carded.lemmas.join('＋')}：是動詞就寫原形，是別的字就${cardOf}`
              : missing.length
                ? `「${lemma}」還原成 ${forms[0].lemmas.join('＋')}，「${missing.join('」「')}」沒有單字卡${upTo}：${cardOf}`
                : `「${lemma}」沒有單字卡${upTo}：${cardOf}`,
          });
        }
    }
  }
  return only ? findings.filter((f) => only.has(f.file)) : findings;
}

/* ---------------- 一行一句的 fixture（tools/prove-checks.mjs、tests/check-fr-corpus.test.ts） ---------------- */

const SAMPLE_LESSON = 'content/samples/000-sample.json';
const SAMPLE_VOCAB = 'content/samples/000-vocab.json';
/** 行尾的標記：這一行要報錯 */
export const MARK = '// ← 要報錯';

/**
 * 一行一句的文字（法文規則的 fixture 與正確句語料）做成範例課，拿 checkContent 檢查：
 *   # 開頭、空行          略過
 *   { "fr": …, … }        一句例句（examples；zh 沒寫就補上，lemmas、say、marks 照寫）
 *   { "id": …, "lemma": … } 一張單字卡（加進範例課的單字；zh、level、lesson 沒寫就補上）
 *   其他                   一句作業的參考答案（不會念、沒有 lemmas：只看拼寫與排版）
 * 行尾寫「// ← 要報錯」的是 marked（第幾行）。回傳 { findings, marked, lineOf(finding) → 第幾行（對不到是 0） }。
 */
export function checkLines(text, { files = loadContent(ROOT, { only: new Set([SAMPLE_LESSON, SAMPLE_VOCAB]) }), lock = readLock() } = {}) {
  const items = [];
  const homework = [];
  const cards = [];
  const where = new Map();
  const marked = [];
  String(text)
    .split('\n')
    .forEach((raw, i) => {
      const n = i + 1;
      const isMarked = raw.trimEnd().endsWith(MARK);
      const line = (isMarked ? raw.trimEnd().slice(0, -MARK.length) : raw).trim();
      if (!line || line.startsWith('#')) return;
      if (isMarked) marked.push(n);
      if (line.startsWith('{')) {
        const obj = JSON.parse(line);
        if ('lemma' in obj) {
          cards.push({ zh: '（測試）', level: 'A1', lesson: 0, ...obj });
          where.set(`v${cards.length - 1}`, n);
        } else {
          items.push({ zh: '（測試）', ...obj });
          where.set(`e${items.length - 1}`, n);
        }
      } else {
        homework.push({ text: '用法文寫寫看。', answers: [line] });
        where.set(`h${homework.length - 1}`, n);
      }
    });
  const lesson = {
    meta: { id: 0, unit: '範例', title: 'Essai', headline: '檢查用的句子', summary: '一行一句。', minutes: 10, goals: ['測試'], grammar: [], words: [], sample: true },
    sections: [{ id: 's', title: '例句', blocks: items.length ? [{ type: 'examples', items }] : [{ type: 'p', text: '只有作業。' }] }],
    homework,
  };
  const base = JSON.parse(files.get(SAMPLE_VOCAB) ?? '{"items":[]}').items ?? [];
  const next = new Map(files);
  next.set(SAMPLE_LESSON, JSON.stringify(lesson));
  next.set(SAMPLE_VOCAB, JSON.stringify({ items: [...base, ...cards] }));
  const findings = checkContent(next, { only: new Set([SAMPLE_LESSON, SAMPLE_VOCAB]), lock });
  const lineOf = (f) => {
    let m;
    if (f.file === SAMPLE_LESSON && (m = /^sections\[0\]\.blocks\[0\]\.items\[(\d+)\]/.exec(f.path)) && items.length) return where.get(`e${m[1]}`) ?? 0;
    if (f.file === SAMPLE_LESSON && (m = /^homework\[(\d+)\]/.exec(f.path))) return where.get(`h${m[1]}`) ?? 0;
    if (f.file === SAMPLE_VOCAB && (m = /^items\[(\d+)\]/.exec(f.path))) return where.get(`v${Number(m[1]) - base.length}`) ?? 0;
    return 0;
  };
  return { findings, marked, lineOf };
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
  let only = null;
  let content;
  if (as) {
    if (files.length !== 1 || !kindOf(as)) {
      console.error('--as 要接一個 content/ 底下的路徑（例如 content/lessons/001.json），而且只能配一個檔');
      return 2;
    }
    only = new Set([as]);
    content = loadContent(ROOT, { only });
    content.set(as, readFileSync(resolve(files[0]), 'utf8'));
  } else if (files.length) {
    only = new Set(files.map((f) => relative(ROOT, resolve(f)).split('\\').join('/')));
    const bad = [...only].filter((f) => !kindOf(f) || !existsSync(join(ROOT, f)));
    if (bad.length) {
      console.error(`不是 content/ 裡的課文、單字或範例檔：${bad.join('、')}`);
      return 2;
    }
    // 只讀要檢查的檔與全部單字檔（背景），別課不讀
    content = loadContent(ROOT, { only });
  } else content = loadContent();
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
