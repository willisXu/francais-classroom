// report-lines.mjs 的型別宣告（給 tests/report-lines.test.ts 用）
export interface AuditProblem { check: string; key: string; message: string; known?: boolean; expired?: string }
export interface AuditRow { path: string; seed?: string; newProblems?: AuditProblem[] }
export interface ProblemGroup { check: string; key: string; example: string; expired?: string; pages: string[] }
export declare const SUMMARY_HEAD: string;
export declare function groupNewProblems(results: AuditRow[]): ProblemGroup[];
export declare function summaryLines(groups: ProblemGroup[], opts?: { maxPages?: number }): string[];
export declare function pickTail(out: string, opts?: { from?: string; pick?: RegExp; max?: number; fallback?: number }): string;
