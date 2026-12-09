/**
 * 聽寫（#/dictation）：念一句學過的課文句子（會話與例句），聽完打出來；三級判分（對、差一點、錯）見 src/lib/dictation.ts。
 * 有 say 的句子念 say；題目附 accept（念法一樣的另一種寫法：Il parle／Ils parlent）時，寫哪一種都照樣判分；
 * 答完怎麼提 accept 照 acceptNotes（錯的時候不說「也算對」）。
 * 作答不存；每一句第一次對答案記一次學習紀錄（dictation，算在「練習題」、首頁的聽寫任務；這次打開頁面每一句只記一次）。
 * 沒有法文語音時不出題：說明要先下載法文語音（NoVoiceHint）；有語音時提示聽不到先看靜音開關與音量（MuteHint）。
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LESSON_META, loadLesson } from '../data/content';
import type { Lesson } from '../data/types';
import accentPairs from '../data/accent-pairs.json';
import { acceptNotes, dictationFixes, dictationLessons, dictationSentences, gradeDictation, pickRound, type DictationItem, type DictationResult, type Verdict } from '../lib/dictation';
import { onceEach } from '../lib/once';
import { useFocusRequest } from '../lib/focus';
import { noFrenchVoice, sayOf, speak, useSpeech } from '../lib/speech';
import { usePageTitle } from '../lib/title';
import { lessonStore, logActivity } from '../state';
import { useStore } from '../state/store';
import { AccentKeys } from '../components/AccentKeys';
import { MuteHint, NoVoiceHint } from '../components/NoVoiceHint';
import { Fr } from '../components/Fr';

const VERDICT: Record<Verdict, string> = { ok: '對了！', near: '差一點', wrong: '再聽聽看' };
const PAIRS = accentPairs.pairs;

export default function Dictation() {
  usePageTitle('聽寫');
  const progress = useStore(lessonStore);
  const noVoice = noFrenchVoice(useSpeech());
  const ids = dictationLessons(progress.done, LESSON_META);
  const lessonsKey = ids.join(',');
  const [pool, setPool] = useState<DictationItem[] | null>(null);
  // 這次打開頁面已經記過學習紀錄的句子：「再來一輪」不清掉
  const [shouldLog] = useState(() => onceEach());
  useEffect(() => {
    let alive = true;
    Promise.all(lessonsKey.split(',').filter(Boolean).map((id) => loadLesson(Number(id))))
      .then((ls) => alive && setPool(dictationSentences(ls.filter((l): l is Lesson => !!l))))
      .catch(() => alive && setPool([]));
    return () => {
      alive = false;
    };
  }, [lessonsKey]);

  return (
    <div className="wrap dictation-page">
      <header className="ph">
        <p className="eyebrow">聽寫</p>
        <h1>聽寫</h1>
        <p className="lede">
          念一句學過的課文句子，聽完把它打出來。完全一樣才算對（手機鍵盤打出的撇號 ’ 也對，聽不出來的破折號不用打）；只差重音、大小寫、標點或標點前的空格算「差一點」；
          a 和 à、ou 和 où 這種意思不一樣的算錯；有這個動詞的單字卡時，parle 和 parlé 這種時態不一樣的也算錯。
        </p>
      </header>
      <NoVoiceHint
        extra={
          noVoice ? (
            <p>
              <strong>聽寫要先聽得到法文語音</strong>：照上面的說明下載語音，再回來這一頁。下載之前可以先看<Link to="/sounds">發音表</Link>、上課。
            </p>
          ) : null
        }
      />
      <MuteHint />
      {noVoice ? null : pool === null ? (
        <p className="muted">準備句子中…</p>
      ) : pool.length ? (
        <Session pool={pool} shouldLog={shouldLog} />
      ) : (
        <p className="muted">
          還沒有可以聽寫的句子。先去<Link to="/lessons">上一課</Link>吧。
        </p>
      )}
      <p className="small">
        聽不清楚某個音？看<Link to="/sounds">發音表</Link>。
      </p>
    </div>
  );
}

function Session({ pool, shouldLog }: { pool: DictationItem[]; shouldLog: (key: string) => boolean }) {
  const focus = useFocusRequest();
  const [round, setRound] = useState(() => pickRound(pool));
  const [at, setAt] = useState(0);
  const [typed, setTyped] = useState('');
  const [shown, setShown] = useState<DictationResult | null>(null);
  const [results, setResults] = useState<(Verdict | null)[]>(() => round.map(() => null));
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const caret = useRef<number | null>(null);

  // 用重音按鈕插入字母後，游標放回插入的位置
  useLayoutEffect(() => {
    if (caret.current === null || !inputRef.current) return;
    inputRef.current.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [typed]);

  const item = round[at];
  const play = (rate?: number) => item && speak(sayOf(item), rate ? { rate } : {});

  const check = () => {
    if (!item || !typed.trim()) return;
    // -er 動詞（字尾 e／é）用全部單字卡的（gradeDictation 預設的 cardErVerbs）
    const g = gradeDictation(item.fr, typed, { accept: item.accept, pairs: PAIRS, respell: accentPairs.respell.words, hyphen: accentPairs.hyphen.words });
    setShown(g);
    // 這一輪的結果算第一次對答案；學習紀錄整個頁面每一句只記一次
    if (results[at] === null) setResults((r) => r.map((x, i) => (i === at ? g.verdict : x)));
    if (shouldLog(item.fr)) logActivity('dictation');
    // 焦點放到結果（讀螢幕軟體才念得到），下一句在它後面
    focus(resultRef);
  };
  const next = () => {
    const n = at + 1;
    setAt(n);
    setTyped('');
    setShown(null);
    if (round[n]) {
      // 按「下一句」是使用者的操作，可以直接出聲
      speak(sayOf(round[n]));
      focus(inputRef);
    } else focus(resultRef);
  };
  const restart = () => {
    const r = pickRound(pool);
    setRound(r);
    setResults(r.map(() => null));
    setAt(0);
    setTyped('');
    setShown(null);
    focus(inputRef);
  };

  if (!item) {
    const count = (v: Verdict) => results.filter((x) => x === v).length;
    return (
      <div ref={resultRef} tabIndex={-1} className="card dict-card" role="status">
        <p className="dict-done">
          這一輪 {round.length} 句：對 {count('ok')} 句、差一點 {count('near')} 句、再聽聽看 {count('wrong')} 句。
        </p>
        <button type="button" className="btn btn-primary" onClick={restart}>
          再來一輪
        </button>
      </div>
    );
  }

  const fixes = shown ? dictationFixes(shown, PAIRS) : [];
  // 錯的時候不說「也算對」，也不把使用者沒寫的 accept 說成「你寫的是」
  const notes = shown ? acceptNotes(shown, item.accept) : null;
  return (
    <div className="card dict-card">
      <p className="dq-n">
        第 {at + 1}／{round.length} 句
      </p>
      <div className="btn-row">
        <button type="button" className="btn btn-primary" onClick={() => play()}>
          播放
        </button>
        <button type="button" className="btn" onClick={() => play(0.6)}>
          慢速
        </button>
      </div>
      <form
        className="dict-form"
        onSubmit={(e) => {
          e.preventDefault();
          check();
        }}
      >
        <label htmlFor="dict-input" className="dict-label">
          聽到的句子
        </label>
        <input
          ref={inputRef}
          id="dict-input"
          type="text"
          lang="fr"
          autoComplete="off"
          autoCapitalize="sentences"
          autoCorrect="off"
          spellCheck={false}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
        />
        <AccentKeys
          target={inputRef}
          onInsert={(value, at2) => {
            caret.current = at2;
            setTyped(value);
            // 用鍵盤按重音鍵時焦點在按鈕上：放回輸入框，接著打
            inputRef.current?.focus();
          }}
        />
        <button type="submit" className="btn btn-primary" disabled={!typed.trim()}>
          對答案
        </button>
      </form>
      {shown ? (
        <div ref={resultRef} tabIndex={-1} className={`drill-verdict ${shown.verdict === 'wrong' ? 'is-ng' : 'is-ok'}`} role="status">
          <p>
            <strong>{VERDICT[shown.verdict]}</strong>
          </p>
          {fixes.length ? (
            <ul className="dict-fixes">
              {fixes.map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>
          ) : null}
          <p>
            <Fr className="dict-answer" text={item.fr} />
            <br />
            <span className="dq-zh">{item.zh}</span>
          </p>
          {notes?.typed ? (
            <p className="small">
              你寫的是另一種念法一樣的寫法：<Fr text={notes.typed} />，也算對。
            </p>
          ) : null}
          {notes?.comparedWith ? (
            <p className="small">
              上面列的地方是和念法一樣的另一種寫法比的：<Fr text={notes.comparedWith} />
            </p>
          ) : null}
          {notes?.others.length ? (
            <p className="small">
              念法一樣、也算對的寫法：
              {notes.others.map((a, i) => (
                <span key={a}>
                  {i ? '、' : ''}
                  <Fr text={a} />
                </span>
              ))}
            </p>
          ) : null}
          <div className="btn-row">
            <button type="button" className="btn btn-sm btn-primary" onClick={next}>
              {at + 1 < round.length ? '下一句' : '看這一輪的結果'}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
