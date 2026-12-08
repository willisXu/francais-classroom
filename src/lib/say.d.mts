// say.mjs 的型別宣告（網站的語音與 tools/fra.mjs 的 say 指令共用：縮寫與符號換成念法、照標點分段）
export declare const ABBREVIATION: RegExp;
export declare function hasAbbreviation(text: string): boolean;
export declare function numberFr(n: number, opts?: { feminine?: boolean }): string;
export declare function ordinalFr(n: number, opts?: { feminine?: boolean }): string;
export declare function spokenFr(text: string): string;
export declare function sayOf(item: { fr: string; say?: string }): string;
export declare function speechFor(text: string): string;
export declare const SPLIT_OVER: number;
export declare function splitLimit(rate: number): number;
export declare function speechChunks(text: string, rate?: number): string[];
export declare function spokenChunks(text: string, rate?: number): string[];
