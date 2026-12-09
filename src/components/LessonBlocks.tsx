import { Link } from 'react-router-dom';
import type { LessonBlock } from '../data/types';
import { settingsStore } from '../state';
import { useStore } from '../state/store';
import { Rich } from './Rich';
import { SpeakButton, SpeakIcon } from './Speak';
import { Stamp } from './Controls';
import { DrillBlock } from './Drill';

/** 課文的一個區塊（格式見 docs/content-format.md）。變化表、發音對比等區塊由之後的卡加上（I-03～I-05） */
export function LessonBlockView({ block, lessonId, index }: { block: LessonBlock; lessonId: number; index: string }) {
  const settings = useStore(settingsStore);
  switch (block.type) {
    case 'p':
      return (
        <p>
          <Rich text={block.text} />
        </p>
      );
    case 'callout':
      return (
        <div className="callout">
          <Stamp>{block.label}</Stamp>
          <ul>
            {block.items.map((t, i) => (
              <li key={i}>
                <Rich text={t} />
              </li>
            ))}
          </ul>
        </div>
      );
    case 'dialog':
      return (
        <div className="dialog">
          {block.title ? <h3>{block.title}</h3> : null}
          {block.scene ? (
            <p className="scene">
              <Rich text={block.scene} />
            </p>
          ) : null}
          <SpeakButton text={block.lines.map((l) => l.say ?? l.fr).join(' ')} className="play-all">
            播放整段會話
          </SpeakButton>
          <ol className="lines">
            {block.lines.map((l, i) => (
              <li key={i}>
                <span className="who">{l.who}</span>
                <span className="line-it" lang="fr" id={`${index}-l${i}`}>
                  {l.fr}
                </span>
                <SpeakIcon text={l.say ?? l.fr} describedBy={`${index}-l${i}`} />
                {settings.showTranslation ? <span className="line-zh">{l.zh}</span> : null}
              </li>
            ))}
          </ol>
        </div>
      );
    case 'examples':
      return (
        <div className="examples">
          {block.title ? <h3>{block.title}</h3> : null}
          <ul>
            {block.items.map((ex, i) => (
              <li key={i}>
                <span lang="fr" id={`${index}-e${i}`}>
                  {ex.fr}
                </span>
                <SpeakIcon text={ex.say ?? ex.fr} describedBy={`${index}-e${i}`} />
                {settings.showTranslation ? <span className="ex-zh">{ex.zh}</span> : null}
                {ex.note ? (
                  <span className="ex-note">
                    <Rich text={ex.note} />
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      );
    case 'vocab':
      return (
        <div className="vocab-block">
          {block.title ? <h3>{block.title}</h3> : null}
          <ul className="word-list">
            {block.items.map((w, i) => (
              <li key={i}>
                <span lang="fr" className="w-it" id={`${index}-w${i}`}>
                  {w.fr}
                </span>
                <SpeakIcon text={w.fr} describedBy={`${index}-w${i}`} />
                <span className="w-zh">{w.zh}</span>
                {w.note ? (
                  <span className="w-note">
                    <Rich text={w.note} />
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
          {block.items.some((w) => w.id) ? (
            <p>
              <Link className="solo-link" to={`/review/lesson-${lessonId}`}>
                用單字卡練這一課的單字
              </Link>
            </p>
          ) : null}
        </div>
      );
    case 'table':
      return (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {block.head.map((h, i) => (
                  <th key={i} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j}>
                      <Rich text={c} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'drill':
      return <DrillBlock title={block.title} intro={block.intro} items={block.items} />;
  }
}
