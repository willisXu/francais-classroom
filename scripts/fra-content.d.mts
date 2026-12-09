// fra-content.mjs 的型別宣告（給 vite.config.ts、vitest.config.ts 和測試型別檢查用）
import type { Plugin } from 'vite';

export declare function readLessonMetas(dir?: string): { file: string; meta: { id: number } & Record<string, unknown> }[];
export declare function fraContent(): Plugin;
