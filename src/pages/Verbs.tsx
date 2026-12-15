/**
 * 動詞練習（#/verbs，F-03）：一輪 10 題，「寫」和「聽」各半。現在式、複合過去式、近未來、剛剛過去。
 * 題目在 src/lib/verbDrill.ts，答案一律由 src/lib/verbs.mjs 推導；動詞是內建的 A1 常用動詞，加上課程單字卡的動詞。
 * 「寫」：看主詞和原形，選出寫對的。「聽」：聽一句，選出聽到的是哪一個（答完才寫出是哪個動詞）。
 * 每一題第一次作答記一次學習紀錄（verb，首頁「今天的任務」的動詞看它；再來一輪、同一題又出現都不再記：onceEach）。
 * 沒有法文語音時全部出「寫」，其他照常；練到一半才知道沒有語音，剩下的「聽」也換成「寫」。
 */
import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { allDrillVerbs, asWrite, ROUND_TENSES, TENSE_LABEL, verbRound } from '../lib/verbDrill';
import { onceEach } from '../lib/once';
import { useFocusRequest } from '../lib/focus';
import { noFrenchVoice, useSpeech } from '../lib/speech';
import { usePageTitle } from '../lib/title';
import { logActivity } from '../state';
import { SpeakButton, SpeakIcon } from '../components/Speak';
import { MuteHint } from '../components/NoVoiceHint';
import { Fr } from '../components/Fr';

export default function Verbs() {
  usePageTitle('動詞練習');
  const verbs = useMemo(() => allDrillVerbs(), []);
  const voice = !noFrenchVoice(useSpeech());
  // 這次打開頁面已經記過學習紀錄的題目：「再來一輪」、同一題又出現都不再記
  const [shouldLog] = useState(() => onceEach());
  const focus = useFocusRequest();
  const [made, setMade] = useState(() => verbRound(verbs, { voice }));
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [right, setRight] = useState(0);
  const resultRef = useRef<HTMLDivElement>(null);
  const questionRef = useRef<HTMLDivElement>(null);
  const round = useMemo(() => (voice ? made : made.map(asWrite)), [made, voice]);
  const q = round[at];

  const choose = (option: string) => {
    if (!q || picked) return;
    setPicked(option);
    if (option === q.answer) setRight((n) => n + 1);
    if (shouldLog(q.id)) logActivity('verb');
    focus(resultRef);
  };
  const next = () => {
    setAt((n) => n + 1);
    setPicked(null);
    // 下一題：焦點放到題目（讀螢幕軟體先念題目，再按 Tab 到選項）
    focus(at + 1 < round.length ? questionRef : resultRef);
  };
  const restart = () => {
    setMade(verbRound(verbs, { voice }));
    setAt(0);
    setPicked(null);
    setRight(0);
    focus(questionRef);
  };

  return (
    <div className="wrap verbs-page">
      <header className="ph">
        <p className="eyebrow">動詞</p>
        <h1>動詞練習</h1>
        <p className="lede">
          法文的動詞跟著主詞變。一輪 {ROUND_TENSES.length} 題：現在式、複合過去式（avoir 或 être ＋過去分詞）、近未來（aller ＋原形）、剛剛過去（venir de ＋原形）。
          {voice ? '一半看主詞選出寫對的，一半用聽的：parle、parles、parlent 念起來一樣，寫法要靠主詞分。' : '這台裝置還不能念法文，先全部出「寫」的題目。'}
        </p>
      </header>
      {q ? (
        <div className="card verb-card">
          <div ref={questionRef} tabIndex={-1} id="verb-q" className="verb-q">
            <p className="dq-n">
              第 {at + 1}／{round.length} 題 · {q.mode === 'listen' ? '聽' : '寫'} · {TENSE_LABEL(q.tense)}
            </p>
            {q.mode === 'listen' && !picked ? (
              <p className="dq-zh">聽一句，選出聽到的是哪一個。主詞：{q.subjectZh}</p>
            ) : (
              <>
                <p className="verb-prompt">
                  <Fr text={q.subject} /> ＋ <Fr text={q.verb.lemma} />
                </p>
                <p className="dq-zh">
                  {q.subjectZh}；{q.verb.zh}
                </p>
              </>
            )}
          </div>
          {q.mode === 'listen' ? (
            <div className="btn-row">
              <SpeakButton text={q.full}>播放</SpeakButton>
            </div>
          ) : null}
          <div className="dq-opts" role="group" aria-labelledby="verb-q">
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
          {q.mode === 'listen' ? <MuteHint /> : null}
          {picked ? (
            <div ref={resultRef} tabIndex={-1} className={`drill-verdict ${picked === q.answer ? 'is-ok' : 'is-ng'}`} role="status">
              <p>
                <strong>{picked === q.answer ? '對了！' : '不對。'}</strong>
              </p>
              <p className="verb-full">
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
        <div ref={resultRef} tabIndex={-1} className="card verb-card" role="status">
          <p className="dict-done">
            這一輪答對 {right}／{round.length} 題。
          </p>
          <div className="btn-row">
            <button type="button" className="btn btn-primary" onClick={restart}>
              再來一輪
            </button>
          </div>
        </div>
      )}
      <p className="small">
        也可以練<Link to="/articles">冠詞</Link>或<Link to="/dictation">聽寫</Link>。
      </p>
    </div>
  );
}
