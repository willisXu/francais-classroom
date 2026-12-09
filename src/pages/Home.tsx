import { Link } from 'react-router-dom';
import { LESSON_META } from '../data/content';
import { activityStore, currentClockState, lessonStore, missStore, settingsStore, srsStore } from '../state';
import { useStore } from '../state/store';
import { lessonsDone, nextLesson, streak } from '../lib/progress';
import { greeting, todayTasks } from '../lib/today';
import { mistakeCount } from '../lib/mistakes';
import { Icon } from '../components/Icon';
import { Bravo } from '../components/Bravo';
import { ClockNote } from '../components/ClockNote';
import { usePageTitle } from '../lib/title';
import { useNow } from '../lib/useNow';
import { nowMs } from '../lib/date';

export default function Home() {
  usePageTitle('今天的學習');
  const now = useNow();
  const activity = useStore(activityStore);
  const lessons = useStore(lessonStore);
  const srs = useStore(srsStore);
  const misses = useStore(missStore);
  const settings = useStore(settingsStore);
  const clock = currentClockState(nowMs());
  const tasks = todayTasks({ activity, lessons, srs, newPerDay: settings.newPerDay, reviewPerDay: settings.reviewPerDay, now });
  const allDone = tasks.length > 0 && tasks.every((t) => t.done);
  const next = nextLesson(lessons);
  const days = streak(activity, now);
  const mistakes = mistakeCount(misses, srs.cards);

  return (
    <div className="wrap home">
      <header className="ph">
        <p className="eyebrow">今日</p>
        <h1>
          <span lang="fr">{greeting(now)}</span> 今天的學習
        </h1>
        <p className="lede">
          {days ? `已經連續學習 ${days} 天。` : '每天一點點：上一課、練發音和冠詞、複習單字卡。'}
          完成 {lessonsDone(lessons)}／{LESSON_META.length} 課。
        </p>
      </header>

      {clock.kind !== 'ok' ? <ClockNote state={clock} now={nowMs()} /> : null}

      <section className="block" aria-labelledby="h-today">
        <h2 id="h-today">今天的任務</h2>
        {allDone ? (
          <div className="today-done">
            <Bravo />
            <p>今天的任務都完成了！</p>
          </div>
        ) : null}
        <ul className="tasks">
          {tasks.map((t) => (
            <li key={t.id} className={`card task ${t.done ? 'is-done' : ''}`}>
              <span className="task-check" aria-hidden="true">
                {t.done ? <Icon name="check" size={18} /> : null}
              </span>
              <span className="task-body">
                <span className="task-title">
                  {t.title}
                  {t.done ? <span className="sr-only">（完成）</span> : null}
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
        {!tasks.length ? <p className="muted">課程還沒有內容。</p> : null}
      </section>

      <section className="block" aria-labelledby="h-next">
        <h2 id="h-next">接下來</h2>
        <ul className="link-list">
          {next ? (
            <li>
              <Link to={`/lessons/${next.id}`}>
                第 {next.id} 課 <span lang="fr">{next.title}</span>：{next.headline}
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
