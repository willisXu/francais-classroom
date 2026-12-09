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
  /** 只有複數的字（toilettes、gens、États-Unis）寫 'pl' */
  number?: string;
  /** 專有名詞（國名、城市、語言名） */
  proper?: boolean;
  /** 不可數：'mass' */
  count?: string;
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
/** -er 動詞的變化形（小寫）：hurler → hurle、hurlons、hurlé…（harceler 另外有 harcèle） */
export declare function erVerbForms(infinitive: string): string[];
/** h aspiré 的 -er 動詞推導出來的變化形 */
export declare const H_ASPIRE_FORMS: Set<string>;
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
export declare const FEMININE_FORMS: Record<string, string>;
export declare function prenominal(lemma: string, gender: Gender, next?: string, opts?: ArticleOpts): string | null;
export declare function joinArticle(article: string, word: string): string;
/** 推導不了的複數：字（小寫）→ [一般的複數, 意思不同時另一個也對的複數…]（œil → yeux、ciel → cieux／ciels） */
export declare const IRREGULAR_PLURALS: Record<string, string[]>;
/** IRREGULAR_PLURALS 裡的字回傳複數的清單（複本），其他的字回傳 null */
export declare function irregularPlurals(word: string): string[] | null;
/** 照規則推導的複數；IRREGULAR_PLURALS 的字回傳清單的複數（不會自己加 s） */
export declare function regularPlural(word: string): string;
/** 推導得出複數嗎（名詞片語、有連字號的複合名詞推導不了） */
export declare function pluralDerivable(lemma: string): boolean;
export declare function pluralOf(item: { lemma: string; plural?: string; number?: string }): string;
/** 陰陽同形的人（fem 和原形一樣：élève） */
export declare function isEpicene(item: { lemma: string; fem?: string } | null | undefined): boolean;
export declare function nounWithArticle(item: NounCard, opts?: { definite?: boolean; number?: GramNumber; feminine?: boolean }): string | null;
export declare const TITLES: Set<string>;
/** 語言名（小寫：français、anglais…）：單字卡要寫 proper: true */
export declare const LANGUAGE_NAMES: Set<string>;
/** 大寫開頭的字（國名、城市） */
export declare function isCapitalized(word: string | null | undefined): boolean;
/** 專有名詞：proper: true，或大寫開頭、是語言名（冠詞練習不出、單字卡背面不加推導的冠詞） */
export declare function isProperNoun(item: { lemma: string; proper?: boolean } | null | undefined): boolean;
export declare function cardWithArticle(item: NounCard, opts?: { definite?: boolean; number?: GramNumber; feminine?: boolean }): string | null;
export declare function buildLexicon(cards: NounCard[]): Map<string, LexEntry[]>;
export declare function displayFr(text: string): string;
