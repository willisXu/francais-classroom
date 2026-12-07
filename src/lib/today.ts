/**
 * 首頁「今天的任務」：依進度算出今天該做的幾件事和完成了沒有。
 * F-01 只有上課、單字卡；發音、冠詞、聽寫、動詞的任務由之後的卡加上（加的時候 TaskId 跟著加）。
 */
import { DECKS } from '../data/content';
import type { LessonMeta } from '../data/types';
import type { Activity, LessonProgress, SrsData } from '../state';
import { nextLesson } from './progress';
import { deckStats, dueToday } from './srs';
import { unseenCount } from './vocab';
import { DAY_START_HOUR, studyDayKey } from './date';

/** 晚上幾點以後首頁改說 Bonsoir（大約傍晚六點以後；各地習慣不同） */
export const EVENING_HOUR = 18;

/**
 * 首頁的問候：學習日開始（凌晨 4 點）到傍晚 6 點前說 Bonjour !，之後說 Bonsoir !（法文的 ! 前面空一格）。
 * Bonne nuit 是睡前道晚安，不拿來打招呼。
 */
export function greeting(now: number): 'Bonjour !' | 'Bonsoir !' {
  const h = new Date(now).getHours();
  return h >= DAY_START_HOUR && h < EVENING_HOUR ? 'Bonjour !' : 'Bonsoir !';
}

export type TaskId = 'lesson' | 'vocab';

export interface Task {
  id: TaskId;
  title: string;
  /** 進度說明 */
  detail: string;
  done: boolean;
  to: string;
  /** 還沒完成時按鈕上的字 */
  action: string;
}

export interface TodayInput {
  activity: Activity;
  lessons: LessonProgress;
  srs: SrsData;
  newPerDay: number;
  /** 每天最多複習幾張到期的複習卡；0 或沒給 = 不限 */
  reviewPerDay?: number;
  now: number;
  /** 課程（測試可以換成自己的清單） */
  list?: LessonMeta[];
}

export function todayTasks({ activity, lessons, srs, newPerDay, reviewPerDay = 0, now, list }: TodayInput): Task[] {
  const key = studyDayKey(now);
  const today = activity[key] ?? {};
  const tasks: Task[] = [];

  // 上課：今天完成了一課就打勾；全部上完時不列
  const next = nextLesson(lessons, list);
  const lessonToday = today.lesson ?? 0;
  if (next || lessonToday > 0) {
    tasks.push({
      id: 'lesson',
      title: next ? `上第 ${next.id} 課：${next.title}` : '上課',
      detail: lessonToday > 0 ? `今天完成了 ${lessonToday} 課` : (next?.headline ?? ''),
      done: lessonToday > 0,
      to: next ? `/lessons/${next.id}` : '/lessons',
      action: '去上課',
    });
  }

  // 單字卡：有卡片才列
  let due = 0;
  let dueReview = 0;
  for (const d of DECKS) {
    const s = deckStats(srs.cards, d.items.map((it) => it.id), now);
    due += s.due;
    dueReview += s.dueReview;
  }
  const unseen = unseenCount(srs.cards);
  if (due + unseen > 0 || (today.review ?? 0) > 0) {
    const day = srs.days[key] ?? { reviews: 0, fresh: 0, rev: 0, forgot: 0 };
    const newLeft = Math.min(unseen, Math.max(0, newPerDay - day.fresh));
    const practiced = today.review ?? 0;
    const plan = dueToday(due, dueReview, reviewPerDay, day.rev);
    const done = plan.todo === 0 && newLeft === 0;
    const parts = [due ? `${due} 張到期` : '', newLeft ? `${newLeft} 張新卡` : ''].filter(Boolean);
    tasks.push({
      id: 'vocab',
      title: '單字卡',
      detail: done
        ? plan.held
          ? `今天複習了 ${day.rev} 張到期的卡片，到了每天的上限；還有 ${plan.held} 張到期，之後幾天會陸續出現`
          : practiced
            ? `今天複習了 ${practiced} 次，都完成了`
            : '今天沒有要複習的卡片'
        : plan.held
          ? `還有 ${due} 張到期，今天先複習 ${plan.todo} 張${newLeft ? `、學 ${newLeft} 張新卡` : ''}`
          : `還有 ${parts.join('、')}`,
      done,
      to: '/review/all',
      action: plan.todo ? '開始複習' : '學新卡',
    });
  }
  return tasks;
}

/**
 * 首頁「今天的任務」那一區的樣子：
 * - no-course：content 裡還沒有任何一課 →「課程還沒有內容。」（只有這種時候才這樣說）
 * - done：任務都完成了。任務是空的也算（課都上完、卡片沒有到期也沒有新卡）→ 和全部完成一樣顯示 Bravo
 * - todo：還有沒完成的任務
 */
export type TodayStatus = 'no-course' | 'done' | 'todo';

export function todayStatus(tasks: readonly Task[], lessonCount: number): TodayStatus {
  if (lessonCount === 0) return 'no-course';
  return tasks.every((t) => t.done) ? 'done' : 'todo';
}
