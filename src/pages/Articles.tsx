/**
 * 冠詞練習（#/articles）：定冠詞、不定冠詞、部分冠詞、否定後的 de、à／de 的縮合、看字尾猜陰陽性，一輪 12 題（每種兩題）。
 * 題目在 src/lib/articleDrill.ts，答案一律由 src/lib/french.mjs 推導；名詞是 src/data/article-nouns.json 的 A1 常用名詞
 * 加上課程單字卡的名詞。答完說明為什麼（eau 是陰性、母音開頭 → l'eau）。
 * 每一題第一次作答記一次學習紀錄（article，首頁「今天的任務」的冠詞看它；再來一輪、同一題又出現都不再記：onceEach）；
 * 答錯的題目進錯題本（state 的 recordArticleMiss，鍵是 article:題目的 id）。
 * 沒有法文語音時照常練（答完的發音鍵不顯示）。
 */
import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { allArticleNouns, articleRound, KIND_LABEL, ROUND_KINDS } from '../lib/articleDrill';
import { onceEach } from '../lib/once';
import { useFocusRequest } from '../lib/focus';
import { noFrenchVoice, useSpeech } from '../lib/speech';
import { usePageTitle } from '../lib/title';
import { logActivity, recordArticleMiss } from '../state';
import { SpeakIcon } from '../components/Speak';
import { Fr } from '../components/Fr';

export default function Articles() {
  usePageTitle('冠詞練習');
  const nouns = useMemo(() => allArticleNouns(), []);
  const voice = !noFrenchVoice(useSpeech());
  // 這次打開頁面已經記過學習紀錄的題目：「再來一輪」、同一題又出現都不再記
  const [shouldLog] = useState(() => onceEach());
  const focus = useFocusRequest();
  const [round, setRound] = useState(() => articleRound(nouns));
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [right, setRight] = useState(0);
  const [missed, setMissed] = useState(0);
  const resultRef = useRef<HTMLDivElement>(null);
  const questionRef = useRef<HTMLDivElement>(null);
  const q = round[at];

  const choose = (option: string) => {
    if (!q || picked) return;
    setPicked(option);
    if (option === q.answer) setRight((n) => n + 1);
    else {
      // 答錯的題目進錯題本（之後在錯題本按「記住了」才拿掉）
      recordArticleMiss(q.id);
      setMissed((n) => n + 1);
    }
    if (shouldLog(q.id)) logActivity('article');
    focus(resultRef);
  };
  const next = () => {
    setAt((n) => n + 1);
    setPicked(null);
    // 下一題：焦點放到題目（讀螢幕軟體先念題目，再按 Tab 到選項）
    focus(at + 1 < round.length ? questionRef : resultRef);
  };
  const restart = () => {
    setRound(articleRound(nouns));
    setAt(0);
    setPicked(null);
    setRight(0);
    setMissed(0);
    focus(questionRef);
  };

  return (
    <div className="wrap articles-page">
      <header className="ph">
        <p className="eyebrow">冠詞</p>
        <h1>冠詞練習</h1>
        <p className="lede">
          法文的冠詞看名詞的陰陽性、單複數，和<strong>緊接的下一個字</strong>怎麼開頭（母音、h muet 要省略：l'eau、d'eau）。一輪 {ROUND_KINDS.length}{' '}
          題：定冠詞、不定冠詞、部分冠詞、否定後的 de、à 和 de 的縮合、看字尾猜陰陽性各兩題，答完說明為什麼。
        </p>
      </header>
      {q ? (
        <div className="card article-card">
          <div ref={questionRef} tabIndex={-1} id="art-q" className="article-q">
            <p className="dq-n">
              第 {at + 1}／{round.length} 題 · {KIND_LABEL[q.kind]}
            </p>
            <p className="article-prompt">
              <Fr text={q.prompt} />
            </p>
            <p className="dq-zh">{q.zh}</p>
          </div>
          <div className="dq-opts" role="group" aria-labelledby="art-q">
            {q.options.map((o) => (
              <button
                key={o}
                type="button"
                className={`dq-opt${picked && o === q.answer ? ' is-right' : ''}${picked === o && o !== q.answer ? ' is-wrong' : ''}`}
                aria-disabled={picked ? true : undefined}
                onClick={() => choose(o)}
              >
                <Fr text={o} />
                {picked && o === q.answer ? <span className="sr-only">（正確答案）</span> : null}
                {picked === o ? <span className="sr-only">（你的答案）</span> : null}
              </button>
            ))}
          </div>
          {picked ? (
            <div ref={resultRef} tabIndex={-1} className={`drill-verdict ${picked === q.answer ? 'is-ok' : 'is-ng'}`} role="status">
              <p>
                <strong>{picked === q.answer ? '對了！' : '不對。'}</strong>
                {picked === q.answer ? null : '這一題收進錯題本了。'}
              </p>
              <p className="article-full">
                <Fr className="dict-answer" text={q.full} />
                {voice ? <SpeakIcon text={q.full} label={`播放 ${q.full}`} /> : null}
              </p>
              <p>{q.why}</p>
              <div className="btn-row">
                <button type="button" className="btn btn-sm btn-primary" onClick={next}>
                  {at + 1 < round.length ? '下一題' : '看這一輪的結果'}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <div ref={resultRef} tabIndex={-1} className="card article-card" role="status">
          <p className="dict-done">
            這一輪答對 {right}／{round.length} 題。
          </p>
          {missed ? (
            <p>
              答錯的 {missed} 題收在<Link to="/mistakes">錯題本</Link>，附上為什麼。
            </p>
          ) : null}
          <div className="btn-row">
            <button type="button" className="btn btn-primary" onClick={restart}>
              再來一輪
            </button>
          </div>
        </div>
      )}
      <p className="small">
        也可以練<Link to="/sounds">發音</Link>或<Link to="/dictation">聽寫</Link>；冠詞和名詞也寫在每張單字卡的背面（<Link to="/vocab">單字牌組</Link>）。
      </p>
    </div>
  );
}
