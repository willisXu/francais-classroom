/**
 * 法文的冠詞、省略、縮合、所有格與斷詞（網站與 tools/check-fr.mjs 共用，所以寫成純 JS；型別在 french.d.mts）。
 *
 * 冠詞看「緊接的下一個字」的開頭：le livre、l'ami、l'hôtel（h 不發音）、le héros（h 嘘音，不省略）。
 * 複數定冠詞一律 les；à＋le → au、à＋les → aux、de＋le → du、de＋les → des（à la、à l'、de la、de l' 不合寫）。
 * 所有格前面不加冠詞（mon père，不說 le mon père）；陰性名詞母音開頭用 mon、ton、son（mon amie）。
 */

const VOWELS = 'aeiouyàâäéèêëîïôöùûüœæ';
const isVowel = (c) => !!c && VOWELS.includes(c);

/**
 * h 嘘音（h aspiré）：前面不省略、不連音（le héros、la hache、les ‖ haricots）。A1–A2 常見的都收在這裡；
 * 其他 h 開頭的字當成不發音的 h（l'hôtel、l'homme、l'heure、l'histoire）。
 */
export const H_ASPIRE = new Set([
  'hache', 'haie', 'haine', 'hall', 'halte', 'hamac', 'hamburger', 'hamster', 'hanche', 'handball', 'handicap', 'hangar', 'hareng', 'haricot',
  'haricots', 'harpe', 'hasard', 'hausse', 'haut', 'haute', 'hauts', 'hautes', 'hauteur', 'hérisson', 'héros', 'hibou', 'hiboux', 'hockey',
  'hollande', 'homard', 'hongrie', 'honte', 'honteux', 'hors', 'hotte', 'housse', 'hublot', 'huit', 'huitième', 'hurler', 'hutte',
]);
/** 母音開頭但前面不省略的字：le onze、le oui、le ouistiti；y 開頭的名詞當子音（le yaourt、le yoga） */
const NO_ELISION = new Set(['onze', 'onzième', 'oui', 'ouistiti', 'yaourt', 'yoga', 'yacht']);

const headOf = (w) => w.split(/[^\p{L}]/u)[0];

/**
 * 字的開頭屬於哪一種（決定冠詞）：
 *   vowel      母音，含不發音的 h（l'ami、l'hôtel、l'homme）
 *   aspirate   h 嘘音（le héros、la hache）：寫起來像母音開頭，但當子音用
 *   consonant  其他子音；y 開頭的名詞、onze、oui 也當子音（le yaourt、le onze）
 */
export function onset(word) {
  const w = String(word).normalize('NFC').toLowerCase().replace(/’/g, "'");
  const c0 = w[0];
  if (!c0) return 'consonant';
  if (c0 === 'h') return H_ASPIRE.has(headOf(w)) ? 'aspirate' : isVowel(w[1]) ? 'vowel' : 'consonant';
  if (c0 === 'y') return w === 'y' ? 'vowel' : 'consonant';
  if (NO_ELISION.has(headOf(w))) return 'consonant';
  return isVowel(c0) ? 'vowel' : 'consonant';
}

/** 定冠詞：gender 'm' | 'f'，number 'sg' | 'pl' */
export function definiteArticle(next, gender, number = 'sg') {
  if (number === 'pl') return 'les';
  if (onset(next) === 'vowel') return "l'";
  return gender === 'f' ? 'la' : 'le';
}

/** 不定冠詞：un、une；複數一律 des */
export function indefiniteArticle(next, gender, number = 'sg') {
  if (number === 'pl') return 'des';
  return gender === 'f' ? 'une' : 'un';
}

/** 這個字前面可以用的冠詞（法文只有一個標準寫法） */
export function allowedArticles(next, gender, number = 'sg', definite = true) {
  return [definite ? definiteArticle(next, gender, number) : indefiniteArticle(next, gender, number)];
}

/** 冠詞接上字：省略號後面不空格（l'ami、d'eau） */
export function joinArticle(article, word) {
  return article.endsWith("'") ? `${article}${word}` : `${article} ${word}`;
}

/**
 * 單字卡上的名詞加冠詞：「le café」「les enfants」「l'hôtel」。不是名詞、沒有陰陽性、沒有那個數的形式時回傳 null。
 * 例外寫在單字卡上：article（單數）、pluralArticle（複數）。
 */
export function nounWithArticle(item, number = 'sg') {
  if (item.pos !== 'noun' || !item.gender) return null;
  const word = number === 'pl' ? item.plural : item.lemma;
  if (!word) return null;
  const override = number === 'pl' ? item.pluralArticle : item.article;
  // 陰陽同形（le／la touriste）：用陽性，畫面另外標「陰陽同形」
  const gender = item.gender === 'f' ? 'f' : 'm';
  return joinArticle(override ?? definiteArticle(word, gender, number), word);
}

/* ---------------- 冠詞練習用：介系詞＋冠詞、規則形容詞 ---------------- */

/** 會和定冠詞縮合的兩個介系詞：à＋le → au、à＋les → aux、de＋le → du、de＋les → des */
export const PREPOSITIONS = ['à', 'de'];
const CONTRACTED = { à: { le: 'au', les: 'aux' }, de: { le: 'du', les: 'des' } };
const DEFINITES = new Set(['le', 'la', "l'", 'les']);

/** 介系詞＋定冠詞的寫法（au、aux、du、des 縮合；à la、à l'、de la、de l' 分開寫）；不是 à、de 或不是定冠詞時回傳 null */
export function articulated(prep, article) {
  const p = String(prep).toLowerCase();
  if (!(p in CONTRACTED) || !DEFINITES.has(article)) return null;
  return CONTRACTED[p][article] ?? `${p} ${article}`;
}

/** 不規則、練習不出的形容詞（beau、nouveau、vieux、blanc、long、gentil…） */
const IRREGULAR_ADJ = new Set([
  'beau', 'bel', 'nouveau', 'nouvel', 'vieux', 'vieil', 'fou', 'mou', 'blanc', 'franc', 'sec', 'frais', 'long', 'doux', 'faux', 'roux',
  'gentil', 'favori', 'public', 'grec', 'turc', 'gros', 'gras', 'bas', 'épais', 'las', 'tout', 'malin', 'bénin', 'jaloux', 'complet',
  'inquiet', 'secret', 'discret', 'concret',
]);

/**
 * 規則形容詞跟著名詞變（陰性 +e、複數 +s）：grand → grande、grands、grandes；字尾 -e 的陰陽同形（rouge、rouges）。
 * 也處理常見的規則字尾：-eux → -euse、-if → -ive、-er → -ère、-el／-en／-on／-il → 子音重複＋e、-et → -ette、-al → 陽性複數 -aux。
 * 字尾 -s、-x 的陽性複數不加 s（français、heureux）。不規則的回傳 null，練習不出這些字。
 */
export function adjectiveForm(lemma, gender, number = 'sg') {
  const w = String(lemma).toLowerCase();
  if (IRREGULAR_ADJ.has(w) || !/\p{L}$/u.test(w)) return null;
  const pl = number === 'pl';
  if (gender !== 'f') {
    if (!pl || /[sx]$/.test(w)) return w;
    if (w.endsWith('al')) return `${w.slice(0, -2)}aux`;
    return `${w}s`;
  }
  let f;
  if (w.endsWith('e')) f = w;
  else if (w.endsWith('eux')) f = `${w.slice(0, -3)}euse`;
  else if (w.endsWith('if')) f = `${w.slice(0, -2)}ive`;
  else if (w.endsWith('er')) f = `${w.slice(0, -2)}ère`;
  else if (/(el|en|on|il)$/.test(w)) f = `${w}${w.slice(-1)}e`;
  else if (w.endsWith('et')) f = `${w}te`;
  else f = `${w}e`;
  return pl ? `${f}s` : f;
}

/* ---------------- 所有格 ---------------- */

/** 所有格形容詞（mon、ma、mes…）：前面不加冠詞 */
export const POSSESSIVES = ['mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'son', 'sa', 'ses', 'notre', 'nos', 'votre', 'vos', 'leur', 'leurs'];
/** 單數陰性的所有格：母音開頭的名詞前改用 mon、ton、son（mon amie、son école） */
export const POSSESSIVES_SG = ['ma', 'ta', 'sa'];
const POSSESSIVE_MASC = { ma: 'mon', ta: 'ton', sa: 'son' };

/** 親屬名詞：[陰陽性, 單複數] */
export const KINSHIP = {
  mère: ['f', 'sg'], père: ['m', 'sg'], frère: ['m', 'sg'], sœur: ['f', 'sg'], fils: ['m', 'sg'], fille: ['f', 'sg'], mari: ['m', 'sg'],
  femme: ['f', 'sg'], oncle: ['m', 'sg'], tante: ['f', 'sg'], cousin: ['m', 'sg'], cousine: ['f', 'sg'],
  parents: ['m', 'pl'], enfants: ['m', 'pl'], frères: ['m', 'pl'], sœurs: ['f', 'pl'], cousins: ['m', 'pl'],
};

/** 所有格加名詞時要不要冠詞：法文一律不要（le mon père 是錯的） */
export function possessiveTakesArticle() {
  return false;
}

/* ---------------- 省略 ---------------- */

/** 這個字是省略、要直接接下一個字嗎：l'、d'、j'、qu'、c'、n'、s'、m'、t'、jusqu'、lorsqu'、puisqu' */
export function elides(word) {
  return String(word).replace(/’/g, "'").endsWith("'");
}

/** 詞塊接成句子：中間空一格，省略的字（l'、d'、j'、qu'）直接接下一個字 */
export function joinTiles(tiles) {
  return tiles.reduce((s, t, i) => (i === 0 ? t : elides(tiles[i - 1]) ? s + t : `${s} ${t}`), '');
}

/* ---------------- 斷詞 ---------------- */

/** 字裡本來就有撇號、不能切開的字 */
const APOSTROPHE_WORDS = ["aujourd'hui", "prud'homme", "presqu'île", "quelqu'un", "quelqu'une"];

/**
 * 把一句話切成字：省略號跟著前面的字（l'ami → l'、ami；qu'il → qu'、il）；aujourd'hui、quelqu'un 是一個字。
 * 連字號分開（est-ce → est、ce）。回傳 { text, lower, start, end }；start、end 是在原句的位置。彎的省略號當成直的。
 */
export function tokenize(text) {
  const out = [];
  for (const m of String(text).matchAll(/\p{L}+(?:['’](?=\p{L}))?(?:['’](?!\p{L}))?/gu)) {
    const t = m[0].replace(/’/g, "'");
    const prev = out[out.length - 1];
    if (prev && prev.end === m.index && APOSTROPHE_WORDS.includes(`${prev.lower}${t.toLowerCase()}`)) {
      prev.text += t;
      prev.lower = prev.text.toLowerCase();
      prev.end = m.index + m[0].length;
      continue;
    }
    out.push({ text: t, lower: t.toLowerCase(), start: m.index, end: m.index + m[0].length });
  }
  return out;
}

/* ---------------- 句子裡的冠詞、省略、縮合與所有格 ---------------- */

/** 母音前一定要省略的字（冠詞、代名詞、de、que、ne…）→ 省略後的寫法 */
const ELIDE = { le: "l'", la: "l'", de: "d'", je: "j'", me: "m'", te: "t'", se: "s'", ne: "n'", que: "qu'", jusque: "jusqu'", lorsque: "lorsqu'", puisque: "puisqu'" };
/** 省略的寫法 → 原來的字（l' 可能是 le 或 la，看陰陽性） */
const UNELIDE = { "d'": 'de', "j'": 'je', "m'": 'me', "t'": 'te', "s'": 'se', "n'": 'ne', "qu'": 'que', "c'": 'ce', "jusqu'": 'jusque', "lorsqu'": 'lorsque', "puisqu'": 'puisque' };
const ARTICLE_GENDER = { le: 'm', un: 'm', la: 'f', une: 'f' };
const ARTICLE_NUMBER = { le: 'sg', la: 'sg', "l'": 'sg', un: 'sg', une: 'sg', les: 'pl', des: 'pl', au: 'sg', du: 'sg', aux: 'pl' };
/** 縮合的冠詞 → [介系詞, 定冠詞] */
const CONTRACTION_BASE = { au: ['à', 'le'], aux: ['à', 'les'], du: ['de', 'le'] };

const spaceOnly = (s) => /^\s+$/.test(s);
/** 建議的寫法照原本的大小寫：句首的 Le ami → L'ami */
const matchCase = (src, out) => (/^\p{Lu}/u.test(src) ? out[0].toUpperCase() + out.slice(1) : out);
const isNominal = (known) => !!known && (known.pos === 'noun' || known.pos === 'adj');

/**
 * 檢查一句法文裡的冠詞、省略、縮合與所有格，回傳問題清單 { rule, start, end, found, fix, message }。
 * lexicon：已知的字（單字卡的原形、複數、形容詞的各種形式）→ { pos, gender, number }，
 * 用來判斷陰陽性、單複數，和「le、la、les 後面是名詞（是冠詞）還是動詞（是代名詞：je la vois）」。
 */
export function checkArticles(text, lexicon = new Map()) {
  const s = String(text);
  const toks = tokenize(s);
  const problems = [];
  const report = (rule, a, b, fix, message) => problems.push({ rule, start: a.start, end: b.end, found: s.slice(a.start, b.end), fix, message });
  for (let i = 0; i < toks.length - 1; i++) {
    const t = toks[i];
    const n = toks[i + 1];
    const gap = s.slice(t.end, n.start);
    const word = n.lower;
    const o = onset(word);
    const known = lexicon.get(word);
    // 1. 省略的字（l'、d'、j'、qu'…）後面直接接字；接子音或 h 嘘音一定錯
    if (elides(t.lower)) {
      if (gap !== '') continue;
      if (o !== 'vowel') {
        const full = t.lower === "l'" ? (known?.gender === 'f' ? 'la' : known?.gender === 'm' ? 'le' : null) : UNELIDE[t.lower];
        const why = o === 'aspirate' ? `（${n.text} 的 h 是嘘音，不省略）` : '';
        report('elision', t, n, full ? matchCase(t.text, `${full} ${n.text}`) : `（le／la）${n.text}`, `${t.text} 只能接母音或不發音的 h 開頭的字：${n.text} 前面要寫完整的 ${full ?? 'le 或 la（看陰陽性）'}${why}`);
      }
      continue;
    }
    if (!spaceOnly(gap)) continue;
    // 2. 母音前要省略：le ami → l'ami、de eau → d'eau、je aime → j'aime、que il → qu'il
    if (t.lower in ELIDE && o === 'vowel') {
      report('elision', t, n, matchCase(t.text, `${ELIDE[t.lower]}${n.text}`), `${n.text} 是母音${/^h/i.test(n.text) ? '（h 不發音）' : ''}開頭：${t.text} 要省略成 ${ELIDE[t.lower]}，直接接下一個字`);
      continue;
    }
    // 3. 縮合：à le → au、à les → aux、de le → du、de les → des（le、les 後面是名詞或形容詞才算冠詞：à le faire 的 le 是代名詞）
    if ((t.lower === 'à' || t.lower === 'de') && (word === 'le' || word === 'les')) {
      const after = toks[i + 2];
      const afterKnown = after && spaceOnly(s.slice(n.end, after.start)) ? lexicon.get(after.lower) : undefined;
      if (word === 'le' && afterKnown?.pos === 'noun' && afterKnown.gender === 'f') {
        const right = `${t.lower} ${definiteArticle(after.lower, 'f')}`;
        report('article', t, after, matchCase(t.text, joinArticle(right, after.text)), `${after.text} 是陰性：要用 ${right}（陰性不縮合）`);
        i++;
      } else if (isNominal(afterKnown)) {
        const right = CONTRACTED[t.lower][word];
        report('contraction', t, n, matchCase(t.text, right), `${t.lower}＋${word} 要合寫成 ${right}（à la、à l'、de la、de l' 才分開寫）`);
      }
      continue;
    }
    // 4. 所有格前面不加冠詞：le mon père → mon père
    if (POSSESSIVES.includes(word) && ['le', 'la', 'les', 'un', 'une'].includes(t.lower)) {
      report('possessive', t, n, matchCase(t.text, n.text.toLowerCase()), `所有格（${n.text}）前面不加冠詞：mon père、ma mère`);
      continue;
    }
    // 5. ma、ta、sa 接母音開頭的字改用 mon、ton、son（mon amie、son école）
    if (POSSESSIVES_SG.includes(t.lower) && o === 'vowel') {
      const right = POSSESSIVE_MASC[t.lower];
      report('possessive', t, n, matchCase(t.text, `${right} ${n.text}`), `${n.text} 是母音開頭：陰性名詞前也用 ${right}（mon amie、son école）`);
      continue;
    }
    // 6. 陰陽性、單複數要和已知的名詞一致（le maison → la maison、un table → une table、les livre → les livres）；
    //    le、la、les 也可能是代名詞（je la vois）：後面是已知的名詞才檢查
    const prep = CONTRACTION_BASE[t.lower]?.[0];
    const base = CONTRACTION_BASE[t.lower]?.[1] ?? t.lower;
    if (!(t.lower in ARTICLE_NUMBER) || known?.pos !== 'noun') continue;
    const g = ARTICLE_GENDER[base];
    const num = ARTICLE_NUMBER[t.lower];
    const genderOk = !g || !known.gender || known.gender === 'mf' || known.gender === g;
    const numberOk = !known.number || known.number === 'both' || known.number === num;
    if (genderOk && numberOk) continue;
    const gender = known.gender === 'f' ? 'f' : 'm';
    const number = known.number === 'pl' ? 'pl' : 'sg';
    const indef = base === 'un' || base === 'une' || base === 'des';
    let right = indef ? indefiniteArticle(word, gender, number) : definiteArticle(word, gender, number);
    if (prep) right = articulated(prep, right);
    report('article', t, n, matchCase(t.text, joinArticle(right, n.text)), `${n.text} 是${gender === 'f' ? '陰性' : '陽性'}${number === 'pl' ? '複數' : '單數'}：要用 ${right}`);
  }
  return problems;
}

/**
 * 由單字卡做出 checkArticles 用的字典：原形、複數；形容詞加上規則變化（grand → grande、grands、grandes）。
 * items：{ lemma, pos（noun、adjective…）, gender?, plural? }；字典裡形容詞記成 pos 'adj'
 */
export function buildLexicon(items) {
  const lex = new Map();
  const put = (form, info) => {
    if (!form) return;
    const key = String(form).toLowerCase();
    const old = lex.get(key);
    if (old && old.pos === 'noun' && info.pos !== 'noun') return;
    // 同一個字是兩種數（le prix、les prix）或兩種性（rouge）：記成不確定
    if (old && old.pos === info.pos) {
      const merged = { ...old };
      if (old.number && info.number && old.number !== info.number) merged.number = 'both';
      if (old.gender && info.gender && old.gender !== info.gender) merged.gender = 'mf';
      lex.set(key, merged);
    } else lex.set(key, info);
  };
  for (const it of items) {
    if (it.pos === 'noun') {
      if (it.plural && it.plural.toLowerCase() === it.lemma.toLowerCase()) put(it.lemma, { pos: 'noun', gender: it.gender, number: 'both' });
      else {
        put(it.lemma, { pos: 'noun', gender: it.gender, number: 'sg' });
        put(it.plural, { pos: 'noun', gender: it.gender, number: 'pl' });
      }
    } else if (it.pos === 'adjective' || it.pos === 'adj') {
      put(it.lemma, { pos: 'adj', gender: 'm', number: 'sg' });
      for (const g of ['m', 'f'])
        for (const num of ['sg', 'pl']) {
          const f = adjectiveForm(it.lemma, g, num);
          if (f) put(f, { pos: 'adj', gender: g, number: num });
        }
    }
  }
  return lex;
}

/* ---------------- 聽寫：正規化與判分 ---------------- */

/** 聽寫比對用的寫法：統一成組合好的字（NFC）、彎的撇號、反引號、全形撇號當成直的、小寫 */
export function normalizeTyped(text) {
  return String(text).normalize('NFC').replace(/[’‘`´ʼ＇]/g, "'").toLowerCase();
}

/** 拿掉重音記號與軟音符：café → cafe、garçon → garcon、où → ou；œ、æ 拆成 oe、ae（撇號留著） */
export function stripAccents(text) {
  return String(text)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE')
    .replace(/æ/g, 'ae')
    .replace(/Æ/g, 'AE')
    .normalize('NFC');
}

/** 詞對裡的每一個字（ou、où、a、à…）：兩個都是真的字，寫成另一個就是別的意思 */
function pairWordsOf(pairs) {
  const out = new Set();
  for (const pair of pairs) for (const w of pair) out.add(normalizeTyped(w));
  return out;
}

/**
 * 一個字的判分：'ok' 一樣（大小寫、撇號的寫法不計）；'near' 只差重音記號、軟音符（漏打、方向錯）或 œ 寫成 oe；
 * 'wrong' 其他，以及寫成詞對裡的另一個字（où 寫成 ou、à 寫成 a）。
 * pairWords：詞對裡的字（src/data/accent-pairs.json，見 gradeDictation）。
 */
export function gradeWord(target, typed, pairWords = new Set()) {
  const t = normalizeTyped(target);
  const u = normalizeTyped(typed);
  if (t === u) return 'ok';
  const other = pairWords.has(t) && pairWords.has(u);
  if (stripAccents(t) === stripAccents(u)) return other ? 'wrong' : 'near';
  return 'wrong';
}

/** 對齊用的字：拿掉重音 */
const alignKey = (w) => stripAccents(normalizeTyped(w));

/**
 * 聽寫判分：逐字比，大小寫、標點、空白、撇號的寫法不計。
 * 回傳 { verdict, words }：verdict 是 'ok'、'near'（只差重音）、'wrong'；
 * words 照句子的順序列出每個字 { text, expected, status }，status 另有 'missing'（漏寫）與 'extra'（多寫）。
 * pairs：去掉重音後會變成另一個字的詞對（src/data/accent-pairs.json）。
 */
export function gradeDictation(target, typed, pairs = []) {
  const words2 = pairWordsOf(pairs);
  // 先統一寫法再切字：拆開的重音記號（e＋U+0301）、彎的撇號與反引號切字時才不會被丟掉
  const tidy = (s) => String(s).normalize('NFC').replace(/[’‘`´ʼ＇]/g, "'");
  const T = tokenize(tidy(target)).map((t) => t.text);
  const U = tokenize(tidy(typed)).map((t) => t.text);
  const tk = T.map(alignKey);
  const uk = U.map(alignKey);
  // 最長共同子序列（句子很短，直接用表）
  const L = Array.from({ length: T.length + 1 }, () => new Array(U.length + 1).fill(0));
  for (let i = T.length - 1; i >= 0; i--)
    for (let j = U.length - 1; j >= 0; j--) L[i][j] = tk[i] === uk[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const words = [];
  let i = 0;
  let j = 0;
  while (i < T.length || j < U.length) {
    if (i < T.length && j < U.length && tk[i] === uk[j]) {
      words.push({ text: U[j], expected: T[i], status: gradeWord(T[i], U[j], words2) });
      i++;
      j++;
    } else if (i < T.length && j < U.length && L[i + 1][j + 1] === L[i][j] && L[i + 1][j] === L[i][j] && L[i][j + 1] === L[i][j]) {
      // 同一個位置寫成別的字（不是漏寫也不是多寫）
      words.push({ text: U[j], expected: T[i], status: 'wrong' });
      i++;
      j++;
    } else if (j < U.length && (i >= T.length || L[i][j + 1] >= L[i + 1][j])) {
      words.push({ text: U[j], expected: '', status: 'extra' });
      j++;
    } else {
      words.push({ text: '', expected: T[i], status: 'missing' });
      i++;
    }
  }
  const verdict = words.some((w) => w.status !== 'ok' && w.status !== 'near')
    ? 'wrong'
    : words.some((w) => w.status === 'near')
      ? 'near'
      : 'ok';
  return { verdict: T.length ? verdict : 'wrong', words };
}
