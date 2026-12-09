// scale-check.mjs 的型別宣告（給 tests/scale-check.test.ts 型別檢查用）
/** 在 dir（content/ 的複本）裡用第 1 課補到第 lessons 課：回傳補了幾課、幾張卡、現在一共幾張卡、補出來的檔（相對路徑） */
export declare function addFakeLessons(dir: string, lessons: number): { added: number; cards: number; total: number; files: string[] };
/** 工作區現在的檔案（git ls-files -co --exclude-standard；刪掉的不算）：相對路徑 */
export declare function workingFiles(root: string): string[];
/** git 追蹤、工作區裡也還在的檔：相對路徑 */
export declare function trackedFiles(root: string): string[];
/** 把工作區現在的檔案複製到 dir（執行權限照舊）；回傳複製了幾個檔 */
export declare function copyWorkingTree(root: string, dir: string, files?: string[]): number;
/** node_modules 裡不連結的快取（.vitest-cache、.vite、.vite-temp、.cache） */
export declare const NODE_MODULES_CACHES: Set<string>;
/** 暫存複本的 node_modules：真的資料夾，套件一個一個連結過去、快取不連結；回傳連結了幾個 */
export declare function linkNodeModules(root: string, dir: string): number;
/** 跑全部測試的指令：node＋vitest 的進入點、模組快取放在 tmp 裡 */
export declare function vitestCommand(dir: string, tmp: string): { cmd: string; args: string[] };
