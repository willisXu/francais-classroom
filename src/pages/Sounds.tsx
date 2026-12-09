/**
 * 發音表（#/sounds）：規則表（中文說明當起點，國際音標 IPA 預設顯示、開關記在設定）＋對比練習（聽一個字選是哪一個）。
 * 規則與例字在 src/data/sounds.json（程式卡維護）。對比練習聽錯的那一組收進錯題本（state 的 recordSoundMiss）；
 * 學習紀錄每一題只記一次（onceEach）；同一輪不重複出同一題（src/lib/sounds.ts 的 nextContrast），答幾題就記幾次。
 * 沒有法文語音時頁面照常可以看：發音鍵換成說明卡（NoVoiceHint；例字改成一般的字、對比練習先不出題）。
 * 只有加拿大法文語音時照樣念，說明卡提示口音不同。有法文語音時提示聽不到先看靜音開關與音量（MuteHint）。
 * 例字鍵在觸控螢幕上至少 44×44（src/styles/app.css 的 .snd-ex .say-inline，tests/layout-rules.test.ts 檢查）。
 */
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import data from '../data/sounds.json';
import { nextContrast, ipaText, type ContrastQuestion } from '../lib/sounds';
import { onceEach } from '../lib/once';
import { useFocusRequest } from '../lib/focus';
import { noFrenchVoice, speak, useSpeech } from '../lib/speech';
import { usePageTitle } from '../lib/title';
import { logActivity, recordSoundMiss, settingsStore, updateSettings } from '../state';
import { useStore } from '../state/store';
import { Switch } from '../components/Controls';
import { MuteHint, NoVoiceHint } from '../components/NoVoiceHint';
import { SayInline } from '../components/Speak';
import { Fr } from '../components/Fr';

type Word = { fr: string; zh: string; ipa?: string };
type Contrast = { id: string; hint: string; words: Word[] };

const isZh = (s: string) => /\p{Script=Han}/u.test(s);

/** 一個例字：有法文語音時點了會念；沒有時是一般的字（發音鍵換成頁面上方的說明卡） */
function Example({ word, ipa, voice }: { word: Word; ipa: boolean; voice: boolean }) {
  return (
    <li>
      {voice ? <SayInline text={word.fr} /> : <Fr className="snd-fr" text={word.fr} />}
      {ipa && word.ipa ? <span className="snd-ipa"> [{word.ipa}]</span> : null} <span className="snd-zh">{word.zh}</span>
    </li>
  );
}

export default function Sounds() {
  usePageTitle('發音表');
  const settings = useStore(settingsStore);
  const ipa = settings.showIpa;
  const voice = !noFrenchVoice(useSpeech());
  return (
    <div className="wrap sounds-page">
      <header className="ph">
        <p className="eyebrow">發音</p>
        <h1>法文怎麼念</h1>
        <p className="lede">
          法文的拼字和念法很有規律：記住下面幾張表，沒看過的字也念得出來。中文說明只是起點，點例字聽真正的念法。
        </p>
      </header>
      <NoVoiceHint />
      <MuteHint />
      <div className="sounds-tools">
        <Switch id="snd-ipa" checked={ipa} onChange={(v) => updateSettings({ showIpa: v })}>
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
                    {ipa ? <td className="snd-ipa">{ipaText(r.ipa)}</td> : null}
                    <td>
                      <ul className="snd-ex">
                        {r.examples.map((e: Word) => (
                          <Example key={e.fr} word={e} ipa={ipa} voice={voice} />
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
      {voice ? (
        <ContrastPractice groups={data.contrasts} ipa={ipa} />
      ) : (
        <section className="block" aria-labelledby="h-pairs">
          <h2 id="h-pairs">對比練習：聽聽看是哪一個</h2>
          <p className="muted">對比練習要聽得到法文語音。照上面的說明下載法文語音後，重新開啟這一頁就能練。</p>
        </section>
      )}
      <section className="block" aria-labelledby="h-snd-next">
        <h2 id="h-snd-next">接著練</h2>
        <p>
          聽一句學過的句子，把它打出來：<Link to="/dictation">聽寫</Link>。
        </p>
      </section>
    </div>
  );
}

function ContrastPractice({ groups, ipa }: { groups: Contrast[]; ipa: boolean }) {
  const focus = useFocusRequest();
  const sizes = groups.map((g) => g.words.length);
  // 這次打開頁面出過的題目（照順序）：同一輪不重複出同一題，今天的任務「對比練習 5 題」答 5 題就記滿 5 次
  const [asked, setAsked] = useState<ContrastQuestion[]>(() => [nextContrast(sizes, [])]);
  const q = asked[asked.length - 1];
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState({ right: 0, total: 0 });
  // 這次打開頁面已經記過學習紀錄的題目：隨機又出到同一題不再記
  const [shouldLog] = useState(() => onceEach());
  const firstRef = useRef<HTMLButtonElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const group = groups[q.group];
  const target = group.words[q.which];
  const done = picked !== null;
  const play = (w: Word, rate?: number) => speak(w.fr, rate ? { rate } : {});
  const choose = (i: number) => {
    if (done) return;
    setPicked(i);
    const ok = i === q.which;
    setScore((s) => ({ right: s.right + (ok ? 1 : 0), total: s.total + 1 }));
    // 聽錯的那一組進錯題本（之後在錯題本按「記住了」才拿掉）
    if (!ok) recordSoundMiss(group.id);
    if (shouldLog(`${group.id}-${q.which}`)) logActivity('sound');
    // 焦點放到結果（讀螢幕軟體才念得到），下一題的按鈕在它裡面
    focus(resultRef);
  };
  const next = () => {
    const nq = nextContrast(sizes, asked);
    setAsked((a) => [...a, nq]);
    setPicked(null);
    // 按「下一題」是使用者的操作，可以直接出聲：馬上念下一題
    play(groups[nq.group].words[nq.which]);
    focus(firstRef);
  };
  return (
    <section className="block" aria-labelledby="h-pairs">
      <h2 id="h-pairs">對比練習：聽聽看是哪一個</h2>
      <p>
        按「播放」聽一個字，選出你聽到的是哪一個。聽錯的那一組會收進<Link to="/mistakes">錯題本</Link>。
      </p>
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
          {group.words.map((w, i) => (
            <button
              key={w.fr}
              ref={i === 0 ? firstRef : undefined}
              type="button"
              className={`dq-opt${done && i === q.which ? ' is-right' : ''}${picked === i && i !== q.which ? ' is-wrong' : ''}`}
              aria-disabled={done ? true : undefined}
              onClick={() => choose(i)}
            >
              <Fr text={w.fr} /> <span className="contrast-zh">{w.zh}</span>
              {done && i === q.which ? <span className="sr-only">（念的是這個）</span> : null}
              {picked === i ? <span className="sr-only">（你選的）</span> : null}
            </button>
          ))}
        </div>
        {done ? (
          <div ref={resultRef} tabIndex={-1} className={`drill-verdict ${picked === q.which ? 'is-ok' : 'is-ng'}`} role="status">
            <p>
              {picked === q.which ? '對了！' : '不對。'}念的是 <Fr className="contrast-word" text={target.fr} />（{target.zh}）。{group.hint}。
            </p>
            <p className="small">每個字都聽聽看：</p>
            <ul className="snd-ex">
              {group.words.map((w) => (
                <Example key={w.fr} word={w} ipa={ipa} voice />
              ))}
            </ul>
            <div className="btn-row">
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
