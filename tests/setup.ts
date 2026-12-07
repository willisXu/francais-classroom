// 每個測試檔跑完都把換掉的全域變數、環境變數還原。
// vitest 的 unstubGlobals 只在「每個測試開始前」還原：測試檔共用 worker（isolate: false）時，一個檔最後一個測試換掉的
// window 會留到下一個檔載入模組的時候，src/state/store.ts 在載入時就拿到假的 window 而出錯，後面的檔全部跟著失敗
// （A-0022 第一次在 Mac 驗收就是這樣；沙盒用 npx vitest run --maxWorkers=1 --sequence.shuffle --sequence.seed=6 重現過）。
import { afterAll, vi } from 'vitest';

afterAll(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
