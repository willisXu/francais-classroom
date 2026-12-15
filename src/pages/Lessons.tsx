import { Link } from 'react-router-dom';
import { LESSON_META } from '../data/content';
import { lessonStore } from '../state';
import { useStore } from '../state/store';
import { lessonsDone, nextLesson } from '../lib/progress';
import { Icon } from '../components/Icon';
import { usePageTitle } from '../lib/title';
import { Fr } from '../components/Fr';

export default function Lessons() {
  usePageTitle('課程');
  const progress = useStore(lessonStore);
  const next = nextLesson(progress);
  const units = [...new Set(LESSON_META.map((l) => l.unit))];
  return (
    <div className="wrap lessons-page">
      <header className="ph">
        <p className="eyebrow">課程</p>
        <h1>從零開始的法文</h1>
        <p className="lede">
          從打招呼開始，一路學到 A1、A2 兩個程度，主題是旅遊和日常生活。完成 {lessonsDone(progress)}／{LESSON_META.length} 課。
        </p>
        <p>
          還不熟字母怎麼念？先看<Link to="/sounds">發音表</Link>；上過的課可以拿來<Link to="/dictation">聽寫</Link>；le、la、du、au 這些冠詞到<Link to="/articles">冠詞練習</Link>練，動詞怎麼變到<Link to="/verbs">動詞練習</Link>練。
        </p>
      </header>
      {units.map((unit) => (
        <section className="block" key={unit} aria-labelledby={`u-${unit}`}>
          <h2 id={`u-${unit}`}>{unit}</h2>
          <ol className="lesson-list">
            {LESSON_META.filter((l) => l.unit === unit).map((l) => (
              <li key={l.id}>
                <Link className={`card lesson-item ${progress.done[l.id] ? 'is-done' : ''}`} to={`/lessons/${l.id}`}>
                  <span className="lesson-num">{l.id}</span>
                  <span>
                    <Fr className="lesson-title" text={l.title} />
                    <span className="lesson-sub">
                      {l.headline}
                      {l.sample ? '（範例）' : ''}
                    </span>
                  </span>
                  {progress.done[l.id] ? (
                    <span className="lesson-done">
                      <Icon name="check" size={16} />
                      <span className="sr-only">已完成</span>
                    </span>
                  ) : next?.id === l.id ? (
                    <span className="pill pill-accent">下一課</span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ))}
      {!LESSON_META.length ? <p className="muted">課程還沒有內容。</p> : null}
    </div>
  );
}
