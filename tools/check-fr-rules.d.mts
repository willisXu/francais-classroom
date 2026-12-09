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
