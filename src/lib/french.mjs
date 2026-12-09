/**
 * 法文的冠詞推導、省略、連音與顯示用的標點空格（網站與 tools/check-fr.mjs 共用，所以寫成純 JS；型別在 french.d.mts）。
 *
 * 省略看「緊接的下一個字」，不是看名詞：l'ami、l'hôtel、l'héroïne、le nouvel an、cet homme、mon amie。
 * 母音或 h muet 開頭就省略（h 後面接 y 也是：l'hygiène、l'hypermarché）；h aspiré（le héros、la honte、les haricots、je hume）
 * 與不省略清單（le onze、le oui、le yaourt、le yoga）不省略，清單在 src/data/french-elision.json（h aspiré 的 -er 動詞只寫原形，
 * 變化形在這裡推導）；單字卡的 h_aspire: true 另外算（opts.hAspire）。名詞片語（haricot vert、hockey sur glace）看第一個字。
 * 名詞的陰陽性看單字卡的 gender；同形不同性的字（le livre「書」／la livre「磅」）是兩張卡，各自用自己的 gender。
 */
import ELISION from '../data/french-elision.json' with { type: 'json' };

/** 母音字母（含重音、合字）：y 另外看（y＋母音當子音：le yaourt；y＋子音當母音：l'ypérite、j'y；h＋y 當母音：l'hygiène） */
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

/**
 * -er 動詞的字尾：現在式、未完成過去式、簡單過去式、未來式、條件式、虛擬式、命令式、分詞（je hume、nous humons、il humait、
 * il huma、je humerai、humé、humant）。多推出幾個不存在的字沒關係：只拿來判斷 h aspiré。
 */
const ER_ENDINGS = [
  'er', 'e', 'es', 'ent', 'ons', 'ez', 'ais', 'ait', 'ions', 'iez', 'aient', 'ai', 'as', 'a', 'âmes', 'âtes', 'èrent',
  'asse', 'asses', 'ât', 'assions', 'assiez', 'assent', 'erai', 'eras', 'era', 'erons', 'erez', 'eront',
  'erais', 'erait', 'erions', 'eriez', 'eraient', 'é', 'ée', 'és', 'ées', 'ant',
];

/** -er 動詞的變化形（小寫）：hurler → hurle、hurlons、hurlé…；harceler、haleter 另外有 è 的寫法（je harcèle、il halète） */
export function erVerbForms(infinitive) {
  const inf = wordKey(infinitive);
  if (!inf.endsWith('er')) return [];
  const stem = inf.slice(0, -2);
  const stems = new Set([stem, stem.replace(/e([^aeiouyàâäéèêëîïôöùûüœæ]+)$/, 'è$1')]);
  return [...stems].flatMap((st) => ER_ENDINGS.map((e) => st + e));
}

/** h aspiré 的 -er 動詞（資料檔的 h_aspire_er）推導出來的變化形：je hume、ils hurlent、je harcèle */
export const H_ASPIRE_FORMS = new Set((ELISION.h_aspire_er ?? []).flatMap(erVerbForms));

/** 名詞片語、連字號的字看第一個字：haricot vert → haricot、haut-parleur → haut、hors-d'œuvre → hors */
const firstWord = (w) => w.split(/[\s-]/)[0];

/** 字尾的複數、陰性（haricots、hautes、honteuse）：去掉以後在清單裡也算 */
const SUFFIXES = ['', 's', 'x', 'e', 'es'];
function listed(set, w) {
  for (const cand of new Set([w, firstWord(w)]))
    for (const suf of SUFFIXES) if (cand.endsWith(suf) && cand.length > suf.length && set.has(cand.slice(0, cand.length - suf.length))) return true;
  return false;
}

/**
 * 這個字是不是 h aspiré（不省略、不連音）：資料檔的清單（含 -er 動詞的變化形），或 extra（單字卡標了 h_aspire 的字，小寫）。
 * héros 是 h aspiré（le héros），héroïne 是 h muet（l'héroïne）：清單只列 héros。名詞片語看第一個字（le haricot vert）。
 */
export function isHAspire(word, extra) {
  const w = wordKey(word);
  if (!w.startsWith('h')) return false;
  return H_ASPIRE_FORMS.has(w) || H_ASPIRE_FORMS.has(firstWord(w)) || listed(H_ASPIRE, w) || (!!extra && listed(extra, w));
}

/** opts.hAspire：true（單字卡標了 h_aspire）或一組 h aspiré 的字（Set，小寫） */
const aspire = (w, opts = {}) => (opts.hAspire === true ? true : isHAspire(w, opts.hAspire instanceof Set ? opts.hAspire : undefined));

/**
 * 前面的 le、la、de、je、que、ne、me、si… 要不要省略（l'ami、j'ai、qu'il）、ce 要不要變成 cet、ma 要不要變成 mon：
 * 下一個字是母音或 h muet 開頭就是 true（h 後面接 y 也是：l'hygiène、l'hypermarché、l'hymne）；
 * h aspiré、不省略清單（onze、oui、yaourt、yoga）、y＋母音（yacht）是 false。
 */
export function elisionBefore(word, opts = {}) {
  const w = wordKey(word).replace(/^[^\p{L}]+/u, '');
  if (!w) return false;
  if (listed(NO_ELISION, w)) return false;
  const c0 = w[0];
  if (c0 === 'h') return (isVowel(w[1]) || w[1] === 'y') && !aspire(w, opts);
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
/** 同一組形容詞的陰性單數：une belle amie、une nouvelle voiture */
export const FEMININE_FORMS = { beau: 'belle', nouveau: 'nouvelle', vieux: 'vieille', fou: 'folle', mou: 'molle' };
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

/**
 * 推導不了的複數（不規則的、複合字前半也變的）：字（小寫）→ [一般的複數, 意思不同時另一個也對的複數…]。
 * 單字卡一定要寫 plural（tools/content-schema.mjs 檢查，沒寫時訊息寫出這裡的複數）；推導時也照這裡，卡片漏寫 plural 也不會自己加 s
 * （les yeux，不是 les œils）。ciel：cieux（天、天堂：sous d'autres cieux）、ciels（畫裡的天空、天氣：des ciels gris）；
 * aïeul：aïeux（祖先）、aïeuls（祖父母）。加字要在 tests/french.test.ts 與 docs/content-format.md 一起加。
 */
export const IRREGULAR_PLURALS = {
  œil: ['yeux'],
  ciel: ['cieux', 'ciels'],
  aïeul: ['aïeux', 'aïeuls'],
  bonhomme: ['bonshommes'],
  gentilhomme: ['gentilshommes'],
  monsieur: ['messieurs'],
  madame: ['mesdames'],
  mademoiselle: ['mesdemoiselles'],
  monseigneur: ['messeigneurs', 'nosseigneurs'],
};

/** 推導不了的複數：IRREGULAR_PLURALS 裡的字回傳 [一般的複數, 另一個…]（複本），其他的字回傳 null */
export function irregularPlurals(word) {
  const k = wordKey(word);
  return Object.hasOwn(IRREGULAR_PLURALS, k) ? [...IRREGULAR_PLURALS[k]] : null;
}

/* 複數的例外（照一般文法書的清單）：-eu、-au 加 s 的；-al 加 s 的；-ail 變 -aux 的；-ou 加 x 的 */
const PLURAL_EU_AU_S = new Set(['pneu', 'bleu', 'landau']);
const PLURAL_AL_S = new Set(['bal', 'carnaval', 'festival', 'chacal', 'récital', 'régal']);
const PLURAL_AIL_AUX = new Set(['travail', 'vitrail', 'corail', 'émail', 'bail', 'soupirail', 'vantail']);
const PLURAL_OU_X = new Set(['bijou', 'caillou', 'chou', 'genou', 'hibou', 'joujou', 'pou']);

/**
 * 照法文規則推導的複數（一個字）：
 *   -s、-x、-z 不變（prix、choix、nez）；-eau、-au、-eu、-œu 加 x（gâteaux、tuyaux、jeux、vœux；pneu、bleu、landau 加 s）；
 *   -al 變 -aux（journaux；bal、carnaval、festival、chacal、récital、régal 加 s）；
 *   -ail 加 s（détails；travail、vitrail、corail、émail、bail、soupirail、vantail 變 -aux）；
 *   -ou 加 s（trous；bijou、caillou、chou、genou、hibou、joujou、pou 加 x）；其他加 s。
 * 推導不出來的（IRREGULAR_PLURALS：œil → yeux、ciel → cieux、monsieur → messieurs）回傳清單的複數，不會自己加 s；
 * 這些字的單字卡照樣要寫 plural。
 */
export function regularPlural(word) {
  const w = String(word);
  const k = wordKey(w);
  if (Object.hasOwn(IRREGULAR_PLURALS, k)) return IRREGULAR_PLURALS[k][0];
  if (/[sxz]$/.test(k)) return w;
  if (/(?:au|eu|œu)$/.test(k)) return PLURAL_EU_AU_S.has(k) ? `${w}s` : `${w}x`;
  if (/al$/.test(k)) return PLURAL_AL_S.has(k) ? `${w}s` : `${w.slice(0, -2)}aux`;
  if (/ail$/.test(k)) return PLURAL_AIL_AUX.has(k) ? `${w.slice(0, -3)}aux` : `${w}s`;
  if (/ou$/.test(k)) return PLURAL_OU_X.has(k) ? `${w}x` : `${w}s`;
  return `${w}s`;
}

/**
 * 推導得出複數嗎：名詞片語（pomme de terre → pommes de terre）、有連字號的複合名詞（grand-mère → grands-mères、
 * après-midi 不變）每個字變不變看意思，推導不了，單字卡一定要寫 plural。
 */
export function pluralDerivable(lemma) {
  return !/[\s-]/.test(String(lemma).trim());
}

/**
 * 名詞的複數：只有複數的字（number: "pl"：toilettes）就是原形；單字卡有寫 plural（推導不了的）就用它，
 * 沒寫就照規則推導（推導不了的字照 IRREGULAR_PLURALS：卡片漏寫也是 yeux，不是 œils）
 */
export function pluralOf(item) {
  if (item.number === 'pl') return item.lemma;
  return item.plural ?? regularPlural(item.lemma);
}

/** 陰陽同形的人（un élève、une élève）：fem 和原形一樣 */
export const isEpicene = (item) => typeof item?.fem === 'string' && wordKey(item.fem) === wordKey(item.lemma);

/**
 * 單字卡上的名詞加冠詞：「le café」「l'eau」「la plage」「le héros」「les cafés」「un étudiant」「l'étudiante」。
 * opts.definite（預設 true）、opts.number（'sg'、'pl'）、opts.feminine（人的陰性形 fem：étudiant → l'étudiante）。
 * 只有複數的字（number: "pl"：toilettes、gens、États-Unis）一律是 les、des。
 * h_aspire 是原形的：陰性形自己判斷（le héros、l'héroïne），陰陽同形的人照原形。
 * 不是名詞、沒寫陰陽性、要陰性形但卡片沒有 fem 時回傳 null。
 */
export function nounWithArticle(item, opts = {}) {
  if (!item || item.pos !== 'noun' || (item.gender !== 'm' && item.gender !== 'f')) return null;
  const feminine = !!opts.feminine;
  if (feminine && !item.fem) return null;
  const pluralOnly = item.number === 'pl';
  const number = pluralOnly ? 'pl' : opts.number ?? 'sg';
  const gender = feminine ? 'f' : item.gender;
  const base = feminine ? item.fem : item.lemma;
  const word = number === 'pl' && !pluralOnly ? (feminine ? regularPlural(base) : pluralOf(item)) : base;
  const o = { number, hAspire: item.h_aspire === true && (!feminine || isEpicene(item)) };
  const article = opts.definite === false ? indefiniteArticle(gender, o) : definiteArticle(gender, word, o);
  return joinArticle(article, word);
}

/** 稱呼（monsieur、madame、mademoiselle）：Bonjour, madame 不加冠詞，單字卡上不顯示推導的冠詞（la madame 不自然） */
export const TITLES = new Set((ELISION.titles ?? []).map(wordKey));

/**
 * 語言名（小寫的名詞：le français「法文」、l'anglais「英文」）：當成語言的名字用，冠詞看句子（Je parle français 常不加、
 * Le français est facile. 要加），也不說 un français（「一個法國人」是大寫的 un Français）。
 * 單字卡要寫 proper: true（tools/content-schema.mjs 檢查），冠詞練習不出、單字卡背面不加推導的冠詞。
 */
export const LANGUAGE_NAMES = new Set(
  ['français', 'anglais', 'allemand', 'espagnol', 'italien', 'portugais', 'néerlandais', 'russe', 'arabe', 'chinois', 'japonais', 'coréen', 'vietnamien', 'thaï'].map(wordKey),
);

/** 大寫開頭的字（國名、城市：France、Taïwan、Paris、États-Unis） */
export const isCapitalized = (word) => /^\p{Lu}/u.test(String(word ?? '').trim());

/**
 * 專有名詞：單字卡寫了 proper: true，或原形大寫開頭（國名、城市）、是語言名（漏寫 proper 時也算，內容檢查另外要求寫）。
 * 冠詞練習不出這些字（des États-Unis、à la France、le Taïwan、un français 都不對；國名的冠詞與 en、au、aux 之後的課另外教），
 * 單字卡背面也不加推導的冠詞。
 */
export function isProperNoun(item) {
  if (!item || typeof item.lemma !== 'string') return false;
  return item.proper === true || isCapitalized(item.lemma) || LANGUAGE_NAMES.has(wordKey(item.lemma));
}

/**
 * 單字卡背面、單字牌組顯示的「冠詞＋名詞」：和 nounWithArticle 一樣，但稱呼（madame、monsieur）與專有名詞（France、Taïwan、
 * les États-Unis、le français 這種語言名）不加推導的冠詞，回傳 null。
 */
export function cardWithArticle(item, opts = {}) {
  if (!item || TITLES.has(wordKey(item.lemma)) || isProperNoun(item)) return null;
  return nounWithArticle(item, opts);
}

/**
 * 由單字卡做出 tools/check-fr.mjs 用的字典：字（小寫）→ [{ id, lemma, pos, gender?, number? }]。
 * 名詞收原形、複數、人的陰性形（fem）與它的複數；陰陽同形的人（élève：fem 和原形一樣）兩種陰陽性都收；
 * 只有複數的字（toilettes）收成複數。其他詞性收原形（動詞的原形就是不定詞）。
 * 同一個字有好幾張卡時都留著（同形不同性：livre 書、livre 磅）。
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
    if (c.pos === 'noun' && (c.gender === 'm' || c.gender === 'f') && c.number === 'pl') put(c.lemma, { ...base, gender: c.gender, number: 'pl' });
    else if (c.pos === 'noun' && (c.gender === 'm' || c.gender === 'f')) {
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
