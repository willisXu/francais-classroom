// french.mjs 的型別宣告（網站、測試、tools/check-fr.mjs 共用的冠詞推導、省略、連音、顯示用的標點空格）
export type Gender = 'm' | 'f';
export type GramNumber = 'sg' | 'pl';
/** hAspire：true（單字卡標了 h_aspire）或一組 h aspiré 的字（小寫）；number 預設 'sg' */
export interface ArticleOpts {
  number?: GramNumber;
  hAspire?: boolean | Set<string>;
}
export interface NounCard {
  id?: string;
  lemma: string;
  pos: string;
  gender?: string;
  plural?: string;
  fem?: string;
  h_aspire?: boolean;
}
export interface LexEntry {
  id?: string;
  lemma: string;
  pos: string;
  gender?: Gender;
  number?: GramNumber | 'both';
}

export declare function wordKey(word: string): string;
export declare const H_ASPIRE: Set<string>;
export declare const NO_ELISION: Set<string>;
export declare function isHAspire(word: string, extra?: Set<string>): boolean;
export declare function elisionBefore(word: string, opts?: ArticleOpts): boolean;
export declare function liaisonBefore(word: string, opts?: ArticleOpts): boolean;
export declare function definiteArticle(gender: Gender, next?: string, opts?: ArticleOpts): 'le' | 'la' | "l'" | 'les';
export declare function indefiniteArticle(gender: Gender, opts?: ArticleOpts): 'un' | 'une' | 'des';
export declare function partitiveArticle(gender: Gender, next?: string, opts?: ArticleOpts): 'du' | 'de la' | "de l'" | 'des';
export declare function negativeDe(next?: string, opts?: ArticleOpts): 'de' | "d'";
export declare function contract(prep: string, article: string): string | null;
export declare function demonstrative(gender: Gender, next?: string, opts?: ArticleOpts): 'ce' | 'cet' | 'cette' | 'ces';
export declare function possessive(which: 'mon' | 'ton' | 'son', gender: Gender, next?: string, opts?: ArticleOpts): string | null;
export declare const VOWEL_FORMS: Record<string, string>;
export declare function prenominal(lemma: string, gender: Gender, next?: string, opts?: ArticleOpts): string | null;
export declare function joinArticle(article: string, word: string): string;
export declare function regularPlural(word: string): string;
export declare function pluralOf(item: { lemma: string; plural?: string }): string;
export declare function nounWithArticle(item: NounCard, opts?: { definite?: boolean; number?: GramNumber; feminine?: boolean }): string | null;
export declare const TITLES: Set<string>;
export declare function cardWithArticle(item: NounCard, opts?: { definite?: boolean; number?: GramNumber; feminine?: boolean }): string | null;
export declare function buildLexicon(cards: NounCard[]): Map<string, LexEntry[]>;
export declare function displayFr(text: string): string;
