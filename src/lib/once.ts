/**
 * 練習的學習紀錄每一題只記一次（課文練習題以外的練習用；課文練習題用 src/components/Drill.tsx 的 drillSession）。
 * 這次打開頁面時，同一題（句子、題目）只記第一次：「再來一輪」、隨機又出到同一題都不再記。
 * 回傳的函式：這個 key 要不要記。用法：if (shouldLog(題目)) logActivity(…)（tools/lint-rules.mjs 的 log-once 會檢查）。
 */
export function onceEach(): (key: string) => boolean {
  const seen = new Set<string>();
  return (key) => {
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  };
}
