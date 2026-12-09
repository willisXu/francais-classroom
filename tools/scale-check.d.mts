// scale-check.mjs 的型別宣告（給 tests/scale-check.test.ts 型別檢查用）
/** 在 dir（content/ 的複本）裡用第 1 課補到第 lessons 課：回傳補了幾課、幾張卡、現在一共幾張卡 */
export declare function addFakeLessons(dir: string, lessons: number): { added: number; cards: number; total: number };
