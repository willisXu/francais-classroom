import { Link } from 'react-router-dom';
import { DECKS } from '../data/content';
import { NEW_PER_DAY_OPTIONS, lessonStore, settingsStore, srsStore, updateSettings } from '../state';
import { useStore } from '../state/store';
import { deckStats, dueToday } from '../lib/srs';
import { studyDayKey } from '../lib/date';
import { nextLesson } from '../lib/progress';
import { unseenCount } from '../lib/vocab';
import { Meter } from '../components/Controls';
import { Icon } from '../components/Icon';
import { usePageTitle } from '../lib/title';
import { useNow } from '../lib/useNow';
import type { ReviewLinkState } from './Review';

export default function Vocab() {
  usePageTitle('單字牌組');
  const now = useNow();
  const srs = useStore(srsStore);
  const settings = useStore(settingsStore);
  const lessons = useStore(lessonStore);
  const day = srs.days[studyDayKey(now)] ?? { reviews: 0, fresh: 0, rev: 0, forgot: 0 };
  const newLeft = Math.min(unseenCount(srs.cards), Math.max(0, settings.newPerDay - day.fresh));
  const all = deckStats(srs.cards, DECKS.flatMap((d) => d.items.map((it) => it.id)), now);
  const plan = dueToday(all.due, all.dueReview, settings.reviewPerDay, day.rev);
  const current = nextLesson(lessons);

  return (
    <div className="wrap vocab-page">
      <header className="ph">
        <p className="eyebrow">單字</p>
        <h1>單字牌組</h1>
        <p className="lede">用間隔複習記單字：快忘記的時候再出現一次，記得越牢，間隔越長。</p>
      </header>

      <section className="card review-cta" aria-labelledby="h-all">
        <h2 id="h-all">全部牌組</h2>
        <p>
          {plan.todo ? `今天要複習 ${plan.todo} 張` : '今天沒有到期的卡片'}
          {newLeft ? `，還可以學 ${newLeft} 張新卡` : ''}。
          {plan.held ? ` 還有 ${plan.held} 張到期，之後幾天會陸續出現。` : ''}
        </p>
        <div className="btn-row">
          <Link className="btn btn-primary" to="/review/all">
            開始複習 <Icon name="arrow-right" size={17} />
          </Link>
          {plan.held ? (
            <Link className="btn" to="/review/all" state={{ more: true } satisfies ReviewLinkState}>
              再複習一些
            </Link>
          ) : null}
          {current?.words.length ? (
            <Link className="btn" to={`/review/lesson-${current.id}`}>
              第 {current.id} 課的單字
            </Link>
          ) : null}
        </div>
        <div className="set-row">
          <label className="set-l" htmlFor="v-newper">
            每天新卡
          </label>
          <select id="v-newper" value={settings.newPerDay} onChange={(e) => updateSettings({ newPerDay: Number(e.target.value) })}>
            {NEW_PER_DAY_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n} 張
              </option>
            ))}
          </select>
        </div>
      </section>

      <section className="block" aria-labelledby="h-decks">
        <h2 id="h-decks">牌組</h2>
        <ul className="deck-list">
          {DECKS.map((d) => {
            const s = deckStats(srs.cards, d.items.map((it) => it.id), now);
            return (
              <li key={d.id} className="card deck">
                <Link to={`/vocab/${d.id}`} className="deck-title">
                  {d.title}
                </Link>
                <p className="small">{d.description}</p>
                <span className="meter">
                  <Meter value={s.seen} max={d.count} label={`${d.title}學過`} />
                  <span className="meter-num">
                    {s.seen}/{d.count}
                  </span>
                </span>
                <p className="small">
                  到期 {s.due} 張 · 熟卡 {s.mature} 張
                </p>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
