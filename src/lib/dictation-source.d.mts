// dictation-source.mjs 的型別宣告（聽寫的出題來源與念法一樣的寫法；網站與 tools/check-fr-rules.mjs 共用）
export declare const MAX_LETTERS: number;
export declare function dictationCandidate(fr: string): boolean;
export declare function erSameSoundForms(infinitive: string): [string, string][];
export interface SameSoundSpot {
  index: number;
  end: number;
  /** 原文：「Il parle」 */
  found: string;
  /** 另一種寫法：「Ils parlent」 */
  swap: string;
}
export declare function sameSoundSpots(text: string, erVerbs: Iterable<string>): SameSoundSpot[];
export declare function sameSoundAlternative(text: string, erVerbs: Iterable<string>): string | null;
export declare function sameSentence(a: string, b: string): boolean;
/** accept 裡有沒有一句把每一處都換成另一個數（主詞和動詞都換了就算） */
export declare function acceptCovers(text: string, accept: string[] | undefined, erVerbs: Iterable<string>): boolean;
/** 一句有兩處以上時，只換一部分的寫法（不含原句和全部都換的那一句） */
export declare function partialSwaps(text: string, erVerbs: Iterable<string>): string[];
