// check-fr.mjs 的型別宣告（給 tests 型別檢查用）
export interface Finding {
  file: string;
  path: string;
  rule: string;
  found?: string;
  fix?: string;
  message: string;
}
export type Lock = Record<string, { lemma: string; file: string }>;
export declare const LOCK_FILE: string;
export declare const RULES: Record<string, string>;
export declare function kindOf(path: string): { kind: 'lesson' | 'vocab'; sample: boolean } | null;
export declare function loadContent(root?: string): Map<string, string>;
export declare function readLock(root?: string): Lock;
export declare function checkContent(files: Map<string, string>, opts?: { only?: Set<string> | null; lock?: Lock }): Finding[];
