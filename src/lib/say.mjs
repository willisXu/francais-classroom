/**
 * 給語音引擎念的文字：網站念法文（src/lib/speech.ts）和 `npm run fra -- say`（tools/fra.mjs）共用同一套，所以寫成純 JS（型別在 say.d.mts）。
 *
 * 縮寫與符號語音引擎念不好（M. 念成字母、14 h 30 的 h 照字母念、€ 不念），念之前一律換成念的樣子（spokenFr）：
 *   M. → Monsieur（M. et Mme Martin 也是）、MM. → Messieurs、Mme → Madame、Mlle → Mademoiselle、Dr → Docteur、n° 5 → numéro cinq
 *   1er → premier、1re → première、2e → deuxième、2nd → second；XXe siècle → vingtième siècle（羅馬數字只在 siècle 這類字前面）
 *   14 h 30、14:30 → quatorze heures trente；8 h → huit heures；1 h → une heure
 *   2,50 €、2 €50 → deux euros cinquante；1 € → un euro；15 % → quinze pour cent；20 °C → vingt degrés；2,5 ° → deux virgule cinq degrés
 * 句子有 say（內容卡寫的念法）時念 say：sayOf 先挑 say，再一樣經過 spokenFr（say 裡不會有縮寫，換了也一樣）。
 * 內容檢查要求有這些縮寫的句子寫 say（tools/check-fr-rules.mjs 的 say-needed，認的縮寫就是這裡的 ABBREVIATION）。
 *
 * 長的文字照標點分段念（speechChunks）：句尾的 . ! ? … 先切，一句還是太長再照 , ; : 切；不在標點以外的地方切，
 * 所以不會切在連音中間（les‿amis、vous‿êtes 一定在同一段）。
 */

const NB = '[\\u00A0\\u202F ]';
/** 整數（千位可以用空格隔開：1 300、2 500） */
const INT = `\\d{1,3}(?:${NB}\\d{3})+(?!\\d)|\\d+`;
const toInt = (s) => Number(String(s).replace(/\D/g, ''));
const rx = (src) => new RegExp(src, 'gu');

/**
 * 羅馬數字的序數只在這些字前面才換（XXe siècle、XVIe arrondissement、Ve République）；
 * 只有一個字母的 C、L 不算（Ce siècle、Le siècle 是「這個世紀」「那個世紀」）
 */
const ROMAN_BEFORE = '(?:siècles?|arrondissements?|République|millénaires?)';
const ROMAN = '(?:[IVX]|[IVXLC]{2,})';

/**
 * 語音引擎念不好的縮寫與符號：M.、MM.、Mme、Mlle、Dr、1er、1re、2e、2nd、XXe siècle、14 h 30、14:30、n°、€、$、£、%、°。
 * 內容檢查（say-needed）用它找「要寫 say 的句子」，spokenFr 把同樣的東西換成念法。
 */
export const ABBREVIATION = rx(
  `(?<![\\p{L}\\d])(?:M\\.(?= *(?:\\p{Lu}|(?:et|ou) +(?:Mmes?|Mlles?)(?![\\p{L}])))|MM\\.|${ROMAN}(?:er|e|ème)(?= +${ROMAN_BEFORE})|Mmes?(?![\\p{L}])|Mlles?(?![\\p{L}])|Dr(?![\\p{L}])|\\d+(?:er|re|ère|e|ème|nd|nde)s?(?![\\p{L}])|\\d{1,2} ?h(?: ?\\d{2})?(?![\\p{L}\\d])|\\d{1,2}:\\d{2}|[nN]°)|[€$£%°]`,
);

/** 有沒有語音引擎念不好的縮寫或符號（聽寫不出這種句子：聽到 Monsieur 要寫 M. 太難） */
export function hasAbbreviation(text) {
  return new RegExp(ABBREVIATION.source, 'u').test(String(text));
}

/* ---------------- 數字 ---------------- */

const UNITS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
const TENS = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];

function below100(n) {
  if (n < 20) return UNITS[n];
  if (n < 70) {
    const t = TENS[Math.floor(n / 10)];
    const u = n % 10;
    return u === 0 ? t : u === 1 ? `${t} et un` : `${t}-${UNITS[u]}`;
  }
  if (n < 80) return n === 71 ? 'soixante et onze' : `soixante-${UNITS[n - 60]}`;
  return n === 80 ? 'quatre-vingts' : `quatre-vingt-${UNITS[n - 80]}`;
}

function below1000(n) {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const rest = r ? below100(r) : '';
  if (!h) return rest;
  const hundreds = h === 1 ? 'cent' : `${UNITS[h]} cent${r ? '' : 's'}`;
  return rest ? `${hundreds} ${rest}` : hundreds;
}

/**
 * 整數的念法（傳統拼法）：vingt et un、soixante et onze、quatre-vingts、quatre-vingt-un、deux cents、deux cent un、
 * deux cent mille（mille 前面的 vingt、cent 不加 s）、deux mille vingt-six。feminine：結尾的 un 念 une（une heure、vingt et une heures）。
 * 0 到 999 999 999 以外的數照原樣回傳。
 */
export function numberFr(n, { feminine = false } = {}) {
  if (!Number.isInteger(n) || n < 0 || n >= 1e9) return String(n);
  let out;
  if (n === 0) out = 'zéro';
  else {
    const millions = Math.floor(n / 1e6);
    const thousands = Math.floor(n / 1000) % 1000;
    const rest = n % 1000;
    const parts = [];
    if (millions) parts.push(millions === 1 ? 'un million' : `${below1000(millions)} millions`);
    if (thousands) parts.push(thousands === 1 ? 'mille' : `${below1000(thousands).replace(/(vingt|cent)s$/, '$1')} mille`);
    if (rest) parts.push(below1000(rest));
    out = parts.join(' ');
  }
  return feminine ? out.replace(/(^|[ -])un$/, '$1une') : out;
}

/** 序數：premier／première、deuxième、cinquième、neuvième、vingt et unième、quatre-vingtième、centième、millième */
export function ordinalFr(n, { feminine = false } = {}) {
  if (n === 1) return feminine ? 'première' : 'premier';
  const w = numberFr(n)
    .replace(/^un million/, 'million')
    .replace(/(vingt|cent|million)s$/, '$1');
  if (/cinq$/.test(w)) return `${w}uième`;
  if (/neuf$/.test(w)) return `${w.slice(0, -1)}vième`;
  if (/e$/.test(w)) return `${w.slice(0, -1)}ième`;
  return `${w}ième`;
}

/** 羅馬數字（I、V、X、L、C）→ 整數；寫法不對時回傳 0 */
function romanToInt(r) {
  const V = { I: 1, V: 5, X: 10, L: 50, C: 100 };
  let n = 0;
  for (let i = 0; i < r.length; i++) {
    const v = V[r[i]];
    const next = V[r[i + 1]] ?? 0;
    n += v < next ? -v : v;
  }
  return n > 0 && n < 400 ? n : 0;
}

/** 小數點後面的數字：前面的 0 一個一個念（2,05 → deux virgule zéro cinq） */
function decimalsFr(digits) {
  const lead = /^0*/.exec(digits)[0].length;
  const rest = digits.slice(lead);
  return [...Array(lead).fill('zéro'), ...(rest ? [numberFr(Number(rest))] : [])].join(' ');
}

/* ---------------- 縮寫與符號 → 念法 ---------------- */

/** 錢：[單數, 複數, 陰性]（une livre、vingt et une livres） */
const CURRENCY = { '€': ['euro', 'euros', false], $: ['dollar', 'dollars', false], '£': ['livre', 'livres', true] };
const ofUnit = (unit) => (/^[aeiouéèêh]/.test(unit) ? `d'${unit}` : `de ${unit}`);

/** 鐘點：8 h → huit heures、1 h 05 → une heure cinq、0 h 30 → zéro heure trente（heure 是陰性：une、vingt et une） */
function clock(h, mm) {
  const hours = `${numberFr(h, { feminine: true })} heure${h > 1 ? 's' : ''}`;
  return mm && Number(mm) ? `${hours} ${numberFr(Number(mm), { feminine: true })}` : hours;
}

const REPLACEMENTS = [
  // 稱呼：後面接大寫開頭的名字才是縮寫（M. Dupont）；句尾的 M. 不動
  [rx(`(?<![\\p{L}\\d])MM\\.(?=${NB}*\\p{Lu})`), () => 'Messieurs'],
  [rx(`(?<![\\p{L}\\d])M\\.(?=${NB}*(?:\\p{Lu}|(?:et|ou)${NB}+(?:Mmes?|Mlles?)(?![\\p{L}])))`), () => 'Monsieur'],
  [rx('(?<![\\p{L}\\d])Mmes(?![\\p{L}])'), () => 'Mesdames'],
  [rx('(?<![\\p{L}\\d])Mme(?![\\p{L}])'), () => 'Madame'],
  [rx('(?<![\\p{L}\\d])Mlles(?![\\p{L}])'), () => 'Mesdemoiselles'],
  [rx('(?<![\\p{L}\\d])Mlle(?![\\p{L}])'), () => 'Mademoiselle'],
  [rx(`(?<![\\p{L}\\d])Dr(?:\\.(?=${NB}+\\p{Lu}))?(?![\\p{L}])`), () => 'Docteur'],
  // 錢：5 €50（口語的寫法）→ cinq euros cinquante
  [
    rx(`(?<![\\p{L}\\d])(${INT})${NB}?([€$£])(\\d{2})(?!\\d)`),
    (_m, int, sym, dec) => {
      const [one, many, fem] = CURRENCY[sym];
      const n = toInt(int);
      return `${numberFr(n, { feminine: fem })} ${n > 1 ? many : one} ${numberFr(Number(dec), { feminine: fem })}`;
    },
  ],
  // 錢：2,50 € → deux euros cinquante；0,50 € → cinquante centimes；1 000 000 € → un million d'euros
  [
    rx(`(?<![\\p{L}\\d])(${INT})(?:,(\\d{1,2}))?${NB}?([€$£])`),
    (_m, int, dec, sym) => {
      const [one, many, fem] = CURRENCY[sym];
      const n = toInt(int);
      const cents = dec ? Number(dec.length === 1 ? `${dec}0` : dec) : 0;
      if (n === 0 && cents && sym === '€') return `${numberFr(cents)} centime${cents > 1 ? 's' : ''}`;
      const words = numberFr(n, { feminine: fem });
      const unit = n > 1 ? many : one;
      const main = /millions?$/.test(words) ? `${words} ${ofUnit(unit)}` : `${words} ${unit}`;
      return cents ? `${main} ${numberFr(cents, { feminine: fem })}` : main;
    },
  ],
  // 百分比：15 % → quinze pour cent；2,5 % → deux virgule cinq pour cent
  [rx(`(?<![\\p{L}\\d])(${INT})(?:,(\\d+))?${NB}?%`), (_m, int, dec) => `${numberFr(toInt(int))}${dec ? ` virgule ${decimalsFr(dec)}` : ''} pour cent`],
  // 溫度、角度：20 °C → vingt degrés；-5 ° → moins cinq degrés；1 ° → un degré；2,5 ° → deux virgule cinq degrés
  [
    rx(`(?<![\\p{L}\\d])(-?)(${INT})(?:,(\\d+))?${NB}?°(?:${NB}?[CF](?![\\p{L}]))?`),
    (_m, minus, int, dec) =>
      `${minus ? 'moins ' : ''}${numberFr(toInt(int))}${dec ? ` virgule ${decimalsFr(dec)}` : ''} degré${toInt(int) > 1 || dec ? 's' : ''}`,
  ],
  // 鐘點：14 h 30、14h30、8 h、14:30
  [rx(`(?<![\\p{L}\\d])(\\d{1,2})${NB}?h(?:${NB}?([0-5]\\d))?(?![\\p{L}\\d])`), (_m, h, mm) => clock(Number(h), mm)],
  [rx('(?<![\\p{L}\\d])(\\d{1,2}):([0-5]\\d)(?!\\d)'), (_m, h, mm) => clock(Number(h), mm)],
  // 編號：n° 5 → numéro cinq
  [rx(`(?<![\\p{L}\\d])[nN]°${NB}*(${INT})`), (_m, int) => `numéro ${numberFr(toInt(int))}`],
  [rx('(?<![\\p{L}\\d])[nN]°'), () => 'numéro'],
  // 序數：1er、1re、1ère、2e、2ème、2nd、2nde、3es
  [
    rx('(?<![\\p{L}\\d])(\\d+)(ère|ème|nde|er|re|nd|e)(s?)(?![\\p{L}])'),
    (_m, num, suf, s) => {
      const n = Number(num);
      const w = suf === 'nd' ? 'second' : suf === 'nde' ? 'seconde' : ordinalFr(n, { feminine: n === 1 && (suf === 're' || suf === 'ère') });
      return `${w}${s}`;
    },
  ],
  // 羅馬數字的序數：XXe siècle → vingtième siècle、Ier arrondissement → premier arrondissement
  [
    rx(`(?<![\\p{L}\\d])(${ROMAN})(er|e|ème)(?=${NB}+${ROMAN_BEFORE})`),
    (m, roman, suf) => {
      const n = romanToInt(roman);
      return n ? (n === 1 && suf === 'er' ? 'premier' : ordinalFr(n)) : m;
    },
  ],
  // 沒有接數字的符號
  [/€/g, () => 'euros'],
  [/\$/g, () => 'dollars'],
  [/£/g, () => 'livres'],
  [/%/g, () => 'pour cent'],
  [/°/g, () => 'degrés'],
];

/**
 * 縮寫與符號換成念的樣子（見檔案開頭的清單）。其他的字、數字照原樣（語音引擎會念 20、2026 這種一般的數字）。
 * M. Dupont arrive à 14 h 30. → Monsieur Dupont arrive à quatorze heures trente.
 */
export function spokenFr(text) {
  let out = String(text);
  for (const [re, fn] of REPLACEMENTS) out = out.replace(re, fn);
  return out;
}

/** 一句要念的文字：有 say（內容卡寫的念法）念 say，沒有就念 fr */
export function sayOf(item) {
  return item.say ?? item.fr;
}

/**
 * 實際念的字：縮寫與符號換成念法（spokenFr）；不換行空格（畫面上 ? ! : ; 前面的 U+202F、U+00A0）當一般空格；
 * 破折號念成停頓（逗號）。
 */
export function speechFor(text) {
  return spokenFr(String(text).replace(/[  ]/g, ' '))
    .replace(/\s*[—–]\s*/g, ', ')
    .trim();
}

/* ---------------- 分段 ---------------- */

/**
 * 長句一次念完，Chrome 的線上語音念到約 15 秒會自己停掉、也不觸發 end：超過這個長度（一般語速 0.9 時的字數）就分開念。
 * 慢速念得久，門檻照語速縮短（見 splitLimit）。
 */
export const SPLIT_OVER = 160;

/** 這個語速下超過幾個字就拆開念：一般語速（0.9）是 SPLIT_OVER；比一般快也不放寬 */
export function splitLimit(rate) {
  return Math.max(40, Math.round((SPLIT_OVER * Math.min(rate, 0.9)) / 0.9));
}

/** 是不是夾在兩個數字中間（2,50、1.300）：小數點和千位符號不切 */
const between = (chars, i) => /\d/.test(chars[i - 1] ?? '') && /\d/.test(chars[i + 1] ?? '');

/** 一句還是太長：照逗號、分號、冒號分成不超過 limit 個字的幾段（數字裡的逗號不切；一段本身就太長的照樣念，不在標點以外的地方切） */
function splitClauses(sentence, limit) {
  const chars = [...sentence];
  const clauses = [];
  let buf = '';
  chars.forEach((c, i) => {
    buf += c;
    if (/[,;:]/.test(c) && !between(chars, i)) {
      clauses.push(buf);
      buf = '';
    }
  });
  if (buf) clauses.push(buf);
  const out = [];
  for (const cl of clauses) {
    const last = out.length - 1;
    if (last >= 0 && (!/[\p{L}\p{N}]/u.test(cl) || out[last].length + cl.length <= limit)) out[last] += cl;
    else out.push(cl);
  }
  return out.map((x) => x.trim()).filter(Boolean);
}

/**
 * 拆成一段一段念：句尾的「. ! ? …」後面切開（數字裡的點不切，例如 1.300）；連在一起的句尾符號、右引號算同一個句尾。
 * 一句本身還是超過門檻的，再照逗號、分號、冒號分開（見 splitClauses）。只在標點切：沒有標點的長句整句念。
 * rate：語速（慢速時門檻比較短）。
 */
export function speechChunks(text, rate = 0.9) {
  const limit = splitLimit(rate);
  if (text.length <= limit) return [text];
  const chars = [...text];
  const out = [];
  let buf = '';
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    buf += c;
    if (/[.!?…]/.test(c) && !between(chars, i)) {
      while (i + 1 < chars.length && /[.!?…»"”)]/.test(chars[i + 1])) buf += chars[++i];
      out.push(buf);
      buf = '';
    }
  }
  if (buf) out.push(buf);
  const merged = [];
  for (const part of out.map((p) => p.trim()).filter(Boolean)) {
    if (merged.length && !/[\p{L}\p{N}]/u.test(part)) merged[merged.length - 1] += part;
    else merged.push(part);
  }
  if (!merged.length) return [text];
  return merged.flatMap((x) => (x.length > limit ? splitClauses(x, limit) : [x]));
}

/** 實際送給語音引擎的每一段（網站的 speak 和 `npm run fra -- say` 都用這個）：先換成念法，再照標點分段 */
export function spokenChunks(text, rate = 0.9) {
  return speechChunks(speechFor(text), rate);
}
