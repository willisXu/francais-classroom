import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { LESSON_META, lessonIdOf, lessonMetaById, loadLesson } from '../data/content';
import type { HomeworkItem, Lesson, LessonMeta } from '../data/types';
import { lessonStore, setHomework, setLessonDone } from '../state';
import { useStore } from '../state/store';
import { LessonBlockView } from '../components/LessonBlocks';
import { Rich } from '../components/Rich';
import { Icon } from '../components/Icon';
import { Fr } from '../components/Fr';
import { usePageTitle } from '../lib/title';
import { useFocusRequest } from '../lib/focus';

export default function LessonPage() {
  const { id } = useParams();
  const meta = lessonMetaById(lessonIdOf(id));
  usePageTitle(meta ? `第 ${meta.id} 課 ${meta.title}` : '找不到這一課');
  if (!meta) {
    return (
      <div className="wrap">
        <header className="ph">
          <h1>找不到這一課</h1>
          <p className="lede">
            網址可能打錯了。<Link to="/lessons">回課程列表</Link>
          </p>
        </header>
      </div>
    );
  }
  return <LessonBody key={meta.id} meta={meta} />;
}

function LessonBody({ meta }: { meta: LessonMeta }) {
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    loadLesson(meta.id)
      .then((l) => {
        if (alive) setLesson(l ?? null);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [meta.id]);
  const progress = useStore(lessonStore);
  const done = !!progress.done[meta.id];
  const doneRef = useRef<HTMLButtonElement>(null);
  const focusNext = useFocusRequest();
  const index = LESSON_META.findIndex((l) => l.id === meta.id);
  const prev = LESSON_META[index - 1];
  const next = LESSON_META[index + 1];

  return (
    <div className="wrap lesson-page">
      <header className="ph">
        <p className="eyebrow">
          {meta.unit} · 第 {meta.id} 課{meta.sample ? '（範例）' : ''}
        </p>
        <h1>
          <Fr text={meta.title} /> {meta.headline}
        </h1>
        <p className="lede">{meta.summary}</p>
        <p className="small">約 {meta.minutes} 分鐘</p>
      </header>

      {meta.goals.length ? (
        <section className="block" aria-labelledby="h-goals">
          <h2 id="h-goals">學完能做到</h2>
          <ul>
            {meta.goals.map((g, i) => (
              <li key={i}>
                <Rich text={g} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {failed ? (
        <p className="callout" role="alert">
          這一課載入失敗（可能沒有網路）。請重新整理再試一次。
        </p>
      ) : !lesson ? (
        <p className="loading">載入中…</p>
      ) : (
        <>
          {lesson.sections.map((sec) => (
            <section className="block" key={sec.id} aria-labelledby={`s-${sec.id}`}>
              <h2 id={`s-${sec.id}`}>{sec.title}</h2>
              {sec.blocks.map((b, i) => (
                <LessonBlockView key={i} block={b} lessonId={meta.id} index={`${sec.id}-${i}`} />
              ))}
            </section>
          ))}
          {lesson.homework.length ? (
            <section className="block" aria-labelledby="h-hw">
              <h2 id="h-hw">作業</h2>
              <ol className="homework">
                {lesson.homework.map((hw, i) => (
                  <HomeworkRow key={i} item={hw} hwKey={`${meta.id}:${i}`} checked={!!progress.hw[`${meta.id}:${i}`]} />
                ))}
              </ol>
            </section>
          ) : null}
        </>
      )}

      <section className="block lesson-finish" aria-label="完成這一課">
        {done ? (
          <p>
            <Icon name="check" size={18} /> 這一課已經完成了。
          </p>
        ) : null}
        <button
          type="button"
          ref={doneRef}
          className={`btn ${done ? '' : 'btn-primary'}`}
          onClick={() => {
            setLessonDone(meta.id, !done);
            focusNext(doneRef);
          }}
        >
          {done ? '改回未完成' : '完成這一課'}
        </button>
        <div className="btn-row">
          {prev ? (
            <Link className="btn" to={`/lessons/${prev.id}`}>
              上一課
            </Link>
          ) : null}
          {next ? (
            <Link className="btn" to={`/lessons/${next.id}`}>
              下一課 <Icon name="arrow-right" size={17} />
            </Link>
          ) : null}
          <Link className="btn" to="/lessons">
            課程列表
          </Link>
        </div>
      </section>
    </div>
  );
}

function HomeworkRow({ item, hwKey, checked }: { item: HomeworkItem; hwKey: string; checked: boolean }) {
  const text = typeof item === 'string' ? item : item.text;
  const extra = typeof item === 'string' ? null : item;
  return (
    <li>
      <label className="hw-check">
        <input type="checkbox" checked={checked} onChange={(e) => setHomework(hwKey, e.target.checked)} />
        <span>
          <Rich text={text} />
        </span>
      </label>
      {extra && (extra.answers?.length || extra.check?.length) ? (
        <details className="hw-answer">
          <summary>參考答案與自我檢查</summary>
          {extra.answers?.length ? (
            <ul>
              {extra.answers.map((a, i) => (
                <li key={i}>
                  <Fr text={a} />
                </li>
              ))}
            </ul>
          ) : null}
          {extra.check?.length ? (
            <ul className="small">
              {extra.check.map((c, i) => (
                <li key={i}>
                  <Rich text={c} />
                </li>
              ))}
            </ul>
          ) : null}
        </details>
      ) : null}
    </li>
  );
}
