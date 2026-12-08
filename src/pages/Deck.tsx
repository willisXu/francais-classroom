import { useDeferredValue, useId, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { DECKS } from '../data/content';
import type { VocabItem } from '../data/types';
import { srsStore } from '../state';
import { useStore } from '../state/store';
import type { CardState } from '../lib/srs';
import { POS_LABEL, speechText } from '../lib/vocab';
import { searchKey } from '../lib/text.mjs';
import { cardWithArticle } from '../lib/french.mjs';
import { SpeakIcon } from '../components/Speak';
import { GenderMark } from '../components/CardBack';
import { Fr } from '../components/Fr';
import { usePageTitle } from '../lib/title';
import { useNow } from '../lib/useNow';

function statusOf(c: CardState | undefined, now: number): { label: string; cls: string } {
  if (!c || c.reps === 0) return { label: '新卡', cls: 's-new' };
  if (c.step >= 0) return { label: '學習中', cls: 's-learn' };
  if (c.ivl >= 21) return { label: '熟卡', cls: 's-mature' };
  return { label: c.due <= now ? '到期' : '複習中', cls: 's-rev' };
}

/** 搜尋用的寫法（src/lib/text.mjs 的 searchKey）：不用打重音、撇號的各種寫法都當成直的（搜 s’app 找得到 s'appeler、搜 l’eau 找得到 eau） */
const fold = searchKey;

export default function Deck() {
  const { deck = '' } = useParams();
  const d = DECKS.find((x) => x.id === deck);
  usePageTitle(d ? d.title : '找不到這個牌組');
  const now = useNow();
  const srs = useStore(srsStore);
  const [q, setQ] = useState('');
  const query = useDeferredValue(fold(q.trim()));
  const searchId = useId();
  const items = useMemo(
    () => (d?.items ?? []).filter((it) => !query || fold(`${cardWithArticle(it) ?? ''} ${it.lemma} ${it.zh} ${it.ex?.fr ?? ''}`).includes(query)),
    [d, query],
  );
  if (!d) {
    return (
      <div className="wrap">
        <header className="ph">
          <h1>找不到這個牌組</h1>
          <p className="lede">
            網址可能打錯了。<Link to="/vocab">回單字牌組</Link>
          </p>
        </header>
      </div>
    );
  }
  return (
    <div className="wrap deck-page">
      <header className="ph">
        <p className="eyebrow">
          <Link to="/vocab">單字牌組</Link>
        </p>
        <h1>{d.title}</h1>
        <p className="lede">{d.description}</p>
        <div className="btn-row">
          <Link className="btn btn-primary" to={`/review/${d.id}`}>
            複習這個牌組
          </Link>
        </div>
      </header>
      <div className="set-row">
        <label className="set-l" htmlFor={searchId}>
          搜尋
        </label>
        <input id={searchId} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="法文或中文（不用打重音符號）" />
      </div>
      <p className="small" aria-live="polite">
        {query ? `找到 ${items.length} 個字` : `共 ${d.count} 個字`}
      </p>
      <ul className="vocab-list">
        {items.map((it) => (
          <VocabRow key={it.id} item={it} status={statusOf(srs.cards[it.id], now)} />
        ))}
      </ul>
    </div>
  );
}

/** 牌組裡的一個字：名詞加上推導出的冠詞（le café、l'eau、la plage、le héros；稱呼 madame 不加）與陰陽性標記 */
export function VocabRow({ item, status }: { item: VocabItem; status: { label: string; cls: string } }) {
  return (
    <li className="card vocab-row">
      <SpeakIcon text={speechText(item)} label={`播放 ${item.lemma}`} />
      <div>
        <p className="v-fr">
          <span lang="fr">{cardWithArticle(item) ?? item.lemma}</span> <GenderMark item={item} />
        </p>
        <p className="v-zh">
          {item.zh} <span className="small">· {POS_LABEL[item.pos]}</span>
        </p>
        {item.ex ? (
          <p className="small">
            <Fr text={item.ex.fr} /> {item.ex.zh}
          </p>
        ) : null}
      </div>
      <span className={`pill ${status.cls}`}>{status.label}</span>
    </li>
  );
}
