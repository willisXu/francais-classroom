/**
 * 冠詞練習（#/articles）：定冠詞、不定冠詞、複數、形容詞一致、介系詞＋冠詞，一輪 10 題（每種兩題）。
 * 題目在 src/lib/articleDrill.ts，答案一律由 src/lib/french.mjs 推導；名詞是課程單字卡的名詞加上
 * src/data/article-nouns.json 的 A1 常用名詞。每一題第一次作答記一次學習紀錄（article），再來一輪不再記。
 */
import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import nounData from '../data/article-nouns.json';
import { DECKS } from '../data/content';
import { articleNouns, articleRound, KIND_LABEL, type ArticleAdjective, type ArticleNoun } from '../lib/articleDrill';
import { onceEach } from '../lib/dictation';
import { useFocusRequest } from '../lib/focus';
import { usePageTitle } from '../lib/title';
import { logActivity } from '../state';
import { SpeakIcon } from '../components/Speak';

const ADJECTIVES = nounData.adjectives as ArticleAdjective[];

export default function Articles() {
  usePageTitle('冠詞練習');
  const nouns = useMemo(() => articleNouns(nounData.nouns as ArticleNoun[], DECKS.flatMap((d) => d.items)), []);
  // 這次打開頁面已經記過學習紀錄的題目：「再來一輪」、同一題又出現都不再記
  const [shouldLog] = useState(() => onceEach());
  const focus = useFocusRequest();
  const [round, setRound] = useState(() => articleRound(nouns, ADJECTIVES));
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [right, setRight] = useState(0);
  const resultRef = useRef<HTMLDivElement>(null);
  const questionRef = useRef<HTMLDivElement>(null);
  const q = round[at];

  const choose = (option: string) => {
    if (!q || picked) return;
    setPicked(option);
    if (option === q.answer) setRight((n) => n + 1);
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
    setRound(articleRound(nouns, ADJECTIVES));
    setAt(0);
    setPicked(null);
    setRight(0);
    focus(questionRef);
  };

  return (
    <div className="wrap articles-page">
      <header className="ph">
        <p className="eyebrow">冠詞</p>
        <h1>冠詞練習</h1>
        <p className="lede">
          法文的冠詞看<strong>緊接的下一個字</strong>的開頭和名詞的陰陽性、單複數。一輪 10 題：定冠詞、不定冠詞、名詞複數、形容詞、à／de 和冠詞的縮合各兩題。
        </p>
      </header>
      {q ? (
        <div className="card article-card">
          <div ref={questionRef} tabIndex={-1} id="art-q" className="article-q">
            <p className="dq-n">
              第 {at + 1}／{round.length} 題 · {KIND_LABEL[q.kind]}
            </p>
            <p className="article-prompt" lang="fr">
              {q.prompt}
            </p>
            <p className="dq-zh">
              {q.zh}
              {q.hint ? (
                <>
                  {'（'}
                  <span lang="fr">{q.hint}</span>
                  {'）'}
                </>
              ) : null}
            </p>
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
                <span lang="fr">{o}</span>
                {picked && o === q.answer ? <span className="sr-only">（正確答案）</span> : null}
                {picked === o ? <span className="sr-only">（你的答案）</span> : null}
              </button>
            ))}
          </div>
          {picked ? (
            <div ref={resultRef} tabIndex={-1} className={`drill-verdict ${picked === q.answer ? 'is-ok' : 'is-ng'}`} role="status">
              <p>
                <strong>{picked === q.answer ? '對了！' : '不對。'}</strong>
              </p>
              <p className="article-full">
                <span lang="fr" className="dict-answer">
                  {q.full}
                </span>{' '}
                <SpeakIcon text={q.full} label={`播放 ${q.full}`} />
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
          <button type="button" className="btn btn-primary" onClick={restart}>
            再來一輪
          </button>
        </div>
      )}
      <p className="small">
        每一題答完都有說明為什麼；也可以練<Link to="/sounds">發音</Link>或<Link to="/dictation">聽寫</Link>。
      </p>
    </div>
  );
}
