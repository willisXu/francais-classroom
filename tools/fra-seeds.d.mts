// fra-seeds.mjs 的型別宣告（給 tests/feature-map.test.ts 型別檢查用）
export declare const SEEDS: Record<string, (now: number) => Record<string, unknown>>;
export declare function seedScript(name: string, now?: number): string;
/** 學習日的代號（和 src/lib/date.ts 的 studyDayKey 一樣） */
export declare function studyDayKey(ts: number): string;
