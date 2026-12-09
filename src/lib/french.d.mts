// french.mjs 的型別宣告（網站、測試、tools/check-fr.mjs 共用的冠詞與斷詞）
export type Onset = 'vowel' | 'aspirate' | 'consonant';
export type Gender = 'm' | 'f';
export type GramNumber = 'sg' | 'pl';
export interface LexEntry {
  pos: string;
  gender?: 'm' | 'f' | 'mf';
  number?: 'sg' | 'pl' | 'both';
}
export interface ArticleProblem {
  rule: 'article' | 'elision' | 'contraction' | 'possessive';
  start: number;
  end: number;
  found: string;
  fix: string;
  message: string;
}
export interface Token {
  text: string;
  lower: string;
  start: number;
  end: number;
}

export declare function onset(word: string): Onset;
export declare function definiteArticle(next: string, gender: Gender, number?: GramNumber): string;
export declare function indefiniteArticle(next: string, gender: Gender, number?: GramNumber): string;
export declare function allowedArticles(next: string, gender: Gender, number?: GramNumber, definite?: boolean): string[];
export declare function joinArticle(article: string, word: string): string;
export declare function nounWithArticle(
  item: { pos: string; lemma: string; gender?: 'm' | 'f' | 'mf'; plural?: string; article?: string; pluralArticle?: string },
  number?: GramNumber,
): string | null;
export declare const KINSHIP: Record<string, ['m' | 'f' | 'mf', GramNumber]>;
export declare const POSSESSIVES_SG: string[];
export declare const POSSESSIVES: string[];
export declare const H_ASPIRE: Set<string>;
export declare function possessiveTakesArticle(possessive?: string, noun?: string, opts?: { modified?: boolean }): boolean;
export declare function elides(word: string): boolean;
export declare function joinTiles(tiles: string[]): string;
export declare function tokenize(text: string): Token[];
export declare function checkArticles(text: string, lexicon?: Map<string, LexEntry>): ArticleProblem[];
export declare function buildLexicon(items: { lemma: string; pos: string; gender?: 'm' | 'f' | 'mf'; plural?: string }[]): Map<string, LexEntry>;

export type WordGrade = 'ok' | 'near' | 'wrong';
export interface DictationWord {
  /** 使用者寫的字（漏寫時是空字串） */
  text: string;
  /** 正確的字（多寫時是空字串） */
  expected: string;
  status: WordGrade | 'missing' | 'extra';
}
export declare function normalizeTyped(text: string): string;
export declare function stripAccents(text: string): string;
export declare function gradeWord(target: string, typed: string, pairWords?: Set<string>): WordGrade;
export declare function gradeDictation(target: string, typed: string, pairs?: string[][]): { verdict: WordGrade; words: DictationWord[] };

export declare const PREPOSITIONS: string[];
export declare function articulated(prep: string, article: string): string | null;
export declare function adjectiveForm(lemma: string, gender: Gender, number?: GramNumber): string | null;
