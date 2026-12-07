// fra-seeds.mjs 的型別宣告（給 tests/feature-map.test.ts 型別檢查用）
export declare const SEEDS: Record<string, (now: number) => Record<string, unknown>>;
export declare function seedScript(name: string, now?: number): string;
