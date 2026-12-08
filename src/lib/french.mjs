/**
 * 法文的冠詞推導、省略、連音與顯示用的標點空格（網站與 tools/check-fr.mjs 共用，所以寫成純 JS；型別在 french.d.mts）。
 *
 * 省略看「緊接的下一個字」，不是看名詞：l'ami、l'hôtel、l'héroïne、le nouvel an、cet homme、mon amie。
 * 母音或 h muet 開頭就省略；h aspiré（le héros、la honte、les haricots）與不省略清單（le onze、le oui、le yaourt、le yoga）
 * 不省略，兩份清單在 src/data/french-elision.json；單字卡的 h_aspire: true 另外算（opts.hAspire）。
 * 名詞的陰陽性看單字卡的 gender；同形不同性的字（le livre「書」／la livre「磅」）是兩張卡，各自用自己的 gender。
 */
import ELISION from '../data/french-elision.json' with { type: 'json' };

/** 母音字母（含重音、合字）：y 另外看（y＋母音當子音：le yaourt；y＋子音當母音：l'ypérite、j'y） */
const VOWELS = 'aeiouàâäéèêëîïôöùûüœæ';
const isVowel = (c) => !!c && VOWELS.includes(c);

/** 比對用的寫法：組合好的字、小寫、彎的撇號當直的 */
export function wordKey(word) {
  return String(word ?? '')
    .normalize('NFC')
    .replace(/[’‘＇ʼ]/g, "'")
    .toLowerCase()
    .trim();
}

/** 資料檔的 h aspiré 與不省略清單（小寫） */
export const H_ASPIRE = new Set(ELISION.h_aspire.map(wordKey));
export const NO_ELISION = new Set(ELISION.no_elision.map(wordKey));
const LIAISON_Y = new Set(ELISION.liaison_y.map(wordKey));

/** 字尾的複數、陰性（haricots、hautes、honteuse）：去掉以後在清單裡也算 */
const SUFFIXES = ['', 's', 'x', 'e', 'es'];
function listed(set, w) {
  const first = w.split('-')[0];
  for (const cand of new Set([w, first]))
    for (const suf of SUFFIXES) if (cand.endsWith(suf) && cand.length > suf.length && set.has(cand.slice(0, cand.length - suf.length))) return true;
  return false;
}

/**
 * 這個字是不是 h aspiré（不省略、不連音）：資料檔的清單，或 extra（單字卡標了 h_aspire 的字，小寫）。
 * héros 是 h aspiré（le héros），héroïne 是 h muet（l'héroïne）：清單只列 héros。
 */
export function isHAspire(word, extra) {
  const w = wordKey(word);
  if (!w.startsWith('h')) return false;
  return listed(H_ASPIRE, w) || (!!extra && listed(extra, w));
}

/** opts.hAspire：true（單字卡標了 h_aspire）或一組 h aspiré 的字（Set，小寫） */
const aspire = (w, opts = {}) => (opts.hAspire === true ? true : isHAspire(w, opts.hAspire instanceof Set ? opts.hAspire : undefined));

/**
 * 前面的 le、la、de、je、que、ne、me、si… 要不要省略（l'ami、j'ai、qu'il）、ce 要不要變成 cet、ma 要不要變成 mon：
 * 下一個字是母音或 h muet 開頭就是 true；h aspiré、不省略清單（onze、oui、yaourt、yoga）、y＋母音（yacht）是 false。
 */
export function elisionBefore(word, opts = {}) {
  const w = wordKey(word).replace(/^[^\p{L}]+/u, '');
  if (!w) return false;
  if (listed(NO_ELISION, w)) return false;
  const c0 = w[0];
  if (c0 === 'h') return isVowel(w[1]) && !aspire(w, opts);
  if (c0 === 'y') return w.length === 1 || !isVowel(w[1]);
  return isVowel(c0);
}

/**
 * 前一個字的字尾子音可不可以連音到這個字（les‿amis、vous‿êtes、les‿hôtels、les‿yeux）：
 * 和省略一樣看開頭，另外 y 開頭的 yeux 要連音（les‿yeux）；h aspiré、onze、oui、yaourt 不連音。
 */
export function liaisonBefore(word, opts = {}) {
  const w = wordKey(word).replace(/^[^\p{L}]+/u, '');
  if (listed(LIAISON_Y, w)) return true;
  return elisionBefore(w, opts);
}

/* ---------------- 冠詞 ---------------- */

/** 定冠詞：le、la、l'（下一個字是母音或 h muet）、les。next 是緊接在冠詞後面的字（名詞或形容詞） */
export function definiteArticle(gender, next = '', opts = {}) {
  if ((opts.number ?? 'sg') === 'pl') return 'les';
  if (next && elisionBefore(next, opts)) return "l'";
  return gender === 'f' ? 'la' : 'le';
}

/** 不定冠詞：un、une、des（不省略） */
export function indefiniteArticle(gender, opts = {}) {
  if ((opts.number ?? 'sg') === 'pl') return 'des';
  return gender === 'f' ? 'une' : 'un';
}

/** 部分冠詞：du、de la、de l'（下一個字是母音或 h muet）；複數 des */
export function partitiveArticle(gender, next = '', opts = {}) {
  if ((opts.number ?? 'sg') === 'pl') return 'des';
  if (next && elisionBefore(next, opts)) return "de l'";
  return gender === 'f' ? 'de la' : 'du';
}

/** 否定後的 de：Je n'ai pas de chat、Je ne bois pas d'eau（un、une、des、du、de la、de l' 都變成 de／d'） */
export function negativeDe(next = '', opts = {}) {
  return next && elisionBefore(next, opts) ? "d'" : 'de';
}

/**
 * à、de 和定冠詞的縮合：à＋le → au、à＋les → aux、de＋le → du、de＋les → des；
 * la、l' 不縮合（à la、à l'、de la、de l'）。不是 à、de 時回傳 null。
 */
export function contract(prep, article) {
  const p = wordKey(prep);
  const a = wordKey(article);
  if (p !== 'à' && p !== 'de') return null;
  if (a === 'le') return p === 'à' ? 'au' : 'du';
  if (a === 'les') return p === 'à' ? 'aux' : 'des';
  if (a === 'la' || a === "l'") return `${p}${a === 'la' ? ' la' : " l'"}`;
  return null;
}

/** 指示形容詞：ce、cet（陽性單數、下一個字是母音或 h muet：cet homme、cet ami）、cette、ces */
export function demonstrative(gender, next = '', opts = {}) {
  if ((opts.number ?? 'sg') === 'pl') return 'ces';
  if (gender === 'f') return 'cette';
  return next && elisionBefore(next, opts) ? 'cet' : 'ce';
}

const POSSESSIVES = { mon: ['mon', 'ma', 'mes'], ton: ['ton', 'ta', 'tes'], son: ['son', 'sa', 'ses'] };

/**
 * 所有格 mon／ton／son 這一組：陰性單數的字是母音或 h muet 開頭時也用 mon、ton、son（mon amie、son école），
 * h aspiré 照樣用 ma（ma honte）。which 是 'mon'、'ton'、'son'。
 */
export function possessive(which, gender, next = '', opts = {}) {
  const forms = POSSESSIVES[wordKey(which)];
  if (!forms) return null;
  if ((opts.number ?? 'sg') === 'pl') return forms[2];
  if (gender === 'f' && !(next && elisionBefore(next, opts))) return forms[1];
  return forms[0];
}

/** 放在名詞前面、陽性單數遇到母音要換形的形容詞：un bel ami、le nouvel an、un vieil homme（fou → fol、mou → mol 也一樣） */
export const VOWEL_FORMS = { beau: 'bel', nouveau: 'nouvel', vieux: 'vieil', fou: 'fol', mou: 'mol' };
const FEMININE_FORMS = { beau: 'belle', nouveau: 'nouvelle', vieux: 'vieille', fou: 'folle', mou: 'molle' };
const PLURAL_FORMS = { beau: 'beaux', nouveau: 'nouveaux', vieux: 'vieux', fou: 'fous', mou: 'mous' };

/** beau、nouveau、vieux（fou、mou）放在名詞前面的寫法：un beau garçon、un bel ami、une belle amie、de beaux amis */
export function prenominal(lemma, gender, next = '', opts = {}) {
  const l = wordKey(lemma);
  if (!(l in VOWEL_FORMS)) return null;
  const pl = (opts.number ?? 'sg') === 'pl';
  if (gender === 'f') return pl ? `${FEMININE_FORMS[l]}s` : FEMININE_FORMS[l];
  if (pl) return PLURAL_FORMS[l];
  return next && elisionBefore(next, opts) ? VOWEL_FORMS[l] : l;
}

/** 冠詞接上字：撇號結尾的（l'、de l'）直接接，其他空一格 */
export function joinArticle(article, word) {
  return article.endsWith("'") ? `${article}${word}` : `${article} ${word}`;
}

/* ---------------- 單字卡 ---------------- */

/** 規則的複數：加 s；結尾已經是 s、x、z 的不變（prix、choix、nez）。其他（eau → eaux、journal → journaux）寫在單字卡的 plural */
export function regularPlural(word) {
  const w = String(word);
  return /[sxz]$/i.test(w) ? w : `${w}s`;
}

/** 名詞的複數：單字卡有寫 plural（不規則）就用它，沒寫就是規則的複數 */
export function pluralOf(item) {
  return item.plural ?? regularPlural(item.lemma);
}

/**
 * 單字卡上的名詞加冠詞：「le café」「l'eau」「la plage」「le héros」「les cafés」「un étudiant」「l'étudiante」。
 * opts.definite（預設 true）、opts.number（'sg'、'pl'）、opts.feminine（人的陰性形 fem：étudiant → l'étudiante）。
 * 不是名詞、沒寫陰陽性、要陰性形但卡片沒有 fem 時回傳 null。
 */
export function nounWithArticle(item, opts = {}) {
  if (!item || item.pos !== 'noun' || (item.gender !== 'm' && item.gender !== 'f')) return null;
  const feminine = !!opts.feminine;
  if (feminine && !item.fem) return null;
  const number = opts.number ?? 'sg';
  const gender = feminine ? 'f' : item.gender;
  const base = feminine ? item.fem : item.lemma;
  const word = number === 'pl' ? (feminine ? regularPlural(base) : pluralOf(item)) : base;
  const o = { number, hAspire: item.h_aspire === true };
  const article = opts.definite === false ? indefiniteArticle(gender, o) : definiteArticle(gender, word, o);
  return joinArticle(article, word);
}

/** 稱呼（monsieur、madame、mademoiselle）：Bonjour, madame 不加冠詞，單字卡上不顯示推導的冠詞（la madame 不自然） */
export const TITLES = new Set((ELISION.titles ?? []).map(wordKey));

/**
 * 單字卡背面、單字牌組顯示的「冠詞＋名詞」：和 nounWithArticle 一樣，但稱呼（madame、monsieur）不加冠詞，回傳 null。
 */
export function cardWithArticle(item, opts = {}) {
  if (!item || TITLES.has(wordKey(item.lemma))) return null;
  return nounWithArticle(item, opts);
}

/**
 * 由單字卡做出 tools/check-fr.mjs 用的字典：字（小寫）→ [{ id, lemma, pos, gender?, number? }]。
 * 名詞收原形、複數、人的陰性形（fem）與它的複數；陰陽同形的人（élève：fem 和原形一樣）兩種陰陽性都收。
 * 其他詞性收原形（動詞的原形就是不定詞）。同一個字有好幾張卡時都留著（同形不同性：livre 書、livre 磅）。
 */
export function buildLexicon(cards) {
  const lex = new Map();
  const put = (form, entry) => {
    if (!form) return;
    const k = wordKey(form);
    const list = lex.get(k) ?? [];
    if (!list.some((e) => e.id === entry.id && e.gender === entry.gender && e.number === entry.number)) list.push(entry);
    lex.set(k, list);
  };
  for (const c of cards) {
    if (!c || typeof c.lemma !== 'string') continue;
    const base = { id: c.id, lemma: c.lemma, pos: c.pos };
    if (c.pos === 'noun' && (c.gender === 'm' || c.gender === 'f')) {
      const pl = pluralOf(c);
      put(c.lemma, { ...base, gender: c.gender, number: pl === c.lemma ? 'both' : 'sg' });
      if (pl !== c.lemma) put(pl, { ...base, gender: c.gender, number: 'pl' });
      if (c.fem) {
        const fpl = regularPlural(c.fem);
        put(c.fem, { ...base, gender: 'f', number: fpl === c.fem ? 'both' : 'sg' });
        if (fpl !== c.fem) put(fpl, { ...base, gender: 'f', number: 'pl' });
      }
    } else put(c.lemma, base);
  }
  return lex;
}

/* ---------------- 顯示 ---------------- */

/**
 * 畫面上的法文標點空格：? ! ; 前面的空格換成窄的不換行空格（U+202F），: 前面與 « 後面、» 前面換成不換行空格（U+00A0），
 * 標點才不會在行首自己一行。只改顯示：內容檔、比對、判分、語音、tools/check-fr.mjs 讀的都是原文（一般的空格）。
 */
export function displayFr(text) {
  return String(text)
    .replace(/ +([?!;])/g, ' $1')
    .replace(/ +:/g, ' :')
    .replace(/« +/g, '« ')
    .replace(/ +»/g, ' »');
}
