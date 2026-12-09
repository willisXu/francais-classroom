// 測試檔之間不互相影響（A-0022 第一次在 Mac 驗收失敗）：每個檔跑完都要把換掉的全域變數還原。
// 真的順序問題只在特定的檔案順序出現（npx vitest run --maxWorkers=1 --sequence.shuffle --sequence.seed=6），這裡檢查設定沒被拿掉。
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('測試檔之間不外漏', () => {
  it('vitest 設定載入 tests/setup.ts', () => {
    const config = readFileSync('vitest.config.ts', 'utf8');
    expect(config).toMatch(/setupFiles:\s*\[[^\]]*'tests\/setup\.ts'/);
    expect(config).toMatch(/isolate:\s*false/);
  });
  it('tests/setup.ts 在每個檔結束時還原全域變數與環境變數', () => {
    const setup = readFileSync('tests/setup.ts', 'utf8');
    expect(setup).toMatch(/afterAll\(\(\) => \{[\s\S]*vi\.unstubAllGlobals\(\)[\s\S]*vi\.unstubAllEnvs\(\)/);
  });
});
