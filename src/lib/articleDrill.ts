/**
 * 冠詞練習（#/articles）的題目。答案一律由 src/lib/french.mjs 推導（definiteArticle、indefiniteArticle、
 * articulated、adjectiveForm），這裡只負責挑名詞、組題目、列出同一組的選項與「為什麼」。
 * 名詞：課程單字卡的名詞，加上 src/data/article-nouns.json 的 A1 常用名詞（程式卡的資料，不進複習）。
 */
import { adjectiveForm, articulated, definiteArticle, indefiniteArticle, joinArticle, onset, PREPOSITIONS } from './french.mjs';
import type { VocabItem } from '../data/types';

export interface ArticleNoun {
  fr: string;
  plural: string;
  gender: 'm' | 'f';
  zh: string;
}
export interface ArticleAdjective {
  fr: string;
  zh: string;
  /** 和哪些名詞搭（意思要通） */
  with: string[];
}
export type ArticleKind = 'definite' | 'indefinite' | 'plural' | 'adjective' | 'preposition';
export type Num = 'sg' | 'pl';

export interface ArticleQuestion {
  /** 同一題的 key：學習紀錄每一題只記一次 */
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
  /** 題目要用的法文原形（形容詞題的形容詞），畫面另外標 lang="fr" */
  hint?: string;
}

export const KIND_LABEL: Record<ArticleKind, string> = {
  definite: '定冠詞',
  indefinite: '不定冠詞',
  plural: '複數',
  adjective: '形容詞',
  preposition: 'à、de＋冠詞',
};

/** 定冠詞四個（單複數都從這四個選）、不定冠詞三個 */
const DEFINITE = ['le', 'la', "l'", 'les'];
const INDEFINITE = ['un', 'une', 'des'];
/**
 * 慣用說法不加冠詞的（à pied、en ville…）：這些字不出 à、de 的縮合題。目前的名詞表沒有這種字，留著給之後加。
 */
const BARE_AFTER: Record<string, Set<string>> = {};
export function prepositionFits(prep: string, noun: Pick<ArticleNoun, 'fr'>): boolean {
  return !BARE_AFTER[prep]?.has(noun.fr);
}

/** 字的開頭（決定冠詞的那一部分）怎麼說 */
export function onsetLabel(word: string): string {
  const o = onset(word);
  if (o === 'vowel') return /^h/i.test(word) ? 'h 不發音，等於母音開頭' : '母音開頭';
  if (o === 'aspirate') return 'h 是嘘音，當成子音（不省略）';
  return '子音開頭';
}

const genderLabel = (g: 'm' | 'f') => (g === 'f' ? '陰性' : '陽性');
const numberLabel = (n: Num) => (n === 'pl' ? '複數' : '單數');

/**
 * 為什麼是這個冠詞：複數一律 les（不定冠詞 des）；單數母音開頭不分陰陽性都是 l'；
 * 其他看陰陽性：le、la、un、une（un、une 不省略）。
 */
function articleReason(word: string, gender: 'm' | 'f', num: Num, answer: string): string {
  if (num === 'pl') return answer === 'des' ? `${word} 是複數，不定冠詞的複數一律用 des` : `${word} 是複數，定冠詞的複數一律用 les`;
  if (answer === "l'") return `${word} ${onsetLabel(word)} → l'（陰陽性都一樣）`;
  if (answer === 'un' || answer === 'une') return `${word} 是${genderLabel(gender)}單數 → ${answer}${onset(word) === 'vowel' ? '（un、une 不省略）' : ''}`;
  return `${word} 是${genderLabel(gender)}單數，${onsetLabel(word)} → ${answer}`;
}
/** 看字尾猜錯陰陽性的字特別說一聲（le musée、le problème、la nuit、la clé） */
function genderNote(n: ArticleNoun): string {
  if (n.gender === 'm' && /e$/.test(n.fr)) return `（${n.fr} 是陽性，雖然字尾是 -e）`;
  if (n.gender === 'f' && !/e$/.test(n.fr)) return `（${n.fr} 是陰性，雖然字尾不是 -e）`;
  return '';
}

/** 複數的寫法為什麼這樣 */
function pluralReason(n: ArticleNoun): string {
  if (n.plural === n.fr) return `${n.fr} 字尾是 -s、-x 或 -z，複數不變`;
  if (/al$/.test(n.fr) && /aux$/.test(n.plural)) return `字尾 -al 的複數是 -aux：${n.fr} → ${n.plural}`;
  if (n.plural === `${n.fr}x`) return `字尾 -eau、-eu、-ou（部分）的複數加 x：${n.fr} → ${n.plural}`;
  return `複數加 s：${n.fr} → ${n.plural}（字尾的 s 不念，聽起來和單數一樣，靠 les 分辨）`;
}

/** 複數題的選項：正確的複數，加上常見的錯法（加 s、加 x、不變、-al → -aux） */
function pluralOptions(n: ArticleNoun): string[] {
  const out = [n.plural, `${n.fr}s`, `${n.fr}x`, n.fr];
  if (/al$/.test(n.fr)) out.push(`${n.fr.slice(0, -2)}aux`);
  // 字尾已經是 -s、-x、-z 的字，再加 s、x 的寫法太假，不當選項
  const silly = (w: string) => w !== n.plural && /[sxz][sx]$/.test(w);
  const options = [...new Set(out.filter((w) => !silly(w)))].slice(0, 4);
  // 單複數同形（le prix → les prix）：至少要有兩個選項，加上「加 s」的錯法
  return options.length > 1 ? options : [...options, `${n.fr}s`];
}

/** 題目用的名詞：內建的 A1 名詞，加上課程單字卡裡的名詞（有陰陽性、有複數、沒有特別寫冠詞的），同一個字只留一個 */
export function articleNouns(builtin: ArticleNoun[], vocab: VocabItem[] = []): ArticleNoun[] {
  const out = new Map<string, ArticleNoun>();
  for (const n of builtin) out.set(n.fr, n);
  for (const v of vocab) {
    if (v.pos !== 'noun' || (v.gender !== 'm' && v.gender !== 'f') || !v.plural || v.article || v.pluralArticle) continue;
    if (!out.has(v.lemma)) out.set(v.lemma, { fr: v.lemma, plural: v.plural, gender: v.gender, zh: v.zh });
  }
  return [...out.values()];
}

/** 打亂（rand 可以換成固定的，測試用） */
export function shuffle<T>(list: T[], rand: () => number = Math.random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const wordOf = (n: ArticleNoun, num: Num) => (num === 'pl' ? n.plural : n.fr);

/** 一題。答案都由 french.mjs 推導；選項是同一組的冠詞（或同一個形容詞的各種形式），不重複 */
export function articleQuestion(
  kind: ArticleKind,
  noun: ArticleNoun,
  opts: { num?: Num; prep?: string; adjective?: ArticleAdjective; rand?: () => number } = {},
): ArticleQuestion | null {
  const rand = opts.rand ?? Math.random;
  const num: Num = opts.num ?? 'sg';
  const word = wordOf(noun, num);
  if (kind === 'definite') {
    const answer = definiteArticle(word, noun.gender, num);
    return {
      id: `definite:${noun.fr}:${num}`,
      kind,
      prompt: `___ ${word}`,
      zh: num === 'pl' ? `${noun.zh}（複數）` : noun.zh,
      options: shuffle(DEFINITE, rand),
      answer,
      full: joinArticle(answer, word),
      why: `${articleReason(word, noun.gender, num, answer)}${genderNote(noun)}`,
    };
  }
  if (kind === 'indefinite') {
    const answer = indefiniteArticle(word, noun.gender, num);
    return {
      id: `indefinite:${noun.fr}:${num}`,
      kind,
      prompt: `___ ${word}`,
      zh: num === 'pl' ? `一些${noun.zh}` : `一個${noun.zh}`,
      options: shuffle(INDEFINITE, rand),
      answer,
      full: joinArticle(answer, word),
      why: `${articleReason(word, noun.gender, num, answer)}${genderNote(noun)}`,
    };
  }
  if (kind === 'plural') {
    const sg = joinArticle(definiteArticle(noun.fr, noun.gender, 'sg'), noun.fr);
    return {
      id: `plural:${noun.fr}`,
      kind,
      prompt: `${sg} → les ___`,
      zh: `${noun.zh}（變成複數）`,
      options: shuffle(pluralOptions(noun), rand),
      answer: noun.plural,
      full: joinArticle('les', noun.plural),
      why: pluralReason(noun),
    };
  }
  if (kind === 'adjective') {
    const adj = opts.adjective;
    if (!adj) return null;
    const answer = adjectiveForm(adj.fr, noun.gender, num);
    if (!answer) return null;
    const forms = [...new Set((['m', 'f'] as const).flatMap((g) => (['sg', 'pl'] as const).map((n) => adjectiveForm(adj.fr, g, n) as string)))];
    const phrase = joinArticle(definiteArticle(word, noun.gender, num), word);
    return {
      id: `adjective:${noun.fr}:${num}:${adj.fr}`,
      kind,
      prompt: `${phrase} ___`,
      zh: `${noun.zh}${num === 'pl' ? '（複數）' : ''}｜${adj.zh}`,
      hint: adj.fr,
      options: shuffle(forms, rand),
      answer,
      full: `${phrase} ${answer}`,
      why: `${word} 是${genderLabel(noun.gender)}${numberLabel(num)}，形容詞跟著變：${adj.fr} → ${answer}${genderNote(noun)}`,
    };
  }
  // 介系詞＋冠詞（à、de 的縮合）
  const prep = opts.prep ?? PREPOSITIONS[0];
  if (!prepositionFits(prep, noun)) return null;
  const article = definiteArticle(word, noun.gender, num);
  const answer = articulated(prep, article);
  if (!answer) return null;
  const contracted = !answer.includes(' ');
  return {
    id: `preposition:${prep}:${noun.fr}:${num}`,
    kind: 'preposition',
    prompt: `${prep} ＋ ${joinArticle(article, word)} → ___ ${word}`,
    zh: `介系詞和定冠詞｜${noun.zh}${num === 'pl' ? '（複數）' : ''}`,
    options: shuffle([...new Set(DEFINITE.map((a) => articulated(prep, a) as string))], rand),
    answer,
    full: joinArticle(answer, word),
    why: contracted ? `${word} 用 ${article}；${prep}＋${article} 要合寫成 ${answer}` : `${word} 用 ${article}；${prep} 和 ${article} 不合寫（只有 le、les 會合寫成 au、aux、du、des）`,
  };
}

/** 一輪幾題、每種幾題 */
export const ROUND_KINDS: ArticleKind[] = ['definite', 'definite', 'indefinite', 'indefinite', 'plural', 'plural', 'adjective', 'adjective', 'preposition', 'preposition'];

/** 一輪：每種題型各兩題，名詞不重複，順序打亂 */
export function articleRound(nouns: ArticleNoun[], adjectives: ArticleAdjective[], rand: () => number = Math.random): ArticleQuestion[] {
  const byFr = new Map(nouns.map((n) => [n.fr, n]));
  const pool = shuffle(nouns, rand);
  const used = new Set<string>();
  const pick = (ok: (n: ArticleNoun) => boolean = () => true) => {
    const n = pool.find((x) => !used.has(x.fr) && ok(x)) ?? pool.find(ok);
    if (n) used.add(n.fr);
    return n;
  };
  const out: ArticleQuestion[] = [];
  const ids = new Set<string>();
  const fresh = (q: ArticleQuestion | null) => (q && !ids.has(q.id) ? q : null);
  for (const kind of shuffle(ROUND_KINDS, rand)) {
    const num: Num = rand() < 0.5 ? 'sg' : 'pl';
    let q: ArticleQuestion | null = null;
    if (kind === 'adjective') {
      // 形容詞要和名詞搭得起來：從形容詞的搭配清單挑還沒用過的名詞；同一題（同一個 id）不出兩次
      for (const adj of shuffle(adjectives, rand)) {
        const n = pick((x) => adj.with.includes(x.fr) && byFr.has(x.fr) && !used.has(x.fr));
        if (!n) continue;
        q = fresh(articleQuestion('adjective', n, { num, adjective: adj, rand }));
        if (q) break;
      }
    } else {
      const prep = PREPOSITIONS[Math.floor(rand() * PREPOSITIONS.length)];
      const n = pick((x) => kind !== 'preposition' || prepositionFits(prep, x));
      if (n) q = fresh(articleQuestion(kind, n, { num, prep, rand }));
    }
    if (q) {
      ids.add(q.id);
      out.push(q);
    }
  }
  return out;
}
