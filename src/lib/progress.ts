/** 由各項紀錄推算的進度數字 */
import { LESSON_META } from '../data/content';
import type { LessonMeta } from '../data/types';
import type { Activity, LessonProgress } from '../state';
import { addDays, studyDayKey, studyDayStart } from './date';

/**
 * 現在上到的課（「繼續第 N 課」）：完成的課裡最後面那一課的下一課。
 * 課可以不照順序完成，所以不是找「第一個還沒完成的課」，而是從上到最遠的地方接著上；
 * 後面的課都完成了（只剩前面漏掉的課）才回頭指向第一個還沒完成的課。全部完成時回傳 undefined。
 */
export function nextLesson(progress: LessonProgress, list: LessonMeta[] = LESSON_META): LessonMeta | undefined {
  const last = list.findLastIndex((l) => progress.done[l.id]);
  return list[last + 1] ?? list.find((l) => !progress.done[l.id]);
}

/** 完成幾課 */
export function lessonsDone(progress: LessonProgress, list: LessonMeta[] = LESSON_META): number {
  return list.filter((l) => progress.done[l.id]).length;
}

/** 完成的課，加上正在上的那一課（照課的順序） */
function startedLessons(progress: LessonProgress, list: LessonMeta[] = LESSON_META): LessonMeta[] {
  const current = nextLesson(progress, list)?.id;
  return list.filter((l) => progress.done[l.id] || l.id === current);
}

/** 課程教過的單字（同上，照課的順序）：單字卡先出這些新卡（見 lib/vocab.ts 的 courseFirst） */
export function courseWords(progress: LessonProgress, list: LessonMeta[] = LESSON_META): string[] {
  return startedLessons(progress, list).flatMap((l) => l.words);
}

/** 連續學習天數：從今天（今天還沒學就從昨天）往回數 */
export function streak(activity: Activity, now: number): number {
  let day = studyDayStart(now);
  if (!hasActivity(activity, studyDayKey(day))) day = addDays(day, -1);
  let n = 0;
  while (hasActivity(activity, studyDayKey(day))) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

/**
 * 這天有沒有學習：任何一種練習有次數就算，包含比較新版的網站記的、這個版本不認得的種類
 * （連續天數、學習天數都照這個算；次數的合計只加認得的種類，見 stats.ts 的 dayActivity）
 */
export function hasActivity(activity: Activity, key: string): boolean {
  const d = activity[key];
  return !!d && Object.values(d).some((v) => typeof v === 'number' && v > 0);
}
