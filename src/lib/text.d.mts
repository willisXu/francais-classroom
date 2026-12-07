// text.mjs 的型別宣告（網站、測試、tools/check-fr.mjs 共用的語言中立文字工具）
export declare const APOSTROPHES: string;
export declare const OTHER_APOSTROPHES: string;
export declare function elides(word: string): boolean;
export declare function joinTiles(tiles: string[]): string;
export declare function normalizeText(text: string): string;
export declare function stripAccents(text: string): string;
export declare function searchKey(text: string): string;
