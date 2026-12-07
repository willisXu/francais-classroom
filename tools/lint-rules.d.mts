// lint-rules.mjs 的型別宣告（給測試用）
export interface LintProblem { rule: string; title: string; fix: string; file: string; line: number; what: string }
export declare const RULES: { id: string; title: string; fix: string }[];
export declare function stripComments(src: string): string;
export declare function lintSource(source: string, as: string): LintProblem[];
export declare function balanced(src: string, open: number, pair?: [string, string]): string;
export declare function functionBody(src: string, name: string): string;
