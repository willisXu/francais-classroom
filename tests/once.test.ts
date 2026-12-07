// 練習的學習紀錄每一題只記一次（src/lib/once.ts；課文練習題另外用 Drill.tsx 的 drillSession）
import { describe, expect, it } from 'vitest';
import { onceEach } from '../src/lib/once';

describe('學習紀錄每一題只記一次（再來一輪、同一題又出現都不再記）', () => {
  it('同一個 key 第二次起不記；不同的 key 各記一次；另一次打開頁面重新算', () => {
    const shouldLog = onceEach();
    const round1 = ["Bonjour ! Je m'appelle Léa. Et vous ?", 'Je m\'appelle Willis. Enchanté.', 'Enchantée !'];
    expect(round1.map(shouldLog)).toEqual([true, true, true]);
    // 再來一輪：同樣三句
    expect(round1.map(shouldLog)).toEqual([false, false, false]);
    // 另一次打開頁面：重新算
    expect(onceEach()(round1[0])).toBe(true);
  });
});
