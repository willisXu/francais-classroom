// content-schema.mjs 的型別宣告（給 tests 型別檢查用）
export interface SchemaProblem {
  path: string;
  message: string;
}
export declare const POS: string[];
export declare const BLOCK_TYPES: string[];
export declare const DRILL_KINDS: string[];
export declare const CARD_ID: RegExp;
/** lemmas 的一項（原形）；單字卡 id 用 CARD_ID */
export declare const LEMMA: RegExp;
/** 名詞的陰陽性：m、f */
export declare const GENDERS: string[];
export declare function validateLesson(doc: unknown): SchemaProblem[];
export declare function validateVocab(doc: unknown): SchemaProblem[];
