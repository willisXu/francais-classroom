// content-schema.mjs 的型別宣告（給 tests 型別檢查用）
export interface SchemaProblem {
  path: string;
  message: string;
}
export declare const POS: string[];
export declare const BLOCK_TYPES: string[];
export declare const DRILL_KINDS: string[];
export declare const CARD_ID: RegExp;
export declare function validateLesson(doc: unknown): SchemaProblem[];
export declare function validateVocab(doc: unknown): SchemaProblem[];
