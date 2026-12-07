// 測試檔之間不互相影響（A-0022 第一次在 Mac 驗收失敗）：每個檔跑完都要把換掉的全域變數還原。
// 真的順序問題只在特定的檔案順序出現（npx vitest run --maxWorkers=1 --sequence.shuffle.files --sequence.seed=6），這裡檢查設定沒被拿掉；
// npm run verify 每次都用這個順序再跑一次（F-01 加）。
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('測試檔之間不外漏', () => {
  it('vitest 設定載入 tests/setup.ts', () => {
    const config = readFileSync('vitest.config.ts', 'utf8');
    expect(config).toMatch(/setupFiles:\s*\[[^\]]*'tests\/setup\.ts'/);
    expect(config).toMatch(/isolate:\s*false/);
  });
  it('npm run verify 在單元測試之後，用打亂的檔案順序、一個 worker 再跑一次（失敗就算 verify 失敗）', () => {
    const verify = readFileSync('tools/verify.mjs', 'utf8');
    const unit = verify.indexOf("name: '單元測試'");
    const shuffled = verify.indexOf("name: '單元測試（打亂檔案順序）'");
    expect(unit).toBeGreaterThan(0);
    expect(shuffled).toBeGreaterThan(unit);
    expect(verify.slice(shuffled, shuffled + 400)).toContain("'run', '--sequence.shuffle.files', '--sequence.seed=6', '--maxWorkers=1'");
    // 這一步沒有 inline（照結束碼判斷）：非 0 就是 FAIL
    expect(verify.slice(shuffled, verify.indexOf('}', shuffled))).not.toContain('inline');
  });
  it('tests/setup.ts 在每個檔結束時還原全域變數與環境變數', () => {
    const setup = readFileSync('tests/setup.ts', 'utf8');
    expect(setup).toMatch(/afterAll\(\(\) => \{[\s\S]*vi\.unstubAllGlobals\(\)[\s\S]*vi\.unstubAllEnvs\(\)/);
  });
});
