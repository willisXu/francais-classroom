/**
 * 發音表（#/sounds）：規則表（中文近似音當起點，IPA 可以打開）＋對比練習（聽了選是哪一個）。
 * 規則與例字在 src/data/sounds.json（程式卡維護）。沒有法文語音時頁面照常可以看，只是聽不到。
 */
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import data from '../data/sounds.json';
import { nextContrast, onceEach } from '../lib/dictation';
import { useFocusRequest } from '../lib/focus';
import { speak } from '../lib/speech';
import { usePageTitle } from '../lib/title';
import { logActivity } from '../state';
import { Switch } from '../components/Controls';
import { NoVoiceHint } from '../components/NoVoiceHint';
import { SayInline } from '../components/Speak';

type Word = { fr: string; zh: string };

const isZh = (s: string) => /\p{Script=Han}/u.test(s);

export default function Sounds() {
  usePageTitle('發音表');
  const [ipa, setIpa] = useState(false);
  return (
    <div className="wrap sounds-page">
      <header className="ph">
        <p className="eyebrow">發音</p>
        <h1>法文怎麼念</h1>
        <p className="lede">法文很多字母不念、幾個字母合起來念一個音，記住下面幾條規則，就能念出沒看過的字。中文近似音只是起點，點例字聽真正的念法。</p>
      </header>
      <NoVoiceHint />
      <div className="sounds-tools">
        <Switch id="snd-ipa" checked={ipa} onChange={setIpa}>
          顯示國際音標（IPA）
        </Switch>
      </div>
      {data.groups.map((g) => (
        <section key={g.id} className="block" aria-labelledby={`h-${g.id}`}>
          <h2 id={`h-${g.id}`}>{g.title}</h2>
          {g.intro ? <p>{g.intro}</p> : null}
          <div className="table-scroll" tabIndex={0} role="region" aria-label={`${g.title}（表格）`}>
            <table className="sound-table">
              <thead>
                <tr>
                  <th scope="col">寫法</th>
                  <th scope="col">怎麼念</th>
                  {ipa ? <th scope="col">IPA</th> : null}
                  <th scope="col">例字</th>
                </tr>
              </thead>
              <tbody>
                {g.rules.map((r) => (
                  <tr key={r.spell}>
                    <th scope="row" className="snd-spell" lang={isZh(r.spell) ? undefined : 'fr'}>
                      {r.spell}
                    </th>
                    <td>{r.approx}</td>
                    {ipa ? <td className="snd-ipa">[{r.ipa}]</td> : null}
                    <td>
                      <ul className="snd-ex">
                        {r.examples.map((e) => (
                          <li key={e.fr}>
                            <SayInline text={e.fr} /> <span className="snd-zh">{e.zh}</span>
                          </li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      <ContrastPractice pairs={data.pairs} />
      <section className="block" aria-labelledby="h-snd-next">
        <h2 id="h-snd-next">接著練</h2>
        <p>
          聽一句學過的句子，把它打出來：<Link to="/dictation">聽寫</Link>。
        </p>
      </section>
    </div>
  );
}

function ContrastPractice({ pairs }: { pairs: { a: Word; b: Word }[] }) {
  const focus = useFocusRequest();
  const [q, setQ] = useState(() => nextContrast(pairs.length, null));
  const [picked, setPicked] = useState<'a' | 'b' | null>(null);
  const [score, setScore] = useState({ right: 0, total: 0 });
  const [shouldLog] = useState(() => onceEach());
  const firstRef = useRef<HTMLButtonElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const pair = pairs[q.pair];
  const target = pair[q.which];
  const play = (word: Word, rate?: number) => speak(word.fr, rate ? { rate } : {});
  const choose = (w: 'a' | 'b') => {
    if (picked) return;
    setPicked(w);
    setScore((s) => ({ right: s.right + (w === q.which ? 1 : 0), total: s.total + 1 }));
    // 隨機又出到同一題時不再記學習紀錄（這次打開頁面每一題只記一次）
    if (shouldLog(`${q.pair}-${q.which}`)) logActivity('sound');
    focus(resultRef);
  };
  const next = () => {
    const nq = nextContrast(pairs.length, q);
    setQ(nq);
    setPicked(null);
    // 按「下一題」是使用者的操作，可以直接出聲：馬上念下一題
    play(pairs[nq.pair][nq.which]);
    focus(firstRef);
  };
  return (
    <section className="block" aria-labelledby="h-pairs">
      <h2 id="h-pairs">對比練習：聽聽看是哪一個</h2>
      <p>按「播放」聽一個字，選出你聽到的是哪一個。注意 u 和 ou、三種鼻音、le 和 les 的差別。</p>
      <div className="card contrast">
        <div className="btn-row">
          <button type="button" className="btn btn-primary" onClick={() => play(target)}>
            播放
          </button>
          <button type="button" className="btn" onClick={() => play(target, 0.6)}>
            慢速
          </button>
          <span className="small">
            答對 {score.right}／{score.total}
          </span>
        </div>
        <div className="dq-opts" role="group" aria-label="你聽到的是">
          {(['a', 'b'] as const).map((w) => (
            <button
              key={w}
              ref={w === 'a' ? firstRef : undefined}
              type="button"
              className={`dq-opt${picked && w === q.which ? ' is-right' : ''}${picked === w && w !== q.which ? ' is-wrong' : ''}`}
              aria-disabled={picked ? true : undefined}
              onClick={() => choose(w)}
            >
              <span lang="fr">{pair[w].fr}</span> <span className="contrast-zh">{pair[w].zh}</span>
              {picked && w === q.which ? <span className="sr-only">（念的是這個）</span> : null}
              {picked === w ? <span className="sr-only">（你選的）</span> : null}
            </button>
          ))}
        </div>
        {picked ? (
          <div ref={resultRef} tabIndex={-1} className={`drill-verdict ${picked === q.which ? 'is-ok' : 'is-ng'}`} role="status">
            <p>
              {picked === q.which ? '對了！' : '不對。'}念的是 <strong lang="fr">{target.fr}</strong>（{target.zh}）。
            </p>
            <div className="btn-row">
              <button type="button" className="btn btn-sm" onClick={() => play(pair[q.which === 'a' ? 'b' : 'a'])}>
                聽另一個字
              </button>
              <button type="button" className="btn btn-sm btn-primary" onClick={next}>
                下一題
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
