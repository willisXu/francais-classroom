import { defineConfig } from 'vitest/config';
import { fraContent } from './scripts/fra-content.mjs';

export default defineConfig({
  // 測試也要讀得到每一課的摘要（virtual:fra-lesson-meta）
  plugins: [fraContent()],
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // 測試檔共用 worker，不每個檔重開一個（全部測試快約 4 秒）。
    // 共用時，一個檔改掉的全域變數、環境變數、mock 不能留給下一個檔：每個測試開始前都還原，
    // 每個檔跑完也還原（tests/setup.ts；不然最後一個測試換掉的 window 會留到下一個檔載入模組的時候）。
    // 測試的模組狀態（例如 src/state 的紀錄）各檔自己清（backup.test.ts 的 resetAllProgress）；打亂檔案順序跑過確認不互相影響
    isolate: false,
    setupFiles: ['tests/setup.ts'],
    unstubGlobals: true,
    unstubEnvs: true,
    restoreMocks: true,
  },
});
