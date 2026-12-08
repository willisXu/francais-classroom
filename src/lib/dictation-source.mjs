/**
 * 聽寫的出題來源與「念法一樣的另一種寫法」：網站的聽寫（src/lib/dictation.ts）和內容檢查（tools/check-fr-rules.mjs 的
 * dictation-accept）共用，所以寫成純 JS（型別在 dictation-source.d.mts）。
 *
 * 聽寫出的句子：課文的會話與例句（範本的做法），有字母、不超過 MAX_LETTERS 個字母、沒有數字（聽到 deux 寫 2 判不了）、
 * 沒有縮寫與符號（聽到 Monsieur 要寫 M. 太難；src/lib/say.mjs 的 ABBREVIATION）。
 *
 * 念法一樣的寫法：il／elle 和 ils／elles 接 -er 動詞的第三人稱（Il parle／Ils parlent、Elle ne mange pas／Elles ne mangent pas、
 * 倒裝的 s'appelle-t-il／s'appellent-ils）聽起來完全一樣，聽寫時兩種都要算對：這種句子內容卡一定要附 accept（另一種寫法），內容檢查會擋。
 * 主詞後面緊接母音或 h muet 開頭的字時，ils、elles 會連音（ils‿aiment、ils‿habitent、ils‿en），念法不一樣，不算；
 * Ils‿ont、Ils sont 這類不是 -er 動詞的、il neige 這種只有非人稱的也不算。geler 只在主詞是 il 時當天氣的非人稱（Il gèle）；
 * elle gèle（她冷得要命）、ils gèlent 照樣算。
 * accept 的寫法只要主詞和動詞都換了就算數，後面要配合的字可以一起改（Elle semble fatiguée → Elles semblent fatiguées）。
 * 還有其他念法一樣的情形（-er 以外的動詞：il voit／ils voient；陰陽性只差不發音的 e：Enchanté／Enchantée），程式不判斷，內容卡自己加 accept、審稿看。
 */
import { liaisonBefore, wordKey } from './french.mjs';
import { hasAbbreviation } from './say.mjs';
import { normalizeText } from './text.mjs';

/** 一句最多幾個字母：太長的句子一次聽不完，聽寫先不出 */
export const MAX_LETTERS = 60;

/** 這一句（會話、例句的 fr）會不會出在聽寫 */
export function dictationCandidate(fr) {
  const s = String(fr ?? '');
  const letters = [...s].filter((c) => /\p{L}/u.test(c)).length;
  return letters > 0 && letters <= MAX_LETTERS && !/\d/.test(s) && !hasAbbreviation(s);
}

/** 主詞的另一個數：il ↔ ils、elle ↔ elles */
const SUBJECT_SWAP = { il: 'ils', ils: 'il', elle: 'elles', elles: 'elle' };
/** 主詞和動詞中間可以有的小字（受詞、反身代名詞、否定的 ne、y、en） */
const CLITICS = new Set(['ne', "n'", 'me', "m'", 'te', "t'", 'se', "s'", 'le', 'la', "l'", 'les', 'lui', 'leur', 'nous', 'vous', 'y', 'en']);
/** 天氣這類只當非人稱 il 用的 -er 動詞（il neige、il tonne）：沒有 ils 的寫法，不用 accept */
const IMPERSONAL = new Set(['neiger', 'grêler', 'bruiner', 'venter', 'tonner']);
/** 主詞是 il 時當天氣的非人稱（Il gèle），其他主詞是一般的動詞（Elle gèle 她冷得要命、Ils gèlent）的 -er 動詞 */
const IMPERSONAL_WITH_IL = new Set(['geler']);
const CONSONANTS = '[^aeiouyàâäéèêëîïôöùûüœæ]+';

/**
 * -er 動詞第三人稱單數、複數念法一樣的寫法：[單數, 複數] 的清單。現在式（虛擬式同形）parle／parlent、
 * 未完成過去式 parlait／parlaient、條件式 parlerait／parleraient；字根的變化（achète、préfère、appelle、jette、paie、
 * commençait、mangeait）也算。多推出幾個不存在的字沒關係：只拿來比對句子裡真的出現的字。
 * aller（il va／ils vont）和只有非人稱的動詞（neiger）回傳空的。
 */
export function erSameSoundForms(infinitive) {
  const inf = wordKey(infinitive).replace(/^(?:s'|se )/, '');
  if (!/^\p{L}+er$/u.test(inf) || inf === 'aller' || IMPERSONAL.has(inf)) return [];
  const stem = inf.slice(0, -2);
  const strong = new Set([stem, stem.replace(new RegExp(`[eé](${CONSONANTS})$`, 'u'), 'è$1')]);
  if (/e[lt]$/.test(stem)) strong.add(stem + stem.slice(-1));
  if (/y$/.test(stem)) strong.add(`${stem.slice(0, -1)}i`);
  const weak = /c$/.test(stem) ? `${stem.slice(0, -1)}ç` : /g$/.test(stem) ? `${stem}e` : stem;
  const futures = new Set([inf, ...[...strong].filter((s) => s !== stem).map((s) => `${s}er`)]);
  const pairs = [...strong].map((s) => [`${s}e`, `${s}ent`]);
  pairs.push([`${weak}ait`, `${weak}aient`]);
  for (const f of futures) pairs.push([`${f}ait`, `${f}aient`]);
  return pairs;
}

/** 照原本的大小寫換字：Il → Ils、ELLE → ELLES */
function sameCase(src, out) {
  if (src.length > 1 && src === src.toUpperCase()) return out.toUpperCase();
  return /^\p{Lu}/u.test(src) ? out[0].toUpperCase() + out.slice(1) : out;
}

/**
 * 一組動詞的念法一樣的變化形：字（小寫）→ { other: 另一個數的寫法, plural: 這個字是不是複數, impersonalIl: 主詞是 il 時是非人稱（geler） }
 */
function formMap(erVerbs) {
  const forms = new Map();
  for (const v of erVerbs ?? []) {
    const impersonalIl = IMPERSONAL_WITH_IL.has(wordKey(v).replace(/^(?:s'|se )/, ''));
    for (const [sg, pl] of erSameSoundForms(v)) {
      forms.set(sg, { other: pl, plural: false, impersonalIl });
      forms.set(pl, { other: sg, plural: true, impersonalIl });
    }
  }
  return forms;
}

/**
 * 這一句裡主詞 il／elle、ils／elles 接念法一樣的 -er 動詞變化的地方。erVerbs：這一句用到的 -er 動詞（不定詞；s'appeler 也可以）。
 * 回傳 [{ index, end, found, swap }]（照位置排）：index～end 是原文的「Il parle」「Elle ne mange」「appelle-t-il」，
 * swap 是另一種寫法「Ils parlent」「Elles ne mangent」「appellent-ils」。
 */
export function sameSoundSpots(text, erVerbs) {
  const s = String(text ?? '');
  const forms = formMap(erVerbs);
  const out = [];
  if (!forms.size) return out;
  // 倒裝：parle-t-il／parlent-ils、parlait-il／parlaient-ils（-t- 只在母音結尾的動詞後面）
  for (const m of s.matchAll(/(?<![\p{L}\-])(\p{L}+)-(?:t-)?(il|elle)(s?)(?![\p{L}])/giu)) {
    const [whole, verb, subject, pl] = m;
    const f = forms.get(wordKey(verb));
    const plural = pl !== '';
    if (!f || f.plural !== plural) continue;
    // 天氣的非人稱 il（gèle-t-il）：沒有複數
    if (f.impersonalIl && !plural && subject.toLowerCase() === 'il') continue;
    const other = sameCase(verb, f.other);
    const swap = plural ? `${other}-${/[aeiouéè]$/u.test(f.other) ? 't-' : ''}${subject}` : `${other}-${subject}s`;
    out.push({ index: m.index, end: m.index + whole.length, found: whole, swap });
  }
  for (const m of s.matchAll(/(?<![\p{L}\-’'])(il|elle)(s?)(?= )|(?<=['’])(il|elle)(s?)(?= )/giu)) {
    const subject = m[0];
    const plural = (m[2] ?? m[4] ?? '') !== '';
    let pos = m.index + subject.length;
    let first = true;
    let verb = null;
    for (let guard = 0; guard < 6; guard++) {
      const t = /^( *)(\p{L}+['’]|\p{L}+)/u.exec(s.slice(pos));
      if (!t) break;
      const word = t[2];
      // 主詞後面緊接母音或 h muet：ils、elles 會連音（ils‿aiment），念法不一樣
      if (first && liaisonBefore(word)) break;
      first = false;
      pos += t[0].length;
      if (CLITICS.has(wordKey(word).replace(/’/g, "'"))) continue;
      const f = forms.get(wordKey(word));
      // 天氣的非人稱 il（Il gèle）：沒有複數
      if (f && f.plural === plural && !(f.impersonalIl && !plural && subject.toLowerCase() === 'il')) verb = { start: pos - word.length, word, other: f.other };
      break;
    }
    if (!verb) continue;
    const end = verb.start + verb.word.length;
    const middle = s.slice(m.index + subject.length, verb.start);
    out.push({
      index: m.index,
      end,
      found: s.slice(m.index, end),
      swap: `${sameCase(subject, SUBJECT_SWAP[subject.toLowerCase()])}${middle}${sameCase(verb.word, verb.other)}`,
    });
  }
  return out.sort((a, b) => a.index - b.index);
}

/** 比對用：小寫、撇號的寫法、空白不算 */
const spotKey = (x) => normalizeText(x);

/**
 * accept 裡有沒有一句把每一處都換成另一個數（主詞和動詞都換了就算；後面要配合的字可以一起改：fatiguée → fatiguées）。
 * 這一句沒有念法一樣的地方時是 true。
 */
export function acceptCovers(text, accept, erVerbs) {
  const spots = sameSoundSpots(text, erVerbs);
  if (!spots.length) return true;
  return (accept ?? []).some((a) => {
    const other = sameSoundSpots(a, erVerbs);
    return other.length === spots.length && other.every((o, i) => spotKey(o.found) === spotKey(spots[i].swap));
  });
}

/**
 * 只換一部分的寫法（Il parle et elle chante. → Ils parlent et elle chante.、Il parle et elles chantent.）：
 * 一句有兩處以上時，每一處各自換或不換的組合（不含原句和全部都換的那一句）。最多算 4 處。
 */
export function partialSwaps(text, erVerbs) {
  const spots = sameSoundSpots(text, erVerbs).slice(0, 4);
  const out = [];
  if (spots.length < 2) return out;
  for (let mask = 1; mask < (1 << spots.length) - 1; mask++) {
    let t = String(text);
    for (let k = spots.length - 1; k >= 0; k--) if (mask & (1 << k)) t = t.slice(0, spots[k].index) + spots[k].swap + t.slice(spots[k].end);
    out.push(t);
  }
  return out;
}

/** 念法一樣的另一種寫法：每一處都換成另一個數（Il parle et elle chante. → Ils parlent et elles chantent.）；沒有這種地方回傳 null */
export function sameSoundAlternative(text, erVerbs) {
  const spots = sameSoundSpots(text, erVerbs);
  if (!spots.length) return null;
  let out = String(text);
  for (const sp of [...spots].sort((a, b) => b.index - a.index)) out = out.slice(0, sp.index) + sp.swap + out.slice(sp.end);
  return out;
}

/** 兩句是不是同一句（accept 比對用）：大小寫、撇號的寫法、多的空白、句尾的標點不算 */
export function sameSentence(a, b) {
  const k = (x) => normalizeText(x).replace(/[\s.!?…]+$/u, '');
  return k(a) === k(b);
}
