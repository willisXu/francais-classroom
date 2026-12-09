/**
 * 聽寫（#/dictation）：念一句學過的課文句子，聽完打出來；三級判分（對、差一點、錯）見 src/lib/french.mjs 的 gradeDictation。
 * 作答不存；每一句第一次對答案記一次學習紀錄（算在「練習」）。
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LESSON_META, loadLesson } from '../data/content';
import type { Lesson } from '../data/types';
import accentPairs from '../data/accent-pairs.json';
import { dictationFixes, dictationLessons, dictationSentences, onceEach, pickRound, type DictationItem } from '../lib/dictation';
import { useFocusRequest } from '../lib/focus';
import { gradeDictation, type DictationWord, type WordGrade } from '../lib/french.mjs';
import { speak } from '../lib/speech';
import { usePageTitle } from '../lib/title';
import { lessonStore, logActivity } from '../state';
import { useStore } from '../state/store';
import { AccentKeys } from '../components/AccentKeys';
import { NoVoiceHint } from '../components/NoVoiceHint';

const VERDICT: Record<WordGrade, string> = { ok: '對了！', near: '差一點：只差重音記號', wrong: '再聽聽看' };

export default function Dictation() {
  usePageTitle('聽寫');
  const progress = useStore(lessonStore);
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
          念一句學過的課文句子，聽完把它打出來。大小寫、標點不計；只差重音記號算「差一點」，但 papa 和 papà 這種意思不一樣的算錯。
        </p>
      </header>
      <NoVoiceHint />
      {pool === null ? (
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
  const [shown, setShown] = useState<{ verdict: WordGrade; words: DictationWord[] } | null>(null);
  const [results, setResults] = useState<(WordGrade | null)[]>(() => round.map(() => null));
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
  const play = (rate?: number) => item && speak(item.say ?? item.fr, rate ? { rate } : {});

  const check = () => {
    if (!item || !typed.trim()) return;
    const g = gradeDictation(item.fr, typed, accentPairs.pairs);
    setShown(g);
    // 這一輪的結果算第一次對答案；學習紀錄整個頁面每一句只記一次
    if (results[at] === null) setResults((r) => r.map((x, i) => (i === at ? g.verdict : x)));
    if (shouldLog(item.fr)) logActivity('sound');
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
      speak(round[n].say ?? round[n].fr);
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
    const count = (v: WordGrade) => results.filter((x) => x === v).length;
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

  const fixes = shown ? dictationFixes(shown.words) : [];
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
          autoCapitalize="off"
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
            <span lang="fr" className="dict-answer">
              {item.fr}
            </span>
            <br />
            <span className="dq-zh">{item.zh}</span>
          </p>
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
