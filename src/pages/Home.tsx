import { Link } from 'react-router-dom';
import { LESSON_META } from '../data/content';
import { activityStore, currentClockState, lessonStore, missStore, settingsStore, srsStore } from '../state';
import { useStore } from '../state/store';
import { lessonsDone, nextLesson, streak } from '../lib/progress';
import { greeting, todayStatus, todayTasks, type VoiceState } from '../lib/today';
import { mistakeCount } from '../lib/mistakes';
import { Icon } from '../components/Icon';
import { Bravo } from '../components/Bravo';
import { ClockNote } from '../components/ClockNote';
import { Fr } from '../components/Fr';
import { usePageTitle } from '../lib/title';
import { useNow } from '../lib/useNow';
import { nowMs } from '../lib/date';
import { noFrenchVoice, useSpeech } from '../lib/speech';

export default function Home() {
  usePageTitle('今天的學習');
  const now = useNow();
  const activity = useStore(activityStore);
  const lessons = useStore(lessonStore);
  const srs = useStore(srsStore);
  const misses = useStore(missStore);
  const settings = useStore(settingsStore);
  const clock = currentClockState(nowMs());
  // 沒有法文語音時，發音、聽寫的任務改成說明（先下載法文語音），不擋「今天的任務都完成了」
  const sp = useSpeech();
  const voice: VoiceState = noFrenchVoice(sp) ? (sp.supported ? 'no-french' : 'unsupported') : 'ok';
  const tasks = todayTasks({ activity, lessons, srs, newPerDay: settings.newPerDay, reviewPerDay: settings.reviewPerDay, now, voice });
  // 課都上完、卡片沒有到期也沒有新卡時任務是空的：那是今天都做完了，不是課程沒有內容（一課都沒有時才那樣說）
  const status = todayStatus(tasks, LESSON_META.length);
  const next = nextLesson(lessons);
  const days = streak(activity, now);
  const mistakes = mistakeCount(misses, srs.cards);

  return (
    <div className="wrap home">
      <header className="ph">
        <p className="eyebrow">今日</p>
        <h1>
          <Fr text={greeting(now)} /> 今天的學習
        </h1>
        <p className="lede">
          {days ? `已經連續學習 ${days} 天。` : '每天一點點：上一課、複習單字卡，練發音、聽寫、冠詞和動詞。'}
          完成 {lessonsDone(lessons)}／{LESSON_META.length} 課。
        </p>
      </header>

      {clock.kind !== 'ok' ? <ClockNote state={clock} now={nowMs()} /> : null}

      <section className="block" aria-labelledby="h-today">
        <h2 id="h-today">今天的任務</h2>
        {status === 'done' ? (
          <div className="today-done">
            <Bravo />
            <p>今天的任務都完成了！</p>
          </div>
        ) : null}
        <ul className="tasks">
          {tasks.map((t) => (
            <li key={t.id} className={`card task ${t.done ? 'is-done' : t.skip ? 'is-skip' : ''}`}>
              <span className="task-check" aria-hidden="true">
                {t.done ? <Icon name="check" size={18} /> : null}
              </span>
              <span className="task-body">
                <span className="task-title">
                  {t.title}
                  {t.done ? <span className="sr-only">（完成）</span> : t.skip ? <span className="sr-only">（這台裝置先跳過）</span> : null}
                </span>
                <span className="task-detail">{t.detail}</span>
              </span>
              {t.done ? null : (
                <Link className="btn btn-primary btn-sm" to={t.to}>
                  {t.action}
                </Link>
              )}
            </li>
          ))}
        </ul>
        {status === 'done' && !tasks.length ? <p className="muted">課都上完了，今天也沒有要複習的單字卡。</p> : null}
        {status === 'no-course' ? <p className="muted">課程還沒有內容。</p> : null}
      </section>

      <section className="block" aria-labelledby="h-next">
        <h2 id="h-next">接下來</h2>
        <ul className="link-list">
          {next ? (
            <li>
              <Link to={`/lessons/${next.id}`}>
                第 {next.id} 課 <Fr text={next.title} />：{next.headline}
              </Link>
            </li>
          ) : null}
          <li>
            <Link to="/vocab">單字牌組</Link>
          </li>
          <li>
            <Link to="/sounds">發音表與對比練習</Link>
          </li>
          <li>
            <Link to="/dictation">聽寫</Link>
          </li>
          <li>
            <Link to="/articles">冠詞練習</Link>
          </li>
          <li>
            <Link to="/verbs">動詞練習</Link>
          </li>
          {mistakes ? (
            <li>
              <Link to="/mistakes">錯題本（{mistakes} 題）</Link>
            </li>
          ) : null}
          <li>
            <Link to="/stats">學習紀錄</Link>
          </li>
        </ul>
      </section>
    </div>
  );
}
