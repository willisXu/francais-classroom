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
/** 一行一句的 fixture 的行尾標記：「// ← 要報錯」 */
export declare const MARK: string;
/** 一行一句的文字做成範例課檢查（tools/prove-checks.mjs、tests/check-fr-corpus.test.ts） */
export declare function checkLines(
  text: string,
  opts?: { files?: Map<string, string>; lock?: Lock },
): { findings: Finding[]; marked: number[]; lineOf: (f: Finding) => number };
