// guard.mjs 的型別宣告（給 tests/guard.test.ts 用）
export declare function decide(input: unknown): { decision: 'allow' | 'ask' | 'deny'; reason?: string };
export declare function segments(cmd: string): string[][];
