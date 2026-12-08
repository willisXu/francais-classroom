import { Link } from 'react-router-dom';
import { vocabById } from '../data/content';
import { clearVocabMiss, missStore, srsStore } from '../state';
import { useStore } from '../state/store';
import { vocabMistakes } from '../lib/mistakes';
import { speechText } from '../lib/vocab';
import { SpeakIcon } from '../components/Speak';
import { CardBack, GenderMark } from '../components/CardBack';
import { Fr } from '../components/Fr';
import { usePageTitle } from '../lib/title';

export default function Mistakes() {
  usePageTitle('錯題本');
  const misses = useStore(missStore);
  const srs = useStore(srsStore);
  const list = vocabMistakes(misses, srs.cards).filter((m) => vocabById(m.id));
  return (
    <div className="wrap mistakes-page">
      <header className="ph">
        <p className="eyebrow">錯題本</p>
        <h1>常忘的單字</h1>
        <p className="lede">複習時按過「忘記了」的單字會集中在這裡。記住了就按「記住了」，之後再忘記才會回來；變成熟卡也會自動拿掉。</p>
      </header>
      {list.length ? (
        <ul className="mistake-list">
          {list.map((m) => {
            const it = vocabById(m.id)!;
            return (
              <li key={m.id} className="card mistake">
                <div className="mistake-head">
                  <span className="v-fr">
                    <Fr text={it.lemma} /> <GenderMark item={it} />
                  </span>
                  <SpeakIcon text={speechText(it)} label={`播放 ${it.lemma}`} />
                  <span className="small">忘記 {m.n} 次</span>
                </div>
                <CardBack item={it} />
                <button type="button" className="btn btn-sm" onClick={() => clearVocabMiss(m.id)}>
                  記住了
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="muted">
          目前沒有常忘的單字。去<Link to="/review/all">複習單字卡</Link>吧。
        </p>
      )}
    </div>
  );
}
