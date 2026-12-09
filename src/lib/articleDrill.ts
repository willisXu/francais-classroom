/**
 * 冠詞練習（#/articles）的題目。答案一律由 src/lib/french.mjs 推導（definiteArticle、indefiniteArticle、partitiveArticle、
 * negativeDe、contract），這裡只負責挑名詞、組題目、列出同一組的選項與「為什麼」。
 * 題型：定冠詞（le、la、l'、les）、不定冠詞（un、une、des）、部分冠詞（du、de la、de l'）、否定後的 de（de、d'）、
 * à、de 和定冠詞的縮合（au、aux、du、des；à la、à l'、de la、de l' 不縮合），加上看字尾猜陰陽性
 * （-tion、-té 多半陰性，例外 l'été、le côté；-ment、-age 多半陽性，例外 la plage、la page、l'image）。
 * 名詞：src/data/article-nouns.json 的 A1 常用名詞（程式卡的資料，不進複習），加上課程單字卡的名詞。課程單字卡的稱呼（madame、
 * monsieur）、專有名詞（proper: true 的國名、城市、語言名：des États-Unis、à la France、le Taïwan、un français 都不對）不出；
 * 不可數的（count: "mass"：la farine、la santé）不出 un、une、des、複數與看字尾猜陰陽性（F-05 第一輪審查）。
 * 每一題有固定的 id（kind:單複數:陰陽性:原形）：學習紀錄每一題只記一次、錯題本的鍵是 article:<id>（src/state 的 recordArticleMiss）。
 */
import nounData from '../data/article-nouns.json';
import { DECKS } from '../data/content';
import type { Gender, VocabItem } from '../data/types';
import {
  contract, definiteArticle, elisionBefore, indefiniteArticle, isEpicene, isProperNoun, joinArticle, liaisonBefore, negativeDe, partitiveArticle, pluralOf, TITLES,
  wordKey,
} from './french.mjs';

export type Num = 'sg' | 'pl';
export type Prep = 'à' | 'de';
/** 否定後的 de 題用哪個句子：Il n'y a pas de pain.／Il n'y a pas de gare ici.／Je n'ai pas de stylo. */
export type NegFrame = 'il-y-a' | 'ici' | 'avoir';

/** 練習用的名詞（欄位照單字卡：lemma、gender、zh、plural、number、fem、h_aspire、count；另外有練習用的 partitive、neg、unit） */
export interface ArticleNoun {
  lemma: string;
  gender: Gender;
  zh: string;
  /** 人的陰性形；和原形一樣是陰陽同形（un enfant、une enfant：單數的 un／une、le／la 兩個都對，只出複數） */
  fem?: string;
  /** 推導不了的複數（œil → yeux、名詞片語） */
  plural?: string;
  /** 只有複數的字（toilettes） */
  number?: 'pl';
  h_aspire?: boolean;
  /** 'mass'：不可數（l'eau、de l'argent、la farine；和單字卡同一個欄位），只出單數，不出 un、une、des 與看字尾猜陰陽性 */
  count?: 'mass';
  /** 可以說「一些」（du pain、de l'eau）：出部分冠詞題 */
  partitive?: boolean;
  /** 出否定後的 de 題時用的句子；沒寫就不出 */
  neg?: NegFrame;
  /**
   * 不定冠詞題的中文提示用的量詞（un livre 是一本書、un café 是一杯咖啡、un fromage 是一種起司、une glace 是一份冰淇淋）：
   * 名詞表裡出得了不定冠詞題的字都要寫（tests/article-drill.test.ts 檢查）；課程單字卡的名詞沒有量詞，提示寫「單數、複數」
   */
  unit?: string;
}

export type ArticleKind = 'definite' | 'indefinite' | 'partitive' | 'negation' | 'contraction' | 'gender';

export interface ArticleQuestion {
  /** 同一題的 key（學習紀錄每一題只記一次；錯題本的鍵是 article:<id>） */
  id: string;
  kind: ArticleKind;
  /** 題目（法文，空格寫成 ___） */
  prompt: string;
  /** 題目的中文提示 */
  zh: string;
  options: string[];
  answer: string;
  /** 答完顯示的完整寫法（也拿來念） */
  full: string;
  /** 為什麼 */
  why: string;
}

export const KIND_LABEL: Record<ArticleKind, string> = {
  definite: '定冠詞',
  indefinite: '不定冠詞',
  partitive: '部分冠詞',
  negation: '否定後的 de',
  contraction: 'à、de 的縮合',
  gender: '看字尾猜陰陽性',
};

export const PREPS: readonly Prep[] = ['à', 'de'];

/**
 * à 加這些字通常不用冠詞或換別的介系詞（à côté de、à vélo、en été、en hiver、en train、en bus、en avion、en métro、en voiture、
 * en vacances）：不出 à 的縮合題，免得學成「au côté」「à l'été」（文法上有，但不是「在旁邊」「在夏天」的說法）。de 照樣出（du côté）。
 */
export const NO_A_CONTRACTION: ReadonlySet<string> = new Set(['côté', 'vélo', 'été', 'hiver', 'train', 'bus', 'avion', 'métro', 'voiture', 'vacances']);

/** 每一種題目的選項（同一組的冠詞，只有一個對） */
const OPTIONS = {
  definite: ['le', 'la', "l'", 'les'],
  indefinite: ['un', 'une', 'des'],
  partitive: ['du', 'de la', "de l'", 'des'],
  gender: ['un', 'une'],
  à: ['au', 'à la', "à l'", 'aux'],
  de: ['du', 'de la', "de l'", 'des'],
} as const;

/**
 * 看字尾猜陰陽性：-tion、-té 多半是陰性，-ment、-age 多半是陽性。exceptions 是 A1 常見的例外（畫面上列出來；
 * 答案照名詞自己的陰陽性，例外清單以外的字也一樣算例外）。
 */
export const ENDING_RULES: readonly { ending: string; gender: Gender; exceptions: { lemma: string; gender: Gender }[] }[] = [
  { ending: 'tion', gender: 'f', exceptions: [] },
  { ending: 'té', gender: 'f', exceptions: [{ lemma: 'été', gender: 'm' }, { lemma: 'côté', gender: 'm' }] },
  { ending: 'ment', gender: 'm', exceptions: [] },
  { ending: 'age', gender: 'm', exceptions: [{ lemma: 'plage', gender: 'f' }, { lemma: 'page', gender: 'f' }, { lemma: 'image', gender: 'f' }] },
];

/** 這個字的字尾有沒有陰陽性的規則（一個字的名詞才看；名詞片語、有連字號的不看） */
export function endingRule(lemma: string) {
  const w = wordKey(lemma);
  if (/[\s-]/.test(w)) return null;
  return ENDING_RULES.find((r) => w.endsWith(r.ending)) ?? null;
}

const G = (g: Gender) => (g === 'f' ? '陰性' : '陽性');
/** 「是」接開頭的說明：說明是拉丁字母開頭（h aspiré）時中間空一格 */
const isLabel = (label: string) => (/^[A-Za-z]/.test(label) ? `是 ${label}` : `是${label}`);
const VOWEL_START = /^[aeiouyàâäéèêëîïôöùûüœæ]/;
const opts = (n: ArticleNoun, num: Num = 'sg') => ({ number: num, hAspire: n.h_aspire === true });
export const nounKey = (n: Pick<ArticleNoun, 'lemma' | 'gender'>) => `${n.gender}:${n.lemma}`;
const wordOf = (n: ArticleNoun, num: Num) => (num === 'pl' ? pluralOf(n) : n.lemma);

/**
 * 字的開頭怎麼算（省略、母音前的變形看的就是這個）：母音、h muet（h 不發音，當母音）、h aspiré（當子音）、
 * 母音或 y 開頭但不省略的例外（le yaourt、le onze）、子音。
 */
export function onsetLabel(word: string, hAspire = false): string {
  const w = wordKey(word);
  if (elisionBefore(word, { hAspire })) return w.startsWith('h') ? 'h 不發音（h muet），當母音開頭' : '母音開頭';
  if (/^h[aeiouyàâäéèêëîïôöùûüœæ]/.test(w)) return 'h aspiré（h 不發音，但當子音開頭：不省略、不連音）';
  if (/^y[aeiouàâäéèêëîïôöùûü]/.test(w)) return 'y＋母音開頭，y 念 [j]，當子音開頭（不省略、不連音）';
  if (VOWEL_START.test(w)) return '母音開頭，但前面不省略（例外）';
  return '子音開頭';
}

/** 複數的冠詞（les、des）接母音要連音；h aspiré 不連音 */
function pluralNote(article: string, word: string, n: ArticleNoun): string {
  if (liaisonBefore(word, { hAspire: n.h_aspire === true })) return `；${article} 和 ${word} 要連音，s 念 z`;
  if (/^h/i.test(word)) return `；${n.lemma} 是 h aspiré，${article} 和 ${word} 不連音`;
  return '';
}

/** 這一題出不出得了（名詞夠不夠用：不可數的不出 un、une、des 與猜陰陽性；沒有句子的不出否定題…） */
export function canAsk(kind: ArticleKind, n: ArticleNoun): boolean {
  const mass = n.count === 'mass';
  if (kind === 'indefinite') return !mass;
  if (kind === 'partitive') return n.partitive === true && n.number !== 'pl';
  if (kind === 'negation') return !!n.neg;
  if (kind === 'gender') return !mass && n.number !== 'pl' && !isEpicene(n) && !!endingRule(n.lemma);
  return true;
}

/**
 * 這一題用單數還是複數：只有複數的字一律複數；陰陽同形的人（enfant）的定冠詞、不定冠詞、縮合一律複數（單數兩個都對）；
 * 不可數的、部分冠詞、否定、猜陰陽性一律單數
 */
function numFor(kind: ArticleKind, n: ArticleNoun, want: Num): Num {
  if (n.number === 'pl') return 'pl';
  if (isEpicene(n) && (kind === 'definite' || kind === 'indefinite' || kind === 'contraction')) return 'pl';
  if (n.count === 'mass' || kind === 'partitive' || kind === 'negation' || kind === 'gender') return 'sg';
  return want;
}

/** 題目的 id：kind（縮合題加介系詞）:單複數:陰陽性:原形 */
export function questionId(kind: ArticleKind, n: Pick<ArticleNoun, 'lemma' | 'gender'>, num: Num, prep?: Prep): string {
  return `${kind === 'contraction' ? `contraction-${prep ?? 'à'}` : kind}:${num}:${n.gender}:${n.lemma}`;
}

/** 題目的 id 拆回來（錯題本用）；格式不對是 null */
export function parseQuestionId(id: string): { kind: ArticleKind; prep?: Prep; num: Num; gender: Gender; lemma: string } | null {
  const m = /^(definite|indefinite|partitive|negation|gender|contraction-(?:à|de)):(sg|pl):(m|f):(.+)$/u.exec(id);
  if (!m) return null;
  const [head, prep] = m[1].split('-') as [ArticleKind, Prep | undefined];
  return { kind: head, ...(prep ? { prep } : {}), num: m[2] as Num, gender: m[3] as Gender, lemma: m[4] };
}

/** 打亂（rand 可以換成固定的，測試用） */
export function shuffle<T>(list: readonly T[], rand: () => number = Math.random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 否定題的句子：肯定句（說明用）、題目（空格 ___） */
function negFrame(frame: NegFrame, word: string, affirmative: string): { aff: string; prompt: string; zh: (zh: string) => string } {
  const phrase = joinArticle(affirmative, word);
  if (frame === 'ici') return { aff: `Il y a ${phrase} ici.`, prompt: `Il n'y a pas ___ ${word} ici.`, zh: (zh) => `這裡沒有${zh}` };
  if (frame === 'avoir') return { aff: `J'ai ${phrase}.`, prompt: `Je n'ai pas ___ ${word}.`, zh: (zh) => `我沒有${zh}` };
  return { aff: `Il y a ${phrase}.`, prompt: `Il n'y a pas ___ ${word}.`, zh: (zh) => `沒有${zh}` };
}

/** 題目的空格填上答案（撇號結尾的 l'、d' 直接接下一個字） */
const fill = (prompt: string, answer: string, word: string) => prompt.replace(`___ ${word}`, joinArticle(answer, word));

/**
 * 一題。答案都由 french.mjs 推導；選項是同一組的冠詞，不重複、只有一個對。出不了的題目（canAsk）回傳 null。
 * opts.num：想要單數或複數（numFor 會改成名詞用得了的）；opts.prep：縮合題的介系詞（à、de）。
 */
export function articleQuestion(kind: ArticleKind, n: ArticleNoun, opt: { num?: Num; prep?: Prep; rand?: () => number } = {}): ArticleQuestion | null {
  if (!canAsk(kind, n)) return null;
  if (kind === 'contraction' && (opt.prep ?? 'à') === 'à' && NO_A_CONTRACTION.has(n.lemma)) return null;
  const rand = opt.rand ?? Math.random;
  const num = numFor(kind, n, opt.num ?? 'sg');
  const word = wordOf(n, num);
  const o = opts(n, num);
  const plural = num === 'pl';
  const pluralOnly = n.number === 'pl';
  const label = onsetLabel(word, n.h_aspire === true);
  const zhNum = plural && !pluralOnly ? '（複數）' : '';
  const id = questionId(kind, n, num, opt.prep);
  const base = { id, kind };

  if (kind === 'definite') {
    const answer = definiteArticle(n.gender, word, o);
    const full = joinArticle(answer, word);
    const why = plural
      ? `${word} ${pluralOnly ? '只有複數' : '是複數'} → ${full}（複數不分陰陽性${pluralNote('les', word, n)}）`
      : `${n.lemma} 是${G(n.gender)}、${label} → ${full}${answer === "l'" ? "（le、la 都省略成 l'，看不出陰陽性）" : ''}`;
    return { ...base, prompt: `___ ${word}`, zh: `${n.zh}${zhNum}`, options: shuffle(OPTIONS.definite, rand), answer, full, why };
  }

  if (kind === 'indefinite') {
    const answer = indefiniteArticle(n.gender, o);
    const full = joinArticle(answer, word);
    const note = elisionBefore(word, o)
      ? `（un、une 不省略${n.gender === 'm' ? '；un 的 n 要連到下一個字念' : ''}）`
      : /^h/i.test(word)
        ? `（${n.lemma} 是 h aspiré：${answer} 和 ${word} 不連音）`
        : '';
    const why = plural ? `${word} ${pluralOnly ? '只有複數' : '是複數'} → ${full}（複數不分陰陽性${pluralNote('des', word, n)}）` : `${n.lemma} 是${G(n.gender)} → ${full}${note}`;
    // 只有複數的字（des lunettes 是一副眼鏡）不說「好幾」；量詞照名詞表（un livre 是一本書、un café 是一杯咖啡）；
    // 沒有量詞的（課程單字卡的名詞）不硬套「個」（一個書、一個票都不對），說單數、複數
    const zh = pluralOnly
      ? '（不特定的；這個字只有複數形）'
      : n.unit
        ? `（${plural ? '好幾' : '一'}${n.unit}，不特定的）`
        : `（${plural ? '複數' : '單數'}，不特定的）`;
    return { ...base, prompt: `___ ${word}`, zh: `${n.zh}${zh}`, options: shuffle(OPTIONS.indefinite, rand), answer, full, why };
  }

  if (kind === 'partitive') {
    const answer = partitiveArticle(n.gender, word, o);
    const prompt = `Il y a ___ ${word}.`;
    const full = fill(prompt, answer, word);
    const note = answer === 'du' ? '（du 是 de＋le）' : answer === "de l'" ? "（母音前的 du、de la 都寫成 de l'）" : '';
    const aspire = /^h/i.test(word) && answer !== "de l'" ? `；h aspiré 不省略，不寫成 de l'${word}` : '';
    const why = `部分冠詞表示「一些」、不說多少。${n.lemma} 是${G(n.gender)}、${label} → ${joinArticle(answer, word)}${note}${aspire}`;
    return { ...base, prompt, zh: `有${n.zh}（一些，不說多少）`, options: shuffle(OPTIONS.partitive, rand), answer, full, why };
  }

  if (kind === 'negation') {
    const affirmative = pluralOnly ? 'des' : n.partitive ? partitiveArticle(n.gender, word, o) : indefiniteArticle(n.gender, o);
    const f = negFrame(n.neg!, word, affirmative);
    const answer = negativeDe(word, o);
    const full = fill(f.prompt, answer, word);
    const options = [...new Set(['de', "d'", affirmative, affirmative === 'des' ? 'les' : 'des'])];
    const why = `否定句（ne…pas）裡，un、une、des、du、de la、de l' 都換成 de（être 後面不換：Ce n'est pas un problème.）；${word} ${isLabel(label)} → ${joinArticle(answer, word)}（肯定句：${f.aff}）`;
    return { ...base, prompt: f.prompt, zh: f.zh(n.zh), options: shuffle(options, rand), answer, full, why };
  }

  if (kind === 'contraction') {
    const prep: Prep = opt.prep ?? 'à';
    const article = definiteArticle(n.gender, word, o);
    const answer = contract(prep, article)!;
    const full = joinArticle(answer, word);
    const def = joinArticle(article, word);
    const reason = plural ? `${word} ${pluralOnly ? '只有複數' : '是複數'}` : `${n.lemma} 是${G(n.gender)}、${label}`;
    const merged = article === 'le' || article === 'les';
    const why = `${reason} → ${def}；${prep}＋${article} ${merged ? `縮合成 ${answer}` : '不縮合'} → ${full}`;
    return {
      ...base,
      prompt: `${prep} ＋ ${word} → ___ ${word}`,
      zh: `${n.zh}${zhNum}`,
      options: shuffle(OPTIONS[prep], rand),
      answer,
      full,
      why,
    };
  }

  // 看字尾猜陰陽性：用 un、une（l' 看不出陰陽性）
  const rule = endingRule(n.lemma)!;
  const answer = indefiniteArticle(n.gender);
  const full = joinArticle(answer, word);
  const others = rule.exceptions.filter((e) => e.lemma !== n.lemma).map((e) => joinArticle(definiteArticle(e.gender, e.lemma), e.lemma));
  const def = definiteArticle(n.gender, word, o);
  const notes = [def === "l'" ? `定冠詞寫成 ${joinArticle(def, word)}，看不出陰陽性` : '', others.length && n.gender !== rule.gender ? `其他常見的例外：${others.join('、')}` : ''].filter(Boolean);
  const tail = notes.length ? `（${notes.join('；')}）` : '';
  const why =
    n.gender === rule.gender
      ? `-${rule.ending} 結尾的名詞多半是${G(rule.gender)}${others.length ? `（常見的例外：${others.join('、')}）` : ''} → ${full}${tail}`
      : `-${rule.ending} 結尾的名詞多半是${G(rule.gender)}，但 ${n.lemma} 是例外，是${G(n.gender)} → ${full}${tail}`;
  return { ...base, prompt: `___ ${word}`, zh: n.zh, options: shuffle(OPTIONS.gender, rand), answer, full, why };
}

/** 一輪：六種題型各兩題（12 題），名詞盡量不重複、題目不重複，順序打亂 */
export const ROUND_KINDS: readonly ArticleKind[] = ['definite', 'definite', 'indefinite', 'indefinite', 'partitive', 'partitive', 'negation', 'negation', 'contraction', 'contraction', 'gender', 'gender'];

export function articleRound(nouns: readonly ArticleNoun[], rand: () => number = Math.random): ArticleQuestion[] {
  const pool = shuffle(nouns, rand);
  const used = new Set<string>();
  const ids = new Set<string>();
  const out: ArticleQuestion[] = [];
  for (const kind of shuffle(ROUND_KINDS, rand)) {
    const fits = pool.filter((n) => canAsk(kind, n));
    const order = [...fits.filter((n) => !used.has(nounKey(n))), ...fits.filter((n) => used.has(nounKey(n)))];
    for (const n of order) {
      // 單數多一點：省略（l'、d'）、h aspiré 這些重點都在單數
      const q = articleQuestion(kind, n, { num: rand() < 0.35 ? 'pl' : 'sg', prep: PREPS[Math.floor(rand() * PREPS.length)], rand });
      if (!q || ids.has(q.id)) continue;
      ids.add(q.id);
      used.add(nounKey(n));
      out.push(q);
      break;
    }
  }
  return out;
}

/**
 * 題目用的名詞：內建的 A1 名詞，加上課程單字卡裡的名詞（陰陽性寫了、不是稱呼、不是專有名詞的；同一個字同一個陰陽性只留一個，
 * 內建的優先）。單字卡的不可數（count: "mass"）照樣帶過來；部分冠詞與否定題只出內建名詞表標了 partitive、neg 的字
 * （能不能說「一些」、用哪個句子，要看意思：Il y a de la santé 不自然）。
 */
export function articleNouns(builtin: readonly ArticleNoun[], vocab: readonly VocabItem[] = []): ArticleNoun[] {
  const out = new Map<string, ArticleNoun>();
  for (const n of builtin) out.set(nounKey(n), n);
  for (const v of vocab) {
    if (v.pos !== 'noun' || (v.gender !== 'm' && v.gender !== 'f') || TITLES.has(wordKey(v.lemma)) || isProperNoun(v)) continue;
    const n: ArticleNoun = {
      lemma: v.lemma,
      gender: v.gender,
      zh: v.zh,
      ...(v.plural ? { plural: v.plural } : {}),
      ...(v.number === 'pl' ? { number: 'pl' as const } : {}),
      ...(v.fem ? { fem: v.fem } : {}),
      ...(v.h_aspire ? { h_aspire: true } : {}),
      ...(v.count === 'mass' ? { count: 'mass' as const } : {}),
    };
    if (!out.has(nounKey(n))) out.set(nounKey(n), n);
  }
  return [...out.values()];
}

/** 內建名詞表 */
export const BUILTIN_NOUNS = nounData.nouns as ArticleNoun[];

let all: ArticleNoun[] | null = null;
/** 網站用的名詞：內建的加上全部課程單字卡的（冠詞練習頁、錯題本共用） */
export function allArticleNouns(): ArticleNoun[] {
  return (all ??= articleNouns(BUILTIN_NOUNS, DECKS.flatMap((d) => d.items)));
}

/** 錯題本：從題目的 id 做回那一題（名詞已經不在、id 對不上時是 null） */
export function questionFromId(id: string, nouns: readonly ArticleNoun[] = allArticleNouns()): ArticleQuestion | null {
  const k = parseQuestionId(id);
  if (!k) return null;
  const n = nouns.find((x) => x.lemma === k.lemma && x.gender === k.gender);
  const q = n ? articleQuestion(k.kind, n, { num: k.num, prep: k.prep, rand: () => 0 }) : null;
  return q && q.id === id ? q : null;
}
