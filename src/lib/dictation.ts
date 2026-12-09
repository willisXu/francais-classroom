/**
 * 聽寫（#/dictation）：題目從學過的課（一課都沒上就用第一課）的會話與例句取句子（出題的條件在 src/lib/dictation-source.mjs，
 * 和內容檢查共用）；判分分三級（gradeDictation）：
 *   對（ok）       完全一樣（多的空白、不換行空格不算；撇號寫 ’ ‘ ʼ ＇ 和 ' 一樣：iPhone 的智慧型標點打出來的是 ’；
 *                  破折號 — – 聽不出來，不算）。1990 新拼法也算對，只往一個方向：題目的 î、û 寫成 i、u（plait、connaitre、
 *                  boite、gout、maitre、diner、ile、huitre、chaine）、-é-er 動詞未來式與條件式的 é 寫成 è（préfèrerais、cèderai），
 *                  和 src/data/accent-pairs.json 的 respell 列的（évènement、ognon、weekend）；題目沒有、自己多加的長音符（pû）不算
 *   差一點（near） 只差重音記號、ç 的尾巴、撇號寫成 ` 或 ´、標點前的空格、大小寫、句中與句尾的標點、œ 寫成 oe、連字號；
 *                  大寫字母漏了重音（A demain、Ecoute：大寫也要寫重音）也是差一點
 *   錯（wrong）    拼錯字、漏寫或多寫字、省略的字少了撇號（jaime、j aime）；拿掉重音就變成另一個字的詞對
 *                  （accent-pairs.json 的 pairs：a／à、ou／où、sale／salé…，複數形 pâtes／pâtés 也算）；-er 動詞字尾的 e／é 寫錯
 *                  （parle／parlé、aime／aimé：é 要念 [e]、e 不念，換了是另一個時態）；加上或拿掉長音符就是另一個字的（dû、sûr、mûr、crû：
 *                  1990 新拼法只在陽性單數保留，sûre、mûrs 寫成 sure、murs 是新拼法，算對）；
 *                  拿掉連字號意思就變了的詞（accent-pairs.json 的 hyphen：peut-être）。動詞以外的字尾 é 漏了重音（cafe）只差重音記號
 * -er 動詞是單字卡裡的（沒給的時候用全部單字卡的 -er 動詞：cardErVerbs）。
 * 題目可以附 accept（念法一樣的另一種寫法：Il parle／Ils parlent），寫成那一種也照同樣三級判分（取最好的一個）；
 * 一句有兩處 il parle 這種地方時，只換其中一處的寫法也算（partialSwaps）。
 * 答完用 dictationFixes 寫出哪裡不同（顏色以外也看得出來），acceptNotes 決定怎麼提 accept（錯的時候不說「也算對」）。
 */
import { DECKS } from '../data/content';
import type { Lesson, LessonMeta } from '../data/types';
import { dictationCandidate, partialSwaps, sameSentence, sameSoundAlternative } from './dictation-source.mjs';

export { MAX_LETTERS } from './dictation-source.mjs';

export interface DictationItem {
  /** 要寫出來的句子（畫面上答完才顯示） */
  fr: string;
  zh: string;
  /** 語音要念的文字（和 fr 不同時） */
  say?: string;
  /** 念法一樣、也算對的寫法（內容的 accept） */
  accept?: string[];
  lesson: number;
}

/** 一輪幾句 */
export const ROUND_SIZE = 5;

/** 要聽寫的課：上過的課；一課都還沒上就用第一課（照課次排） */
export function dictationLessons(done: Record<string, number | undefined>, metas: Pick<LessonMeta, 'id'>[]): number[] {
  const ids = metas.map((m) => m.id).sort((a, b) => a - b);
  const learned = ids.filter((id) => done[id] !== undefined);
  return learned.length ? learned : ids.slice(0, 1);
}

/** 只差標點、大小寫、空白的句子算同一句（不重複出題） */
const sentenceKey = (s: string) =>
  s
    .normalize('NFC')
    .toLowerCase()
    .replace(/[’‘ʼ＇]/g, "'")
    .replace(/[^\p{L}\p{N}' ]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** 從課文取句子：會話的每一行、例句；太長、有數字或縮寫的（dictationCandidate）、重複的不出。say 和 fr 不同才留、accept 有寫才留 */
export function dictationSentences(lessons: Pick<Lesson, 'id' | 'sections'>[]): DictationItem[] {
  const out: DictationItem[] = [];
  const seen = new Set<string>();
  const add = (line: { fr: string; zh: string; say?: string; accept?: string[] }, lesson: number) => {
    if (!dictationCandidate(line.fr)) return;
    const key = sentenceKey(line.fr);
    if (seen.has(key)) return;
    seen.add(key);
    out.push({
      fr: line.fr,
      zh: line.zh,
      ...(line.say && line.say !== line.fr ? { say: line.say } : {}),
      ...(line.accept?.length ? { accept: [...line.accept] } : {}),
      lesson,
    });
  };
  for (const lesson of lessons)
    for (const section of lesson.sections)
      for (const block of section.blocks) {
        if (block.type === 'dialog') for (const l of block.lines) add(l, lesson.id);
        else if (block.type === 'examples') for (const e of block.items) add(e, lesson.id);
      }
  return out;
}

/** 這一輪的句子：打亂後取前幾句（rand 可以換成固定的，測試用） */
export function pickRound<T>(pool: T[], n = ROUND_SIZE, rand: () => number = Math.random): T[] {
  const a = [...pool];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, Math.min(n, a.length));
}

/* ---------------- 判分 ---------------- */

export type Verdict = 'ok' | 'near' | 'wrong';
/** 差一點的原因：重音、大寫字母漏了重音（A demain）、ç 的尾巴、大小寫、撇號寫成 ` 或 ´、œ 寫成 oe */
export type NearReason = 'accent' | 'capital-accent' | 'cedilla' | 'case' | 'apostrophe' | 'oe';
/** 錯的原因：詞對裡的另一個字（a／à）、-er 動詞字尾的 e／é、省略的字少了撇號（j aime）、拿掉連字號意思就變了（peut-être）、別的字 */
export type WrongReason = 'pair' | 'final-e' | 'apostrophe-missing' | 'hyphen-word' | 'word';
/** 字和字中間（標點、空格、連字號）不一樣的地方：空格、句中的標點、句尾的標點、連字號 */
export type MarkKind = 'space' | 'punct' | 'final-punct' | 'hyphen';

export interface DictationWord {
  /** 使用者寫的字（漏寫時是空字串） */
  text: string;
  /** 正確的字（多寫時是空字串） */
  expected: string;
  status: Verdict | 'missing' | 'extra';
  reasons?: NearReason[];
  why?: WrongReason;
  /** 寫的是 1990 新拼法（plait、connaitre、préfèrerais）：算對，答完說明一下 */
  rectified?: boolean;
  /** 說明用的意思（拿掉連字號意思就變了的詞：peut-être 的「也許」） */
  note?: string;
}

export interface DictationMark {
  kind: MarkKind;
  /** 使用者寫的（字中間的標點與空格） */
  text: string;
  expected: string;
  /** 前後的字（說明用；句首、句尾是空字串） */
  before: string;
  after: string;
  /** 使用者寫的前後的字 */
  typedBefore: string;
  typedAfter: string;
}

export interface DictationResult {
  verdict: Verdict;
  words: DictationWord[];
  marks: DictationMark[];
  /** 拿來比的那一句（題目的句子，或 accept 裡的一種寫法） */
  target: string;
  /** 比對到的是 accept 裡的寫法（念法一樣的另一種寫法） */
  alternative: boolean;
  /** 寫的是 accept-pairs.json 的 respell 列的 1990 新拼法（weekend）：算對，答完說明 */
  respelled: { typed: string; standard: string }[];
}

/** 詞對（src/data/accent-pairs.json 的 pairs） */
export interface AccentPair {
  words: string[];
  zh: string[];
}

const OTHER_APOS = /[’‘ʼ＇`´]/g;
const apos = (w: string) => w.replace(OTHER_APOS, "'");
/** 撇號寫成反引號 ` 或 ´（不是撇號）：差一點。’ ‘ ʼ ＇ 和 ' 一樣算對（iPhone 的智慧型標點打出來的是 ’） */
const NOT_APOS = /[`´]/;
const noMarks = (w: string) => w.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC');
const lig = (w: string) => w.replace(/œ/g, 'oe').replace(/Œ/g, 'OE').replace(/æ/g, 'ae').replace(/Æ/g, 'AE');
/** i、u 上面的長音符拿掉（plaît → plait、goût → gout）：比對兩個字是不是只差長音符 */
const rect = (w: string) => w.replace(/î/g, 'i').replace(/û/g, 'u').replace(/Î/g, 'I').replace(/Û/g, 'U');
/**
 * 1990 新拼法也保留長音符的字（拿掉會變成另一個字）：陽性單數的 dû、mûr、sûr（只有陽性單數：due、mure、sures 沒有長音符，
 * 傳統拼法的 sûre、mûrs 寫成 sure、murs 是新拼法，算對）、jeûne、croître 的 croît、crû，和簡單過去式、虛擬式未完成過去式
 */
const KEEP_CIRCUMFLEX = /^(?:dû|mûr|sûr|jeûn\p{L}*|croît|crûe?s?|[fedps]ût|plût|vînt|tînt)$|(?:îmes|îtes|ûmes|ûtes)$/u;
/** -é-er 動詞的未來式、條件式（préférerais、céderai）：1990 新拼法寫 è（préfèrerais、cèderai） */
const FUTURE_E = /é(?=[bcçdfghjklmnpqrstvwxz]+er(?:ai|as|a|ons|ez|ont|ais|ait|ions|iez|aient)$)/u;

/**
 * 題目的字（a）換成使用者寫的 1990 新拼法（b），只換題目是傳統拼法、使用者寫新拼法的地方（a、b 都是小寫）：
 * î、û 寫成 i、u（plaît → plait），-é-er 動詞未來式、條件式的 é 寫成 è（préférerais → préfèrerais）。
 * 只往這個方向：題目沒有長音符、自己多加的（pu 寫成 pû、Il 寫成 Îl）不換，照一般的重音判斷。
 */
function rectifiedTarget(a: string, b: string): string {
  const x = [...a];
  const y = [...b];
  if (x.length !== y.length) return a;
  const m = FUTURE_E.exec(a);
  const future = m ? [...a.slice(0, m.index)].length : -1;
  return x.map((c, k) => ((c === 'î' && y[k] === 'i') || (c === 'û' && y[k] === 'u') || (k === future && y[k] === 'è') ? y[k] : c)).join('');
}

/** 只差大寫字母上的重音（À 寫成 A、É 寫成 E；Ç 照 ç 的說明）：第一個字母是大寫、拿掉重音一樣，其他字母完全一樣 */
function capitalAccentOnly(A: string, B: string): boolean {
  const [x = '', ...xs] = [...A];
  const [y = '', ...ys] = [...B];
  return x !== y && x !== 'Ç' && /\p{Lu}/u.test(x) && noMarks(x) === y && xs.join('') === ys.join('');
}

const pairIndex = (pairs: AccentPair[], w: string) => pairs.findIndex((p) => p.words.includes(w));
/** 複數形的單數（pâtés → pâté）：詞對只列單數 */
const singular = (w: string) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : '');
/** 兩個字是同一組詞對裡的不同字（a／à、sale／salé）；複數形也算（pâtes／pâtés、côtes／côtés） */
function samePair(pairs: AccentPair[], a: string, b: string): boolean {
  const i = pairIndex(pairs, a);
  if (i >= 0 && i === pairIndex(pairs, b)) return true;
  const [x, y] = [singular(a), singular(b)];
  const j = x && y ? pairIndex(pairs, x) : -1;
  return j >= 0 && j === pairIndex(pairs, y);
}

/** 對齊用的字：小寫、拿掉重音與合字、字尾的撇號（l' 和 l、à 和 a 對得起來，再由 gradeWord 判對錯） */
const alignKey = (w: string) => noMarks(lig(apos(w).toLowerCase())).replace(/'$/, '');

/** 切成字與字中間的部分：l'ami → l'、ami（撇號跟著前面的字）；Est-ce → Est、ce（中間是 -）。ʼ（U+02BC）算字母，這裡當撇號 */
const WORD = /(?:(?!ʼ)[\p{L}\p{N}])+[’‘ʼ＇`´']?/gu;
function tokenize(text: string): { words: string[]; seps: string[] } {
  const s = text
    .normalize('NFC')
    .replace(/[\s  ]+/g, ' ')
    .trim();
  const words: string[] = [];
  const seps: string[] = [];
  let last = 0;
  for (const m of s.matchAll(WORD)) {
    seps.push(s.slice(last, m.index));
    words.push(m[0]);
    last = m.index + m[0].length;
  }
  seps.push(s.slice(last));
  return { words, seps };
}

/**
 * -er 動詞的不定詞（parler、s'appeler 的 appeler）：判斷字尾 e／é 寫錯是不是改了時態（parle／parlé）。
 * 網站用全部單字卡的 -er 動詞（cardErVerbs）；只在這些動詞算錯，其他字尾 é 漏了重音的字（cafe）只差重音記號。
 */
export function erVerbsOf(items: { lemma: string; pos: string; verb?: { class: string } }[]): Set<string> {
  return new Set(items.filter((it) => it.pos === 'verb' && it.verb?.class === 'er').map((it) => it.lemma.toLowerCase().replace(/^(?:s'|se )/, '')));
}

let cardVerbs: ReadonlySet<string> | null = null;
/** 全部單字卡的 -er 動詞：gradeDictation、gradeWord 沒給 verbs 時用（網站的聽寫也是這一份） */
export function cardErVerbs(): ReadonlySet<string> {
  return (cardVerbs ??= erVerbsOf(DECKS.flatMap((d) => d.items)));
}

/** 一個字的判分（t 是正確的字、u 是使用者寫的字）；verbs 見 erVerbsOf（沒給時用全部單字卡的 -er 動詞） */
export function gradeWord(t: string, u: string, pairs: AccentPair[] = [], verbs: ReadonlySet<string> = cardErVerbs()): Omit<DictationWord, 'text' | 'expected'> {
  if (t === u) return { status: 'ok' };
  const reasons: NearReason[] = [];
  // 撇號：’ ‘ ʼ ＇ 和 ' 一樣（iPhone 的智慧型標點打出來的是 ’）；寫成反引號 ` 或 ´ 才算寫法不同
  if (NOT_APOS.test(t) || NOT_APOS.test(u)) reasons.push('apostrophe');
  const A = apos(t);
  const B = apos(u);
  if (A === B) return reasons.length ? { status: 'near', reasons } : { status: 'ok' };
  // 省略的字少了撇號（j aime）、不該省略的地方寫了撇號（le 寫成 l'）：錯
  if (A.endsWith("'") !== B.endsWith("'")) return { status: 'wrong', why: A.endsWith("'") ? 'apostrophe-missing' : 'word' };
  const a = A.toLowerCase();
  const b = B.toLowerCase();
  // 大寫字母只差重音（A demain、Ecoute）：法國的寫法大寫也要寫重音，算差一點，不當成寫了另一個字
  const capital = capitalAccentOnly(A, B);
  // 題目的 î、û 寫成 i、u 的 1990 新拼法（mûrs → murs、sûres → sures）：不是寫成詞對的另一個字（mur／mûr 的複數形）；
  // 陽性單數的 mûr、sûr、dû 在 KEEP_CIRCUMFLEX 裡，照樣是詞對
  const respelled = a !== b && rect(a) === b && !KEEP_CIRCUMFLEX.test(a);
  if (a !== b && !respelled && samePair(pairs, a, b)) return capital ? { status: 'near', reasons: [...reasons, 'capital-accent'] } : { status: 'wrong', why: 'pair' };
  if (noMarks(lig(a)) !== noMarks(lig(b))) return { status: 'wrong', why: 'word' };
  // 只差 i、u 上的長音符、加上或拿掉就是另一個字的（dû、sûr、mûr、crû）：錯
  if (a !== b && rect(a) === rect(b) && (KEEP_CIRCUMFLEX.test(a) || KEEP_CIRCUMFLEX.test(b))) return { status: 'wrong', why: 'pair' };
  // 1990 新拼法：題目的 î、û 寫成 i、u，-é-er 動詞未來式、條件式的 é 寫成 è，算對（只往這個方向）
  const ra = rectifiedTarget(a, b);
  const rb = b;
  // -er 動詞字尾的 e／é：é 要念、e 不念，換了是另一個時態（parle／parlé、aime／aimé）
  const fa = /(é|e)s?$/.exec(ra);
  const fb = /(é|e)s?$/.exec(rb);
  if (fa && fb && fa[1] !== fb[1]) {
    const verb = [ra.slice(0, fa.index), rb.slice(0, fb.index)].some((stem) => verbs.has(`${stem}er`) || verbs.has(`${stem.replace(/è(?=[^aeiouy]+$)/u, 'e')}er`) || verbs.has(`${stem.replace(/è(?=[^aeiouy]+$)/u, 'é')}er`));
    if (verb) return { status: 'wrong', why: 'final-e' };
  }
  const rectified = ra !== a;
  const noCedilla = (x: string) => x.replace(/ç/g, 'c');
  if (lig(noCedilla(ra)) !== lig(noCedilla(rb))) reasons.push(capital ? 'capital-accent' : 'accent');
  if (ra.replace(/[^cç]/g, '') !== rb.replace(/[^cç]/g, '')) reasons.push('cedilla');
  if (/[œæ]/u.test(ra) !== /[œæ]/u.test(rb)) reasons.push('oe');
  if (noMarks(lig(A)) !== noMarks(lig(B))) reasons.push('case');
  const uniq = [...new Set(reasons)];
  if (!uniq.length) return rectified ? { status: 'ok', rectified: true } : { status: 'ok' };
  return { status: 'near', reasons: uniq, ...(rectified ? { rectified: true } : {}) };
}

/** 破折號聽不出來：— – 和單獨成詞的 -（前後是空白或句子的頭尾）判分時拿掉（第 1 課的「— Oui.」寫不寫都對） */
const noDash = (s: string) => s.replace(/[—–]/g, ' ').replace(/(^|\s)-+(?=\s|$)/g, '$1');

/** 字中間的部分比對用的寫法：空白一個、… 和 ... 一樣 */
const canonSep = (s: string) => s.replace(/\s+/g, ' ').replace(/\.\.\./g, '…');

/** 兩個字中間不一樣的地方是哪一種：只差空格、句尾的標點、連字號、其他標點；一樣是 null */
function sepDiff(expected: string, typed: string, final: boolean): MarkKind | null {
  const a = canonSep(expected);
  const b = canonSep(typed);
  if (a === b) return null;
  const strip = (x: string) => x.replace(/\s/g, '');
  if (strip(a) === strip(b)) return 'space';
  if (final) return 'final-punct';
  if (strip(a).replace(/-/g, '') === strip(b).replace(/-/g, '') && a.includes('-') !== b.includes('-')) return 'hyphen';
  return 'punct';
}

const RANK: Record<Verdict, number> = { ok: 0, near: 1, wrong: 2 };

/** 判分的選項（gradeDictation） */
export interface GradeOptions {
  /** 念法一樣、也算對的寫法（題目的 accept） */
  accept?: string[];
  /** 拿掉重音會變成另一個字的詞對（accent-pairs.json 的 pairs） */
  pairs?: AccentPair[];
  /** 單字卡的 -er 動詞（erVerbsOf）：字尾 e／é 判錯、只換一處的寫法；沒給時用全部單字卡的（cardErVerbs） */
  verbs?: ReadonlySet<string>;
  /** 1990 新拼法（寫的 → 傳統拼法；accent-pairs.json 的 respell.words） */
  respell?: Record<string, string>;
  /** 拿掉連字號意思就變了的詞 → 意思（accent-pairs.json 的 hyphen.words） */
  hyphen?: Record<string, string>;
}

type OneResult = Omit<DictationResult, 'target' | 'alternative' | 'respelled'>;

/** 和一句比（不含 accept） */
function gradeOne(target: string, typed: string, opts: GradeOptions): OneResult {
  const pairs = opts.pairs ?? [];
  const verbs = opts.verbs ?? cardErVerbs();
  const T = tokenize(noDash(target));
  const U = tokenize(noDash(typed));
  const tk = T.words.map(alignKey);
  const uk = U.words.map(alignKey);
  // 最長共同子序列（句子很短，直接用表）
  const L = Array.from({ length: tk.length + 1 }, () => new Array<number>(uk.length + 1).fill(0));
  for (let i = tk.length - 1; i >= 0; i--)
    for (let j = uk.length - 1; j >= 0; j--) L[i][j] = tk[i] === uk[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const words: DictationWord[] = [];
  /** 一對一對得起來、沒寫錯的字：[正確的第幾個字, 寫的第幾個字]（比字中間的標點用） */
  const paired: [number, number][] = [];
  let i = 0;
  let j = 0;
  while (i < tk.length || j < uk.length) {
    if (i < tk.length && j < uk.length && tk[i] === uk[j]) {
      const g = gradeWord(T.words[i], U.words[j], pairs, verbs);
      words.push({ text: U.words[j], expected: T.words[i], ...g });
      // 字中間的標點只在前後兩個字都對（或差一點）時比：寫錯的字已經報了
      if (g.status !== 'wrong') paired.push([i, j]);
      i++;
      j++;
    } else if (i < tk.length && j < uk.length && L[i + 1][j + 1] === L[i][j] && L[i + 1][j] === L[i][j] && L[i][j + 1] === L[i][j]) {
      // 同一個位置寫成別的字（不是漏寫也不是多寫）
      words.push({ text: U.words[j], expected: T.words[i], status: 'wrong', why: 'word' });
      i++;
      j++;
    } else if (j < uk.length && (i >= tk.length || L[i][j + 1] >= L[i + 1][j])) {
      words.push({ text: U.words[j], expected: '', status: 'extra' });
      j++;
    } else {
      words.push({ text: '', expected: T.words[i], status: 'missing' });
      i++;
    }
  }
  // 字中間的標點與空格：前後兩個字都對得起來才比（漏寫、多寫的地方已經算錯了）
  const marks: DictationMark[] = [];
  const at = new Map(paired);
  const mark = (ti: number, uj: number, final: boolean) => {
    const kind = sepDiff(T.seps[ti], U.seps[uj], final);
    if (kind)
      marks.push({
        kind,
        text: U.seps[uj],
        expected: T.seps[ti],
        before: T.words[ti - 1] ?? '',
        after: T.words[ti] ?? '',
        typedBefore: U.words[uj - 1] ?? '',
        typedAfter: U.words[uj] ?? '',
      });
  };
  if (T.words.length && U.words.length) {
    if (at.get(0) === 0) mark(0, 0, false);
    for (const [ti, uj] of paired) if (ti > 0 && at.get(ti - 1) === uj - 1) mark(ti, uj, false);
    if (at.get(T.words.length - 1) === U.words.length - 1) mark(T.words.length, U.words.length, true);
  }
  // 拿掉連字號意思就變了的詞（peut-être → peut être）：算錯，不只是差一點
  for (let k = marks.length - 1; k >= 0; k--) {
    const m = marks[k];
    const joined = `${m.before}-${m.after}`.toLowerCase();
    if (m.kind !== 'hyphen' || !opts.hyphen || !Object.hasOwn(opts.hyphen, joined)) continue;
    marks.splice(k, 1);
    words.push({ text: `${m.typedBefore}${m.text}${m.typedAfter}`, expected: `${m.before}${m.expected}${m.after}`, status: 'wrong', why: 'hyphen-word', note: opts.hyphen[joined] });
  }
  const verdict: Verdict = !T.words.length
    ? 'wrong'
    : words.some((w) => w.status === 'wrong' || w.status === 'missing' || w.status === 'extra')
      ? 'wrong'
      : words.some((w) => w.status === 'near') || marks.length
        ? 'near'
        : 'ok';
  return { verdict, words, marks };
}

/** 這個結果有幾個地方不一樣（同一級時挑差最少的一句） */
const problems = (r: OneResult) => r.words.filter((w) => w.status !== 'ok').length + r.marks.length;

/** 1990 新拼法（weekend、ognon）換成課文的傳統拼法再比（只換句子裡真的有的字），換了哪些記下來說明 */
function respellTyped(typed: string, target: string, map: Record<string, string> = {}): { text: string; respelled: { typed: string; standard: string }[] } {
  const respelled: { typed: string; standard: string }[] = [];
  const want = target.normalize('NFC').toLowerCase();
  const text = typed.normalize('NFC').replace(/[\p{L}-]+/gu, (w) => {
    const std = map[w.toLowerCase()];
    if (!std || !new RegExp(`(?<![\\p{L}])${std}(?![\\p{L}])`, 'u').test(want)) return w;
    respelled.push({ typed: w, standard: std });
    return /^\p{Lu}/u.test(w) ? std[0].toUpperCase() + std.slice(1) : std;
  });
  return { text, respelled };
}

/**
 * 聽寫判分：和題目的句子比，有 accept（念法一樣的另一種寫法）時也比，取最好的一個（對 > 差一點 > 錯，同一級取差最少的）。
 * pairs：拿掉重音會變成另一個字的詞對（src/data/accent-pairs.json）；verbs：單字卡的 -er 動詞（erVerbsOf，字尾 e／é 用；
 * 沒給時用全部單字卡的 cardErVerbs，不從嚴）。
 */
export function gradeDictation(target: string, typed: string, opts: GradeOptions = {}): DictationResult {
  const accept = opts.accept ?? [];
  const verbSet = opts.verbs ?? cardErVerbs();
  const o = { ...opts, verbs: verbSet };
  // 一句有兩處 il parle 這種地方、accept 寫的是全部都換的那一句：只換一處的寫法也算對
  const verbs = [...verbSet];
  const full = verbs.length ? sameSoundAlternative(target, verbs) : null;
  const partial = full && accept.some((a) => sameSentence(a, full)) ? partialSwaps(target, verbs) : [];
  let best: DictationResult | null = null;
  for (const [k, t] of [target, ...accept, ...partial].entries()) {
    const { text, respelled } = respellTyped(typed, t, opts.respell);
    const r = { ...gradeOne(t, text, o), target: t, alternative: k > 0, respelled };
    if (!best || RANK[r.verdict] < RANK[best.verdict] || (RANK[r.verdict] === RANK[best.verdict] && problems(r) < problems(best))) best = r;
  }
  return best!;
}

/* ---------------- 說明 ---------------- */

const NEAR_TEXT: Record<NearReason, string> = {
  accent: '只差重音記號',
  'capital-accent': '大寫也要寫重音',
  cedilla: 'c 在 a、o、u 前面要寫成 ç 才念 s',
  case: '大小寫',
  apostrophe: "撇號要寫 ' 或 ’，不是 ` 或 ´",
  oe: 'o 和 e 要連寫成 œ',
};

/** 詞對裡這個字的意思（複數形照單數：pâtés → pâté） */
function pairGloss(pairs: AccentPair[], word: string): string | undefined {
  const w = apos(word).toLowerCase();
  for (const x of [w, singular(w)]) {
    if (!x) continue;
    for (const p of pairs) {
      const k = p.words.indexOf(x);
      if (k >= 0) return p.zh[k];
    }
  }
  return undefined;
}

/** 標點與空格不一樣的地方：說明是哪一種 */
function markText(m: DictationMark): string {
  const typed = `${m.typedBefore}${m.text}${m.typedAfter}`.trim();
  const want = `${m.before}${m.expected}${m.after}`.trim();
  if (m.kind === 'final-punct') {
    const e = m.expected.trim();
    const t = m.text.trim();
    if (!e) return `句尾多了「${t}」（句尾標點）`;
    return t ? `句尾的「${t}」→「${e}」（句尾標點）` : `句尾少了「${e}」（句尾標點）`;
  }
  if (m.kind === 'hyphen') return `「${typed}」→「${want}」（連字號）`;
  if (m.kind === 'punct') return `「${typed}」→「${want}」（標點）`;
  // 只差空格：說明是哪一種
  const why = / [?!:;»]/.test(m.expected) && !/ [?!:;»]/.test(m.text)
    ? '? ! : ; 前面要空一格'
    : /' /.test(`${m.typedBefore}${m.text}`) && !/ /.test(m.expected)
      ? '撇號後面不空格'
      : / [,.]/.test(m.text) && !/ [,.]/.test(m.expected)
        ? '逗號、句號前面不空格'
        : '空格';
  return `「${typed}」→「${want}」（${why}）`;
}

/**
 * 判分結果寫成看得懂的訂正（顏色以外也看得出哪裡錯）。pairs 用來寫出詞對的意思。
 * 例：「tres → très（只差重音記號）」「a → à（a：（他、她）有；à：在、到、往）」「句尾少了「.」（句尾標點）」。
 */
export function dictationFixes(result: Pick<DictationResult, 'words' | 'marks'> & { respelled?: DictationResult['respelled'] }, pairs: AccentPair[] = []): string[] {
  const out: string[] = [];
  const words = result.words;
  for (let k = 0; k < words.length; k++) {
    const w = words[k];
    const next = words[k + 1];
    // 省略的字和下一個字連在一起寫（jaime）：「jaime → j'aime」一行說完
    if (w.status === 'wrong' && w.expected.endsWith("'") && next?.status === 'missing' && alignKey(w.text) === alignKey(w.expected) + alignKey(next.expected)) {
      out.push(`${w.text} → ${w.expected}${next.expected}（少了撇號：省略的字要寫撇號）`);
      k++;
      continue;
    }
    if (w.status === 'near') {
      const why = (w.reasons ?? []).map((r) => NEAR_TEXT[r]).join('、');
      // 大寫字母漏了重音、沒有重音就是另一個字的（A demain）：附上兩個字的意思
      const gu = w.reasons?.includes('capital-accent') ? pairGloss(pairs, w.text) : undefined;
      const gt = gu ? pairGloss(pairs, w.expected) : undefined;
      out.push(gu && gt && gu !== gt ? `${w.text} → ${w.expected}（${why}；${w.text}：${gu}；${w.expected}：${gt}）` : `${w.text} → ${w.expected}（${why}）`);
    }
    else if (w.status === 'wrong' && w.why === 'apostrophe-missing') out.push(`${w.text} → ${w.expected}（少了撇號：省略的字要寫撇號）`);
    else if (w.status === 'wrong' && w.why === 'pair') {
      const gu = pairGloss(pairs, w.text);
      const gt = pairGloss(pairs, w.expected);
      // 大寫的 À、É 也要寫重音（A demain 是另一個字的寫法）
      const cap = /^\p{Lu}/u.test(w.expected) && noMarks(w.expected[0]) !== w.expected[0] ? '大寫也要寫重音；' : '';
      out.push(gu && gt ? `${w.text} → ${w.expected}（${cap}${w.text}：${gu}；${w.expected}：${gt}。重音不能省，省了是另一個字）` : `${w.text} → ${w.expected}（${cap}重音不能省，省了是另一個字）`);
    } else if (w.status === 'wrong' && w.why === 'final-e') out.push(`${w.text} → ${w.expected}（字尾的 é 要念 [e]、e 不念：寫錯就是另一個時態或詞形）`);
    else if (w.status === 'wrong' && w.why === 'hyphen-word') out.push(`${w.text} → ${w.expected}（${w.expected}：${w.note ?? ''}。連字號不能省）`);
    else if (w.status === 'wrong') out.push(`${w.text} → ${w.expected}`);
    else if (w.status === 'missing') out.push(`少寫了 ${w.expected}`);
    else if (w.status === 'extra') out.push(`多寫了 ${w.text}`);
    if (w.rectified) out.push(`${w.text}：1990 年的新拼法，也對（課文用傳統拼法 ${w.expected}）`);
  }
  for (const m of result.marks) out.push(markText(m));
  for (const r of result.respelled ?? []) out.push(`${r.typed}：1990 年的新拼法，也對（課文用傳統拼法 ${r.standard}）`);
  return out;
}

/** 答完怎麼提 accept（念法一樣的另一種寫法），聽寫頁照這個顯示 */
export interface AcceptNotes {
  /** 對、差一點時，使用者寫的是 accept 的哪一種（「你寫的是另一種念法一樣的寫法…也算對」） */
  typed: string | null;
  /** 錯、而且訂正是和 accept 的那一種比的：只說是和哪一種寫法比的（使用者沒寫對，不說「你寫的是」） */
  comparedWith: string | null;
  /** 其他也算對的寫法（錯的時候不列：不說「也算對」） */
  others: string[];
}

/** 答完怎麼提 accept：對、差一點時說寫的是哪一種、列其他也算對的寫法；錯的時候不說「也算對」，也不把沒寫的 accept 說成「你寫的是」 */
export function acceptNotes(result: Pick<DictationResult, 'verdict' | 'alternative' | 'target'>, accept: string[] = []): AcceptNotes {
  if (result.verdict === 'wrong') return { typed: null, comparedWith: result.alternative ? result.target : null, others: [] };
  return { typed: result.alternative ? result.target : null, comparedWith: null, others: accept.filter((a) => a !== result.target) };
}
