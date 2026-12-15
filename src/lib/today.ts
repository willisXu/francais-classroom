/**
 * 首頁「今天的任務」：依進度算出今天該做的幾件事和完成了沒有。
 * 上課、單字複習（F-01；標題照規劃寫「單字複習」），發音、聽寫、冠詞（F-05：有課就有這三種任務，練到每天的題數自動打勾），動詞（F-03）。
 * 沒有法文語音（或瀏覽器不能發音）時，發音、聽寫改成說明「先下載法文語音」，不擋「今天的任務都完成了」。
 */
import { DECKS, LESSON_META } from '../data/content';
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

export type TaskId = 'lesson' | 'vocab' | 'sounds' | 'dictation' | 'articles' | 'verbs';

/**
 * 發音、聽寫、冠詞每天練幾題算完成：對比練習 5 題（同一輪不重複出同一題，答 5 題就記 5 次：src/lib/sounds.ts 的 nextContrast）、
 * 聽寫一輪 5 句（src/lib/dictation.ts 的 ROUND_SIZE）、冠詞練習一輪 12 題（src/lib/articleDrill.ts 的 ROUND_KINDS）、
 * 動詞練習一輪 10 題（src/lib/verbDrill.ts 的 ROUND_TENSES；
 * tests/today.test.ts 檢查兩邊一樣）
 */
export const SOUND_GOAL = 5;
export const DICTATION_GOAL = 5;
export const ARTICLE_GOAL = 12;
export const VERB_GOAL = 10;

/**
 * 這台裝置聽不聽得到法文：ok；no-french 沒有法文語音；unsupported 瀏覽器不能發音。
 * 語音清單還在等（還不知道）時當成 ok，不先閃一下說明（和 src/lib/speech.ts 的 noFrenchVoice 一樣）。
 */
export type VoiceState = 'ok' | 'no-french' | 'unsupported';

/** 發音、聽寫在沒有語音時的說明（「先下載法文語音」：下載的步驟在發音表、聽寫頁上方的說明卡） */
export const NO_VOICE_DETAIL: Record<Exclude<VoiceState, 'ok'>, string> = {
  'no-french': '先下載法文語音：這台裝置還沒有法文語音，要聽得到才練得了。下載以前，這一項不算在今天的任務裡。',
  unsupported: '這個瀏覽器不能發音：換最新版的 Chrome、Edge 或 Safari 才練得了。這一項不算在今天的任務裡。',
};

export interface Task {
  id: TaskId;
  title: string;
  /** 進度說明 */
  detail: string;
  done: boolean;
  /** 這台裝置現在做不了（沒有法文語音）：detail 寫怎麼補上，不擋「今天的任務都完成了」 */
  skip?: boolean;
  to: string;
  /** 還沒完成時按鈕上的字 */
  action: string;
}

/** 練習類任務的進度說明：今天練了幾題、還差幾題 */
function practiceDetail(n: number, goal: number, idle: string, unit = '題', verb = '練了'): string {
  if (n >= goal) return `今天${verb} ${n} ${unit}，完成了`;
  return n ? `今天${verb} ${n} ${unit}，再 ${goal - n} ${unit}` : idle;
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
  /** 這台裝置聽不聽得到法文（沒給是 ok） */
  voice?: VoiceState;
}

export function todayTasks({ activity, lessons, srs, newPerDay, reviewPerDay = 0, now, list, voice = 'ok' }: TodayInput): Task[] {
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

  // 單字複習：有卡片才列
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
      title: '單字複習',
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

  // 發音、聽寫、冠詞、動詞：有課就列（一課都沒有時首頁說「課程還沒有內容」）；每一題第一次作答記一次（sound、dictation、article、verb）
  if ((list ?? LESSON_META).length) {
    const listen = (id: 'sounds' | 'dictation', n: number, goal: number, task: Omit<Task, 'id' | 'done' | 'skip'>): Task => {
      const done = n >= goal;
      // 沒有法文語音：說明怎麼補上語音，不擋完成（今天已經練完的照樣打勾）
      if (voice !== 'ok' && !done) return { ...task, id, done, skip: true, detail: NO_VOICE_DETAIL[voice], action: voice === 'no-french' ? '下載的步驟' : '看說明' };
      return { ...task, id, done };
    };
    const sound = today.sound ?? 0;
    tasks.push(
      listen('sounds', sound, SOUND_GOAL, {
        title: '發音',
        detail: practiceDetail(sound, SOUND_GOAL, `對比練習 ${SOUND_GOAL} 題：聽一個字，選出是哪一個`),
        to: '/sounds',
        action: '去練發音',
      }),
    );
    const dictation = today.dictation ?? 0;
    tasks.push(
      listen('dictation', dictation, DICTATION_GOAL, {
        title: '聽寫',
        detail: practiceDetail(dictation, DICTATION_GOAL, `聽 ${DICTATION_GOAL} 句學過的句子，把它打出來`, '句', '聽寫了'),
        to: '/dictation',
        action: '去聽寫',
      }),
    );
    const article = today.article ?? 0;
    tasks.push({
      id: 'articles',
      title: '冠詞',
      detail: practiceDetail(article, ARTICLE_GOAL, `一輪 ${ARTICLE_GOAL} 題：定冠詞、不定冠詞、部分冠詞、否定的 de、縮合、看字尾猜陰陽性`),
      done: article >= ARTICLE_GOAL,
      to: '/articles',
      action: '去練冠詞',
    });
    const verb = today.verb ?? 0;
    tasks.push({
      id: 'verbs',
      title: '動詞',
      detail: practiceDetail(verb, VERB_GOAL, `一輪 ${VERB_GOAL} 題：現在式、複合過去式、近未來、剛剛過去`),
      done: verb >= VERB_GOAL,
      to: '/verbs',
      action: '去練動詞',
    });
  }
  return tasks;
}

/**
 * 首頁「今天的任務」那一區的樣子：
 * - no-course：content 裡還沒有任何一課 →「課程還沒有內容。」（只有這種時候才這樣說）
 * - done：任務都完成了。任務是空的也算（F-01：課都上完、卡片沒有到期也沒有新卡）→ 和全部完成一樣顯示 Bravo；
 *   沒有法文語音時跳過的發音、聽寫（skip）不擋完成，今天的任務不會永遠做不完
 * - todo：還有沒完成的任務
 */
export type TodayStatus = 'no-course' | 'done' | 'todo';

export function todayStatus(tasks: readonly Task[], lessonCount: number): TodayStatus {
  if (lessonCount === 0) return 'no-course';
  return tasks.every((t) => t.done || t.skip) ? 'done' : 'todo';
}
