/**
 * content/ 的 JSON 格式（課文、單字卡）。tools/check-fr.mjs 和 tests/content.test.ts 共用。
 * 欄位寫錯（拼錯名字、多了沒用的欄位、型別不對）都算錯：內容卡寫的是這個版本的網站要讀的資料。
 * 格式說明給人看的版本在 docs/content-format.md；兩邊一起改。
 * 念法標記（marks）拿掉標記後和 fr 一不一樣、連音的位置對不對，由 tools/check-fr.mjs 的 marks 規則檢查（這裡只管型別）。
 */
import { LANGUAGE_NAMES, irregularPlurals, isCapitalized, isHAspire, pluralDerivable, regularPlural, wordKey } from '../src/lib/french.mjs';
import { sameSentence } from '../src/lib/dictation-source.mjs';

export const POS = ['noun', 'verb', 'adjective', 'adverb', 'pronoun', 'preposition', 'conjunction', 'interjection', 'expression', 'number'];
export const BLOCK_TYPES = ['p', 'callout', 'dialog', 'examples', 'vocab', 'table', 'drill'];
export const DRILL_KINDS = ['choice', 'order', 'listen', 'talk'];
/** 單字卡 id：a1-0001（課程）、sample-0001（範例課，不進單字卡） */
export const CARD_ID = /^(a1|a2|b1|sample)-\d{4}$/;

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.trim() !== '';
const isInt = (v) => Number.isInteger(v);

/** 一個小小的檢查器：problems 收集 { path, message } */
function checker() {
  const problems = [];
  const bad = (path, message) => problems.push({ path, message });
  /** 物件的欄位：required 必填、optional 可省略；其他欄位一律算錯 */
  const fields = (v, path, required, optional = []) => {
    if (!isObj(v)) return bad(path, '要是物件'), false;
    for (const k of required) if (!(k in v)) bad(`${path}.${k}`, '必填');
    for (const k of Object.keys(v)) if (!required.includes(k) && !optional.includes(k)) bad(`${path}.${k}`, '不認得的欄位（拼錯了，或這個版本沒有這個欄位）');
    return true;
  };
  const str = (v, path, { optional = false } = {}) => {
    if (v === undefined && optional) return;
    if (!isStr(v)) bad(path, '要是不空的文字');
  };
  const strs = (v, path, { min = 0, optional = false } = {}) => {
    if (v === undefined && optional) return;
    if (!Array.isArray(v)) return bad(path, '要是文字的陣列');
    if (v.length < min) bad(path, `至少要 ${min} 個`);
    v.forEach((x, i) => str(x, `${path}[${i}]`));
  };
  const bool = (v, path) => {
    if (v !== undefined && typeof v !== 'boolean') bad(path, '要是 true 或 false');
  };
  return { problems, bad, fields, str, strs, bool };
}

/** 一課（content/lessons/NNN.json、content/samples/NNN-sample.json） */
export function validateLesson(doc) {
  const c = checker();
  const { bad, fields, str, strs, bool } = c;
  if (!fields(doc, '', ['meta', 'sections', 'homework'])) return c.problems;
  const m = doc.meta;
  if (fields(m, 'meta', ['id', 'unit', 'title', 'headline', 'summary', 'minutes', 'goals', 'grammar', 'words'], ['sample'])) {
    if (!isInt(m.id) || m.id < 0) bad('meta.id', '要是 0 以上的整數（0 只給範例課）');
    for (const k of ['unit', 'title', 'headline', 'summary']) str(m[k], `meta.${k}`);
    if (!isInt(m.minutes) || m.minutes < 5 || m.minutes > 90) bad('meta.minutes', '要是 5～90 的整數（分鐘）');
    strs(m.goals, 'meta.goals', { min: 1 });
    strs(m.grammar, 'meta.grammar');
    strs(m.words, 'meta.words');
    if (Array.isArray(m.words)) m.words.forEach((w, i) => typeof w === 'string' && !CARD_ID.test(w) && bad(`meta.words[${i}]`, '單字卡 id 的格式是 a1-0001'));
    bool(m.sample, 'meta.sample');
  }
  if (!Array.isArray(doc.sections) || !doc.sections.length) bad('sections', '至少要一節');
  else {
    const ids = new Set();
    doc.sections.forEach((sec, i) => {
      const p = `sections[${i}]`;
      if (!fields(sec, p, ['id', 'title', 'blocks'])) return;
      if (typeof sec.id !== 'string' || !/^[a-z0-9-]+$/.test(sec.id)) bad(`${p}.id`, '只能用小寫英文、數字、連字號（當網址的段落）');
      else if (ids.has(sec.id)) bad(`${p}.id`, `和前面的節重複：${sec.id}`);
      ids.add(sec.id);
      str(sec.title, `${p}.title`);
      if (!Array.isArray(sec.blocks) || !sec.blocks.length) return bad(`${p}.blocks`, '至少要一個區塊');
      sec.blocks.forEach((b, j) => block(c, b, `${p}.blocks[${j}]`));
    });
  }
  if (!Array.isArray(doc.homework)) bad('homework', '要是陣列（沒有作業就寫 []）');
  else
    doc.homework.forEach((h, i) => {
      const p = `homework[${i}]`;
      if (typeof h === 'string') return str(h, p);
      if (!fields(h, p, ['text'], ['answers', 'check'])) return;
      str(h.text, `${p}.text`);
      strs(h.answers, `${p}.answers`, { optional: true });
      strs(h.check, `${p}.check`, { optional: true });
    });
  return c.problems;
}

/**
 * 一句法文（會話的一行、例句、練習題）：fr 必填，lemmas 是這句用到的字的原形；say 是給語音引擎的念法（選填）。
 * 會話與例句另外可以有 marks（念法標記：‿ 連音、{…} 不發音的字母）、accept（聽寫時也算對、念法一樣的另一種寫法），
 * 由 optional 帶進來。
 */
function line(c, v, p, required, optional) {
  if (!c.fields(v, p, [...required, 'fr', 'lemmas'], ['say', ...optional])) return false;
  c.str(v.fr, `${p}.fr`);
  c.str(v.say, `${p}.say`, { optional: true });
  if (optional.includes('marks')) c.str(v.marks, `${p}.marks`, { optional: true });
  if (optional.includes('accept')) {
    // 空的 [] 是明寫「聽寫只收這一種寫法」（非人稱的 il：Il reste des chambres）
    c.strs(v.accept, `${p}.accept`, { optional: true });
    if (Array.isArray(v.accept) && typeof v.fr === 'string')
      v.accept.forEach((a, i) => typeof a === 'string' && sameSentence(a, v.fr) && c.bad(`${p}.accept[${i}]`, 'accept 寫的是另一種也算對的寫法，和 fr 一樣就不用寫'));
  }
  // 沒填時上面的欄位檢查已經報過「必填」
  if (v.lemmas !== undefined) lemmas(c, v.lemmas, `${p}.lemmas`);
  return true;
}

/** lemmas 的一項：原形（小寫），或單字卡 id（同形不同性的字指明是哪一張：le livre「書」／la livre「磅」） */
export const LEMMA = /^[\p{Ll}][\p{Ll}' -]*$/u;

function lemmas(c, v, p) {
  if (!Array.isArray(v) || !v.length) return c.bad(p, '要列出這句用到的字的原形（小寫；動詞寫不定詞、名詞寫單數）');
  v.forEach((x, i) => {
    if (typeof x !== 'string' || !(LEMMA.test(x) || CARD_ID.test(x)))
      c.bad(`${p}[${i}]`, "原形用小寫字母（可以有撇號、空格、連字號，例如 s'appeler、au revoir、week-end），或寫單字卡 id（同形的字：a1-0123）");
  });
}

function block(c, b, p) {
  const { bad, fields, str, strs } = c;
  if (!c.fields(b, p, ['type'], Object.keys(b ?? {}).filter((k) => k !== 'type'))) return;
  if (!BLOCK_TYPES.includes(b.type)) return bad(`${p}.type`, `不認得的區塊：${b.type}（可用 ${BLOCK_TYPES.join('、')}）`);
  switch (b.type) {
    case 'p':
      fields(b, p, ['type', 'text']);
      return str(b.text, `${p}.text`);
    case 'callout':
      fields(b, p, ['type', 'label', 'items']);
      str(b.label, `${p}.label`);
      return strs(b.items, `${p}.items`, { min: 1 });
    case 'dialog':
      fields(b, p, ['type', 'lines'], ['title', 'scene']);
      str(b.title, `${p}.title`, { optional: true });
      str(b.scene, `${p}.scene`, { optional: true });
      if (!Array.isArray(b.lines) || b.lines.length < 2) return bad(`${p}.lines`, '會話至少兩行');
      return b.lines.forEach((ln, i) => line(c, ln, `${p}.lines[${i}]`, ['who', 'zh'], ['marks', 'accept']) && (str(ln.who, `${p}.lines[${i}].who`), str(ln.zh, `${p}.lines[${i}].zh`)));
    case 'examples':
      fields(b, p, ['type', 'items'], ['title']);
      str(b.title, `${p}.title`, { optional: true });
      if (!Array.isArray(b.items) || !b.items.length) return bad(`${p}.items`, '至少一句');
      return b.items.forEach((ex, i) => {
        if (!line(c, ex, `${p}.items[${i}]`, ['zh'], ['note', 'marks', 'accept'])) return;
        str(ex.zh, `${p}.items[${i}].zh`);
        str(ex.note, `${p}.items[${i}].note`, { optional: true });
      });
    case 'vocab':
      fields(b, p, ['type', 'items'], ['title', 'note']);
      str(b.title, `${p}.title`, { optional: true });
      str(b.note, `${p}.note`, { optional: true });
      if (!Array.isArray(b.items) || !b.items.length) return bad(`${p}.items`, '至少一個字');
      return b.items.forEach((w, i) => {
        const q = `${p}.items[${i}]`;
        if (!fields(w, q, ['fr', 'zh'], ['id', 'note'])) return;
        str(w.fr, `${q}.fr`);
        str(w.zh, `${q}.zh`);
        str(w.note, `${q}.note`, { optional: true });
        if (w.id !== undefined && (typeof w.id !== 'string' || !CARD_ID.test(w.id))) bad(`${q}.id`, '單字卡 id 的格式是 a1-0001');
      });
    case 'table':
      fields(b, p, ['type', 'head', 'rows']);
      strs(b.head, `${p}.head`, { min: 2 });
      if (!Array.isArray(b.rows) || !b.rows.length) return bad(`${p}.rows`, '至少一列');
      return b.rows.forEach((r, i) => {
        strs(r, `${p}.rows[${i}]`);
        if (Array.isArray(r) && Array.isArray(b.head) && r.length !== b.head.length) bad(`${p}.rows[${i}]`, `要和表頭一樣是 ${b.head.length} 欄`);
      });
    case 'drill':
      fields(b, p, ['type', 'items'], ['title', 'intro']);
      str(b.title, `${p}.title`, { optional: true });
      str(b.intro, `${p}.intro`, { optional: true });
      if (!Array.isArray(b.items) || !b.items.length) return bad(`${p}.items`, '至少一題');
      return b.items.forEach((d, i) => drill(c, d, `${p}.items[${i}]`));
  }
}

function options(c, d, p) {
  c.strs(d.options, `${p}.options`, { min: 2 });
  if (!Number.isInteger(d.answer) || !Array.isArray(d.options) || d.answer < 0 || d.answer >= d.options.length)
    c.bad(`${p}.answer`, '要是選項的編號（從 0 開始）');
  c.str(d.why, `${p}.why`, { optional: true });
}

function drill(c, d, p) {
  const { bad, fields, str, strs, bool } = c;
  if (!isObj(d) || !DRILL_KINDS.includes(d.kind)) return bad(`${p}.kind`, `題型要是 ${DRILL_KINDS.join('、')}`);
  switch (d.kind) {
    case 'choice':
      // 有法文句子（fr）時要附 lemmas；只有中文題目（q）時不用
      fields(d, p, ['kind', 'options', 'answer'], ['q', 'fr', 'zh', 'optionsZh', 'spellingOptions', 'why', 'lemmas', 'say']);
      if (d.q === undefined && d.fr === undefined) bad(p, 'q（題目說明）和 fr（題目句）至少要有一個');
      str(d.q, `${p}.q`, { optional: true });
      str(d.zh, `${p}.zh`, { optional: true });
      str(d.say, `${p}.say`, { optional: true });
      if (d.fr !== undefined) {
        str(d.fr, `${p}.fr`);
        if (typeof d.fr === 'string' && !/_{3,}/.test(d.fr)) bad(`${p}.fr`, '題目句要用 ___ 標出要填的地方');
      }
      if (d.fr !== undefined || !d.optionsZh) lemmas(c, d.lemmas, `${p}.lemmas`);
      else if (d.lemmas !== undefined) lemmas(c, d.lemmas, `${p}.lemmas`);
      bool(d.optionsZh, `${p}.optionsZh`);
      bool(d.spellingOptions, `${p}.spellingOptions`);
      if (d.spellingOptions && d.optionsZh) bad(`${p}.spellingOptions`, '考拼寫的題目，選項要是法文');
      return options(c, d, p);
    case 'order':
      fields(d, p, ['kind', 'zh', 'tiles', 'lemmas'], ['also', 'why']);
      str(d.zh, `${p}.zh`);
      strs(d.tiles, `${p}.tiles`, { min: 2 });
      if (d.lemmas !== undefined) lemmas(c, d.lemmas, `${p}.lemmas`);
      str(d.why, `${p}.why`, { optional: true });
      if (d.also !== undefined) {
        if (!Array.isArray(d.also)) return bad(`${p}.also`, '要是陣列的陣列');
        const same = (a) => Array.isArray(a) && Array.isArray(d.tiles) && [...a].sort().join('\u0000') === [...d.tiles].sort().join('\u0000');
        d.also.forEach((a, i) => !same(a) && bad(`${p}.also[${i}]`, '要是同一組詞換個順序'));
      }
      return;
    case 'listen':
      if (!line(c, d, p, ['kind', 'options', 'answer'], ['q', 'optionsFr', 'why'])) return;
      str(d.q, `${p}.q`, { optional: true });
      bool(d.optionsFr, `${p}.optionsFr`);
      return options(c, d, p);
    case 'talk':
      fields(d, p, ['kind', 'q', 'lines', 'options', 'answer'], ['optionsFr', 'why']);
      str(d.q, `${p}.q`);
      bool(d.optionsFr, `${p}.optionsFr`);
      if (!Array.isArray(d.lines) || d.lines.length < 2) bad(`${p}.lines`, '對話至少兩行');
      else d.lines.forEach((ln, i) => line(c, ln, `${p}.lines[${i}]`, ['who'], []) && str(ln.who, `${p}.lines[${i}].who`));
      return options(c, d, p);
  }
}

/** 名詞的陰陽性：m 陽性、f 陰性（陰陽同形的人寫 m，再把 fem 寫成同一個字：élève） */
export const GENDERS = ['m', 'f'];

/**
 * 漏寫 h_aspire 時舉的例子：名詞照陰陽性（le héros、la honte、les haricots verts），動詞舉 je 的變化（je hurle、je harcèle、je hais），
 * 其他詞性寫不能省略成什麼（l'huit、d'huit）。
 */
function hAspireExample(it) {
  const lemma = it.lemma;
  if (it.pos === 'noun') return `${it.number === 'pl' ? 'les' : it.gender === 'f' ? 'la' : 'le'} ${lemma}`;
  if (it.pos === 'verb') {
    if (lemma === 'haïr') return 'je hais';
    if (/er$/.test(lemma)) return `je ${lemma.slice(0, -2).replace(/e([^aeiouyàâäéèêëîïôöùûüœæ]+)$/, 'è$1')}e`;
    if (/ir$/.test(lemma)) return `je ${lemma.slice(0, -2)}is`;
    return `je ${lemma}`;
  }
  const first = lemma.split(/[ -]/)[0];
  return `不寫成 l'${first}、d'${first}`;
}

/** 一課的單字卡（content/vocab/NNN.json、content/samples/NNN-vocab.json） */
export function validateVocab(doc) {
  const c = checker();
  const { bad, fields, str } = c;
  if (!fields(doc, '', ['items'])) return c.problems;
  if (!Array.isArray(doc.items) || !doc.items.length) return bad('items', '至少一張卡'), c.problems;
  doc.items.forEach((it, i) => {
    const p = `items[${i}]`;
    if (!fields(it, p, ['id', 'lemma', 'pos', 'zh'], ['gender', 'number', 'plural', 'fem', 'h_aspire', 'proper', 'count', 'verb', 'ex', 'note', 'topic', 'level', 'lesson', 'say'])) return;
    if (typeof it.id !== 'string' || !CARD_ID.test(it.id)) bad(`${p}.id`, '格式是 a1-0001（範例課用 sample-0001）');
    str(it.lemma, `${p}.lemma`);
    str(it.zh, `${p}.zh`);
    if (!POS.includes(it.pos)) bad(`${p}.pos`, `詞性要是 ${POS.join('、')}`);
    const lemma = typeof it.lemma === 'string' ? it.lemma : '';
    if (it.pos === 'noun') {
      if (it.gender === 'mf') bad(`${p}.gender`, '陰陽性寫 m 或 f；陰陽同形的人（un élève、une élève）寫 gender: "m"，fem 寫同一個字（"fem": "élève"）');
      else if (!GENDERS.includes(it.gender)) bad(`${p}.gender`, '名詞要寫陰陽性：m 或 f');
      // 只有複數的字（les gens、les toilettes、les vacances、les lunettes、les États-Unis）：number: "pl"，原形就寫複數
      if (it.number !== undefined && it.number !== 'pl') bad(`${p}.number`, '只有複數的字（toilettes、gens、vacances）寫 "number": "pl"；一般的名詞不寫 number');
      const pluralOnly = it.number === 'pl';
      // 複數：照法文規則推導得出來的不寫（gâteau → gâteaux、journal → journaux、bijou → bijoux 由 src/lib/french.mjs 推導）；
      // 推導不了的才寫（œil → yeux、ciel → cieux、monsieur → messieurs）；名詞片語、有連字號的複合名詞一定要寫。
      // src/lib/french.mjs 的 IRREGULAR_PLURALS 列的字一定要寫，寫的要是清單裡的複數（ciel、aïeul 意思不同時有兩種）
      const irregular = lemma ? irregularPlurals(lemma) : null;
      if (pluralOnly) {
        if (it.plural !== undefined) bad(`${p}.plural`, '只有複數的字（number: "pl"）原形就是複數（toilettes），不用再寫 plural');
      } else if (irregular) {
        const forms = irregular.join(' 或 ');
        if (it.plural === undefined) bad(`${p}.plural`, `${lemma} 的複數不規則，推導不出來（${lemma} → ${forms}）：卡上要寫 "plural": "${irregular[0]}"`);
        else {
          str(it.plural, `${p}.plural`);
          if (typeof it.plural === 'string' && !irregular.includes(it.plural))
            bad(`${p}.plural`, `${lemma} 的複數是 ${forms}（不規則）：寫成 "plural": "${irregular[0]}"`);
        }
      } else if (it.plural !== undefined) {
        str(it.plural, `${p}.plural`);
        if (typeof it.plural === 'string' && lemma && pluralDerivable(lemma) && it.plural === regularPlural(lemma))
          bad(`${p}.plural`, `照規則推導得出來的複數不用寫（${lemma} → ${it.plural}）：推導不了的才寫，例如 œil → yeux、ciel → cieux、monsieur → messieurs`);
      } else if (lemma && !pluralDerivable(lemma))
        bad(`${p}.plural`, '名詞片語、有連字號的複合名詞要寫複數（pomme de terre → pommes de terre、grand-mère → grands-mères、après-midi → après-midi）：每個字變不變看意思，程式推導不了');
      // 人的陰性形：陽性的原形才有（étudiant → étudiante；陰陽同形 élève → élève）
      if (it.fem !== undefined) {
        str(it.fem, `${p}.fem`);
        if (it.gender !== 'm') bad(`${p}.fem`, 'fem 是人的陰性形：寫在陽性的卡上（étudiant 的 fem 是 étudiante）');
      }
      // 專有名詞（F-05 第一輪審查）：國名、城市與當成名字用的語言名寫 proper: true，冠詞練習不出（des États-Unis、à la France、
      // le Taïwan、un français 都不對）、單字卡背面不加推導的冠詞。大寫開頭的名詞、語言名（src/lib/french.mjs 的 LANGUAGE_NAMES）一定要寫
      if (it.proper !== undefined && it.proper !== true) bad(`${p}.proper`, '專有名詞寫 "proper": true；不是專有名詞就不寫這個欄位');
      else if (it.proper !== true && lemma && (isCapitalized(lemma) || LANGUAGE_NAMES.has(wordKey(lemma))))
        bad(
          `${p}.proper`,
          `${lemma} 是${isCapitalized(lemma) ? '大寫開頭的名詞（國名、城市）' : '語言名'}：加 "proper": true（冠詞練習不出這個字、單字卡背面不加推導的冠詞；國名的冠詞與 en、au、aux 之後的課另外教）`,
        );
      // 不可數（F-05 第一輪審查）：count: "mass"，冠詞練習只出定冠詞與縮合（la farine、à la santé），不出 une farine、les farines
      if (it.count !== undefined) {
        if (it.count !== 'mass') bad(`${p}.count`, '不可數的名詞寫 "count": "mass"（la farine、l\'argent、la santé）；可數的名詞不寫 count');
        else if (it.proper === true) bad(`${p}.count`, '專有名詞（proper）不出冠詞練習，不用寫 count');
        else if (pluralOnly) bad(`${p}.count`, '只有複數的字（number: "pl"）不寫 count');
        else if (it.fem !== undefined) bad(`${p}.count`, '人（有 fem 的卡）是可數的，不寫 count');
      }
    } else {
      for (const k of ['gender', 'number', 'plural', 'fem', 'proper', 'count']) if (it[k] !== undefined) bad(`${p}.${k}`, '只有名詞才有這個欄位');
    }
    // h aspiré：h 開頭、前面不省略也不連音的字（le héros、la honte）；src/data/french-elision.json 列過的字一定要標
    if (it.h_aspire !== undefined) {
      if (typeof it.h_aspire !== 'boolean') bad(`${p}.h_aspire`, '要是 true 或 false');
      else if (!/^h/i.test(lemma)) bad(`${p}.h_aspire`, 'h_aspire 只給 h 開頭的字（le héros、la honte）');
    }
    if (lemma && isHAspire(lemma) && it.h_aspire !== true)
      bad(`${p}.h_aspire`, `${lemma} 是 h aspiré（前面不省略、不連音：${hAspireExample(it)}）：加 "h_aspire": true`);
    if (it.pos === 'verb') {
      if (!fields(it.verb, `${p}.verb`, ['class', 'aux'], ['pp', 'reflexive'])) return;
      if (!['er', 'ir', 'irregular'].includes(it.verb.class)) bad(`${p}.verb.class`, '變化類別要是 er（第一組）、ir（第二組）、irregular（第三組與不規則）');
      if (!['avoir', 'être', 'both'].includes(it.verb.aux)) bad(`${p}.verb.aux`, '助動詞要是 avoir、être、both');
      if (it.verb.reflexive === true && it.verb.aux !== 'être') bad(`${p}.verb.aux`, "代動詞（s'appeler）的助動詞是 être");
      str(it.verb.pp, `${p}.verb.pp`, { optional: true });
      c.bool(it.verb.reflexive, `${p}.verb.reflexive`);
    } else if (it.verb !== undefined) bad(`${p}.verb`, '只有動詞才有這個欄位');
    if (it.ex !== undefined && fields(it.ex, `${p}.ex`, ['fr', 'zh'], ['say'])) {
      str(it.ex.fr, `${p}.ex.fr`);
      str(it.ex.zh, `${p}.ex.zh`);
      str(it.ex.say, `${p}.ex.say`, { optional: true });
    }
    for (const k of ['note', 'topic', 'say']) str(it[k], `${p}.${k}`, { optional: true });
    if (it.level !== undefined && !['A1', 'A2', 'B1'].includes(it.level)) bad(`${p}.level`, '要是 A1、A2、B1');
    if (it.lesson !== undefined && (!isInt(it.lesson) || it.lesson < 0)) bad(`${p}.lesson`, '要是課次（整數）');
  });
  return c.problems;
}
