// check-fr-rules.mjs 的型別宣告（給 tests 型別檢查用）
export interface SpellingRule {
  id: string;
  title: string;
  pattern: RegExp;
  fix: (match: string, ...rest: never[]) => string;
  message: string;
  bad: string[];
  good: string[];
}
export declare const SPELLING_RULES: SpellingRule[];
export declare const SIMPLIFIED_ONLY: string;
/** 大陸用語 → 台灣用語 */
export declare const MAINLAND_TERMS: Record<string, string>;
export declare const FUNCTION_WORDS: Set<string>;

/** 法文規則的一個問題：index 是在句子裡的位置（-1：問題在 lemmas，不在句子裡） */
export interface FrenchFinding {
  rule: string;
  index: number;
  found: string;
  fix?: string;
  message: string;
}
/** 法文規則的上下文（見 check-fr-rules.mjs 的 FRENCH_RULES 說明） */
export interface FrenchContext {
  lexicon?: Map<string, import('../src/lib/french.mjs').LexEntry[]>;
  fromLemmas?: boolean;
  ambiguous?: { lemma: string; cards: { id?: string; gender?: string; zh?: string }[] }[];
  hAspire?: Set<string>;
  spoken?: boolean;
  say?: string;
  saySlot?: boolean;
  isSay?: boolean;
  marks?: string;
  /** 會出在聽寫的句子（會話、例句）、它的 accept、這一句的 -er 動詞、看得到的全部 -er 動詞卡（dictation-accept） */
  dictation?: boolean;
  accept?: string[];
  erVerbs?: string[];
  allErVerbs?: string[];
}
/** 規則表的例子：字串，或帶著 lemmas、單字卡、say、marks 的句子 */
export type FrenchExample =
  | string
  | { text: string; lemmas?: string[]; cards?: import('../src/lib/french.mjs').NounCard[]; spoken?: boolean; say?: string; saySlot?: boolean; isSay?: boolean; marks?: string };
export interface FrenchRule {
  id: string;
  title: string;
  find: (text: string, ctx: FrenchContext) => Omit<FrenchFinding, 'rule'>[];
  bad: FrenchExample[];
  good: FrenchExample[];
}
export declare const FRENCH_RULES: FrenchRule[];
export declare function frenchProblems(text: string, ctx?: FrenchContext): FrenchFinding[];
export declare function exampleContext(ex: FrenchExample): [string, FrenchContext];
export declare function lemmaContext(
  lemmas: string[] | undefined,
  cards: import('../src/lib/french.mjs').NounCard[],
): { lexicon: Map<string, import('../src/lib/french.mjs').LexEntry[]>; fromLemmas: boolean; ambiguous: NonNullable<FrenchContext['ambiguous']> };
export declare function hAspireWords(cards: { lemma?: string; h_aspire?: boolean }[]): Set<string>;
export declare function matchCase(src: string, out: string): string;
export declare const ACCENT_WORDS: Record<string, string>;
/** 1990 新拼法拿掉 ^ 的字 → 傳統拼法（本站統一用傳統拼法，新拼法也對） */
export declare const TRADITIONAL_SPELLING: Record<string, string>;
export declare const NEGATION_DE_VERBS: Set<string>;
export declare const LANGUAGES: string;
export declare const ABBREVIATION: RegExp;
export declare function unmark(marks: string): string;
