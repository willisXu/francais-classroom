/**
 * 課文裡的練習題：選擇題、排列句子、聽力、對話聽力。答完馬上看對錯和說明，最後算總分。
 * 課文的練習不存作答：當場確認懂了沒有，要長期記住的單字交給單字卡。
 * 每一題第一次作答記一次學習紀錄（連續天數、學習日曆）。
 * （照日文教室的練習題搬過來，只留這裡用得到的題型；法文是一般文字，排列題用空格接起來，撇號結尾的詞塊直接接下一個字）
 * 畫面上的法文都經過 Fr（? ! : ; 前換成不換行空格）；判分（grade、orderCorrect）、念的（speak）用的是內容的原文。
 * 這台裝置沒有法文語音時（noFrenchVoice），聽力題、對話聽力改成看字作答：題目的句子直接顯示，其他照常。
 */
import { useEffect, useId, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import type { DrillItem } from '../data/types';
import { noFrenchVoice, speak, stopSpeaking, useSpeech } from '../lib/speech';
import { elides, joinTiles } from '../lib/text.mjs';
import { logActivity } from '../state';
import { Rich } from './Rich';
import { Icon } from './Icon';
import { Fr } from './Fr';

const sameSeq = <T,>(a: T[], b: T[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** 打亂順序（保證和原本、和 avoid 裡的順序都不一樣，只有一個時照舊） */
export function shuffled<T>(list: T[], rand: () => number = Math.random, avoid: T[][] = []): number[] {
  const idx = list.map((_, i) => i);
  if (list.length < 2) return idx;
  for (let tries = 0; tries < 8; tries++) {
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    // 排出來的句子要和正確答案不一樣（同樣的詞換位置不算）
    const seq = idx.map((i) => list[i]);
    if (![list, ...avoid].some((a) => sameSeq(a, seq))) return idx;
  }
  return [...idx.slice(1), idx[0]];
}

/**
 * 選擇題、聽力題的選項順序：每次打亂（課文裡正確答案常寫在第一個，照寫的順序顯示就變成「選第一個就對」）。
 * 回傳原本的選項編號，答案照原本的編號比對。
 */
export function optionOrder(n: number, rand: () => number = Math.random): number[] {
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}

/**
 * 排列句子：排出來的詞（文字）和正確答案、或 also 裡另一種也自然的順序一樣就算對
 * （兩個一樣的詞互換也算對）
 */
export function orderCorrect(tiles: string[], picked: number[], also: string[][] = []): boolean {
  if (picked.length !== tiles.length) return false;
  const got = picked.map((i) => tiles[i]);
  return [tiles, ...also].some((a) => sameSeq(a, got));
}

/** 排好的詞接成句子：中間空一格，省略的字（l'、j'、d'、qu'）直接接下一個字（src/lib/text.mjs） */
export { joinTiles };

/** 選擇題的題目句：___ 換成選項（答完之後顯示完整的句子）；省略的選項（l'、j'）直接接下一個字 */
export function fillBlank(fr: string, option: string): string {
  return fr.replace(/_{3,}\s?/, (m) => (elides(option) ? option : m.endsWith(' ') ? `${option} ` : option));
}

export type Result = boolean | null;

/** 一題的作答：選擇題、聽力題是選的選項（原本的編號）；排列題是點的詞的順序（tiles 的編號） */
export type Answer = number | number[];

/** 作答對不對（還沒作答是 null） */
export function grade(item: DrillItem, answer: Answer | null | undefined): Result {
  if (answer === null || answer === undefined) return null;
  if (item.kind === 'order') return Array.isArray(answer) ? orderCorrect(item.tiles, answer, item.also) : null;
  return typeof answer === 'number' ? answer === item.answer : null;
}

/** 記下第 i 題的作答（重做時改成新的作答） */
export function withAnswer(answers: (Answer | null)[], i: number, a: Answer): (Answer | null)[] {
  return answers.map((x, j) => (j === i ? a : x));
}

/**
 * 一組練習題的狀態：answers 是這一輪的作答；logged 是這次打開頁面以來已經記過學習紀錄的題號
 * （「全部重做」只清 answers，不清 logged：同一題重做不重複算）
 */
export interface DrillState {
  answers: (Answer | null)[];
  logged: boolean[];
}
export const startDrill = (n: number): DrillState => ({ answers: Array(n).fill(null), logged: Array(n).fill(false) });

/** 作答一題：log 是要不要記一次學習紀錄（這一題第一次作答才記） */
export function answerDrill(state: DrillState, i: number, a: Answer): { state: DrillState; log: boolean } {
  const log = !state.logged[i];
  return { state: { answers: withAnswer(state.answers, i, a), logged: state.logged.map((x, j) => x || j === i) }, log };
}

/** 全部重做：作答清空，記過的題號留著 */
export const resetDrill = (state: DrillState): DrillState => ({ ...state, answers: state.answers.map(() => null) });

/**
 * 一組練習題這次打開頁面的作答（元件只呼叫 answer、reset，不自己改狀態）：
 * 每一題第一次作答呼叫一次 onFirstAnswer（記學習紀錄）；再排一次、全部重做之後的同一題不再呼叫。
 */
export interface DrillSession {
  state: () => DrillState;
  answer: (i: number, a: Answer) => DrillState;
  reset: () => DrillState;
}
export function drillSession(n: number, onFirstAnswer: () => void): DrillSession {
  let st = startDrill(n);
  return {
    state: () => st,
    answer(i, a) {
      const r = answerDrill(st, i, a);
      st = r.state;
      if (r.log) onFirstAnswer();
      return st;
    },
    reset() {
      st = resetDrill(st);
      return st;
    },
  };
}

/** 一組練習題 */
export function DrillBlock({ title, intro, items }: { title?: string; intro?: string; items: DrillItem[] }) {
  const [round, setRound] = useState(0);
  // 這次打開頁面的作答與「記過學習紀錄的題」：學習紀錄每一題只記第一次（見 drillSession）
  const [session] = useState(() => drillSession(items.length, () => logActivity('drill')));
  const [{ answers }, setState] = useState<DrillState>(() => session.state());
  const results = answers.map((a, i) => grade(items[i], a));
  const answered = results.filter((r) => r !== null).length;
  const right = results.filter((r) => r === true).length;
  const record = (i: number, a: Answer) => setState(session.answer(i, a));
  // 「全部重做」按下後就消失了：題目重新出好以後，焦點移到第 1 題
  const listRef = useRef<HTMLOListElement>(null);
  const refocus = useRef(false);
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    listRef.current?.querySelector<HTMLElement>('.dq')?.focus();
  }, [round]);
  return (
    <div className="drill">
      {title ? <h3>{title}</h3> : null}
      {intro ? (
        <p>
          <Rich text={intro} />
        </p>
      ) : null}
      <ol className="drill-list" key={round} ref={listRef}>
        {items.map((it, i) => (
          <li key={i} className="drill-item card">
            <DrillQuestion item={it} n={i + 1} onAnswer={(a) => record(i, a)} />
          </li>
        ))}
      </ol>
      <div className="drill-foot" aria-live="polite">
        {answered === items.length ? (
          <p className={`drill-score${right === items.length ? ' is-perfect' : ''}`}>
            {right === items.length ? `全部答對！${items.length} 題都對了。` : `答對 ${right}／${items.length} 題。錯的題目看一下說明，再做一次。`}
          </p>
        ) : (
          <p className="small">
            做了 {answered}／{items.length} 題
          </p>
        )}
        {answered > 0 ? (
          <button
            type="button"
            className="linkbtn"
            onClick={() => {
              refocus.current = true;
              setState(session.reset());
              setRound((r) => r + 1);
            }}
          >
            全部重做
          </button>
        ) : null}
      </div>
    </div>
  );
}

interface QProps<K extends DrillItem['kind']> {
  item: Extract<DrillItem, { kind: K }>;
  n: number;
  onAnswer: (a: Answer) => void;
}

function DrillQuestion({ item, n, onAnswer }: { item: DrillItem; n: number; onAnswer: (a: Answer) => void }) {
  switch (item.kind) {
    case 'choice':
      return <ChoiceQ item={item} n={n} onAnswer={onAnswer} />;
    case 'order':
      return <OrderQ item={item} n={n} onAnswer={onAnswer} />;
    case 'listen':
      return <ListenQ item={item} n={n} onAnswer={onAnswer} />;
    case 'talk':
      return <TalkQ item={item} n={n} onAnswer={onAnswer} />;
  }
}

/** focusRef：答完要把焦點移過來時才給（排列題按「檢查」以後，原本的按鈕都不見了） */
function Verdict({ ok, children, focusRef }: { ok: boolean; children?: ReactNode; focusRef?: Ref<HTMLDivElement> }) {
  return (
    <div ref={focusRef} tabIndex={focusRef ? -1 : undefined} className={`drill-verdict ${ok ? 'is-ok' : 'is-ng'}`} role="status">
      <p className="dv-title">
        <Icon name={ok ? 'check' : 'close'} size={16} /> {ok ? '答對了' : '再想想'}
      </p>
      {children}
    </div>
  );
}

/** 答完以後選項上給讀螢幕軟體的說明：正確答案只用顏色標出來，聽的人不知道是哪一個 */
function OptionMark({ right, mine }: { right: boolean; mine: boolean }) {
  return (
    <>
      {right ? <span className="sr-only">（正確答案）</span> : null}
      {mine ? <span className="sr-only">（你的答案）</span> : null}
    </>
  );
}

/** 答完的整句：可以再聽一次 */
function Sentence({ text, say, label = '播放這一句' }: { text: string; say?: string; label?: string }) {
  return (
    <div className="dv-sent">
      <button type="button" className="iconbtn" aria-label={label} onClick={() => speak(say ?? text)}>
        <Icon name="speaker" size={17} />
      </button>
      <Fr text={text} />
    </div>
  );
}

/** 選項：法文或中文；答完標出對錯 */
function Options({ options, fr, order, answer, picked, onPick }: { options: string[]; fr: boolean; order: number[]; answer: number; picked: number | null; onPick: (i: number) => void }) {
  const done = picked !== null;
  const ok = picked === answer;
  return (
    <div className={`dq-opts${fr ? '' : ' dq-opts-zh'}`}>
      {order.map((i) => (
        <button
          key={i}
          type="button"
          className={`dq-opt${done && i === answer ? ' is-right' : ''}${done && i === picked && !ok ? ' is-wrong' : ''}`}
          aria-disabled={done || undefined}
          aria-pressed={picked === i}
          onClick={() => {
            if (!done) onPick(i);
          }}
        >
          {fr ? <Fr text={options[i]} /> : options[i]}
          {done ? <OptionMark right={i === answer} mine={i === picked} /> : null}
        </button>
      ))}
    </div>
  );
}

function ChoiceQ({ item, n, onAnswer }: QProps<'choice'>) {
  const [picked, setPicked] = useState<number | null>(null);
  const qid = useId();
  const done = picked !== null;
  const ok = picked === item.answer;
  const optionsFr = !item.optionsZh;
  const full = item.fr ? fillBlank(item.fr, item.options[item.answer]) : null;
  // 第一次畫出來時打亂一次，之後重畫都不變
  const [order] = useState(() => optionOrder(item.options.length));
  return (
    <div className="dq" role="group" aria-labelledby={qid} tabIndex={-1}>
      <div id={qid} className="dq-q">
        <span className="dq-n">第 {n} 題</span>
        {item.q ? (
          <p className="dq-ask">
            <Rich text={item.q} />
          </p>
        ) : null}
        {item.fr ? (
          <p className="dq-fr">
            <Fr text={item.fr} />
          </p>
        ) : null}
        {item.zh && !done ? <p className="dq-zh">{item.zh}</p> : null}
      </div>
      <Options
        options={item.options}
        fr={optionsFr}
        order={order}
        answer={item.answer}
        picked={picked}
        onPick={(i) => {
          setPicked(i);
          onAnswer(i);
        }}
      />
      {done ? (
        <Verdict ok={ok}>
          {full ? <Sentence text={full} say={item.say} /> : null}
          {!ok && !full ? (
            <p>
              答案：{optionsFr ? <Fr text={item.options[item.answer]} /> : item.options[item.answer]}
            </p>
          ) : null}
          {item.zh ? <p className="dq-zh">{item.zh}</p> : null}
          {item.why ? (
            <p>
              <Rich text={item.why} />
            </p>
          ) : null}
        </Verdict>
      ) : null}
    </div>
  );
}

function ListenQ({ item, n, onAnswer }: QProps<'listen'>) {
  const [picked, setPicked] = useState<number | null>(null);
  const qid = useId();
  const done = picked !== null;
  const ok = picked === item.answer;
  const say = item.say ?? item.fr;
  const [order] = useState(() => optionOrder(item.options.length));
  // 沒有法文語音：看字作答（句子直接顯示）
  const read = noFrenchVoice(useSpeech());
  return (
    <div className="dq" role="group" aria-labelledby={qid} tabIndex={-1}>
      <div id={qid} className="dq-q">
        <span className="dq-n">第 {n} 題</span>
        <p className="dq-ask">{item.q ? <Rich text={item.q} /> : read ? '看句子，選出意思' : '聽聽看，選出意思'}</p>
        {read ? (
          <>
            <p className="dq-fr">
              <Fr text={item.fr} />
            </p>
            <p className="dq-hint">這台裝置沒有法文語音，聽力題先看字作答。</p>
          </>
        ) : null}
      </div>
      {read ? null : (
        <div className="btn-row">
          <button type="button" className="btn btn-sm" onClick={() => speak(say)}>
            <Icon name="speaker" size={17} /> 播放
          </button>
          <button type="button" className="btn btn-sm" onClick={() => speak(say, { rate: 0.6 })}>
            慢速
          </button>
        </div>
      )}
      <Options
        options={item.options}
        fr={!!item.optionsFr}
        order={order}
        answer={item.answer}
        picked={picked}
        onPick={(i) => {
          setPicked(i);
          onAnswer(i);
        }}
      />
      {done ? (
        <Verdict ok={ok}>
          <Sentence text={item.fr} say={say} label="再播一次" />
          {!ok ? <p>答案：{item.optionsFr ? <Fr text={item.options[item.answer]} /> : item.options[item.answer]}</p> : null}
          {item.why ? (
            <p>
              <Rich text={item.why} />
            </p>
          ) : null}
        </Verdict>
      ) : null}
    </div>
  );
}

/** 對話裡的人：男生（Louis、Hugo…、「男」、serveur）低一點，女生（Léa、Camille…、「女」、serveuse）高一點，其他人照出現的順序輪流 */
const FEMALE = /女|madame|mademoiselle|serveuse|vendeuse|cliente|fille|femme|Léa|Camille|Chloé|Manon|Emma|Julie|Sophie|Marie|Claire|Inès|Sarah|Alice|Louise/i;
const MALE = /男|monsieur|serveur|vendeur|client\b|garçon|homme|Louis\b|Lucas|Hugo|Thomas|Nicolas|Pierre|Paul\b|Antoine|Julien|Marc\b|Théo/i;
const PITCH = { male: [0.8, 1, 0.65], female: [1.15, 1.35, 1], other: [0.85, 1.15, 1, 1.35, 0.65] };

/** 同一題的兩個人一定聽得出不一樣：同性別、或和店員差不多高時，後說話的人換下一個候選 */
export function talkPitch(lines: { who: string }[]): number[] {
  const given = new Map<string, number>();
  for (const { who } of lines) {
    if (given.has(who)) continue;
    const choices = MALE.test(who) ? PITCH.male : FEMALE.test(who) ? PITCH.female : PITCH.other;
    const used = [...given.values()];
    given.set(who, choices.find((p) => used.every((u) => Math.abs(u - p) > 0.12)) ?? choices[0]);
  }
  return lines.map(({ who }) => given.get(who) ?? 1);
}

/** 對話的每一行（答完顯示；沒有法文語音時答之前就顯示） */
function TalkLines({ lines }: { lines: { who: string; fr: string }[] }) {
  return (
    <ul className="dq-talk">
      {lines.map((ln, i) => (
        <li key={i}>
          <span className="dq-who">{ln.who}</span>
          <Fr text={ln.fr} />
        </li>
      ))}
    </ul>
  );
}

function TalkQ({ item, n, onAnswer }: QProps<'talk'>) {
  const [picked, setPicked] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const qid = useId();
  const done = picked !== null;
  const ok = picked === item.answer;
  const [order] = useState(() => optionOrder(item.options.length));
  const pitch = useMemo(() => talkPitch(item.lines), [item.lines]);
  // 沒有法文語音：看字作答（對話直接顯示）
  const read = noFrenchVoice(useSpeech());
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      stopSpeaking();
    };
  }, []);
  const play = (rate?: number) => {
    stopSpeaking();
    const next = (i: number) => {
      if (!alive.current || i >= item.lines.length) return setPlaying(false);
      const ln = item.lines[i];
      // 被別的發音（另一題對話、單字…）取代時，按鈕回到「播放對話」
      const started = speak(ln.say ?? ln.fr, { rate, pitch: pitch[i], onEnd: () => next(i + 1), onStop: () => alive.current && setPlaying(false) });
      if (!started) setPlaying(false);
    };
    setPlaying(true);
    next(0);
  };
  return (
    <div className="dq" role="group" aria-labelledby={qid} tabIndex={-1}>
      <div id={qid} className="dq-q">
        <span className="dq-n">第 {n} 題</span>
        <p className="dq-ask">
          <Rich text={item.q} />
        </p>
        {read && !done ? (
          <>
            <TalkLines lines={item.lines} />
            <p className="dq-hint">這台裝置沒有法文語音，對話先看字作答。</p>
          </>
        ) : null}
      </div>
      {read ? null : (
        <div className="btn-row">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              if (playing) {
                stopSpeaking();
                setPlaying(false);
              } else play();
            }}
            aria-pressed={playing}
          >
            <Icon name={playing ? 'stop' : 'speaker'} size={17} /> {playing ? '停止' : '播放對話'}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => play(0.6)}>
            慢速
          </button>
        </div>
      )}
      <Options
        options={item.options}
        fr={!!item.optionsFr}
        order={order}
        answer={item.answer}
        picked={picked}
        onPick={(i) => {
          setPicked(i);
          onAnswer(i);
        }}
      />
      {done ? (
        <Verdict ok={ok}>
          <TalkLines lines={item.lines} />
          {!ok ? <p>答案：{item.optionsFr ? <Fr text={item.options[item.answer]} /> : item.options[item.answer]}</p> : null}
          {item.why ? (
            <p>
              <Rich text={item.why} />
            </p>
          ) : null}
        </Verdict>
      ) : null}
    </div>
  );
}

function OrderQ({ item, n, onAnswer }: QProps<'order'>) {
  // 第一次畫出來時打亂一次，之後重畫都不變
  const [order] = useState(() => shuffled(item.tiles, Math.random, item.also));
  const [picked, setPicked] = useState<number[]>([]);
  const [checked, setChecked] = useState<boolean | null>(null);
  const qid = useId();
  const answer = joinTiles(item.tiles);
  // 排對了顯示自己排的句子（可能是另一種也對的順序），排錯了顯示正確答案
  const mine = joinTiles(picked.map((i) => item.tiles[i]));
  const full = checked ? mine : answer;
  const bank = order.filter((i) => !picked.includes(i));
  const lineRef = useRef<HTMLDivElement>(null);
  const bankRef = useRef<HTMLDivElement>(null);
  const checkRef = useRef<HTMLButtonElement>(null);
  const verdictRef = useRef<HTMLDivElement>(null);
  // 按下的詞、「檢查」「重排」「再排一次」都會從畫面上拿掉，焦點會掉到頁首：畫好以後移到接著要按的地方
  const focusNext = useRef<(() => HTMLElement | null | undefined) | null>(null);
  useEffect(() => {
    const target = focusNext.current?.();
    focusNext.current = null;
    target?.focus();
  });
  const tilesIn = (el: HTMLElement | null) => [...(el?.querySelectorAll<HTMLElement>('.tile') ?? [])];
  const firstInBank = () => tilesIn(bankRef.current)[0];
  /** 選了第 at 個詞：焦點到同一個位置的下一個詞（選的是最後一個就往前一個），都選完了到「檢查」 */
  const pick = (i: number, at: number) => {
    // 同一個詞連點兩下（同一個事件迴圈裡）只算一次
    setPicked((p) => (p.includes(i) ? p : [...p, i]));
    focusNext.current = () => {
      const left = tilesIn(bankRef.current);
      return left.length ? left[Math.min(at, left.length - 1)] : checkRef.current;
    };
  };
  /** 拿掉排好的第 at 個詞：焦點留在排好的句子裡，全部拿掉了到第一個可以選的詞 */
  const unpick = (i: number, at: number) => {
    setPicked((p) => p.filter((x) => x !== i));
    focusNext.current = () => {
      const placed = tilesIn(lineRef.current);
      return placed.length ? placed[Math.min(at, placed.length - 1)] : firstInBank();
    };
  };
  const check = () => {
    const ok = orderCorrect(item.tiles, picked, item.also);
    setChecked(ok);
    onAnswer(picked);
    focusNext.current = () => verdictRef.current;
  };
  return (
    <div className="dq" role="group" aria-labelledby={qid} tabIndex={-1}>
      <div id={qid} className="dq-q">
        <span className="dq-n">第 {n} 題</span>
        <p className="dq-ask">排成句子：{item.zh}</p>
      </div>
      <div ref={lineRef} className="dq-line" role="group" aria-label="排好的句子">
        {picked.length ? (
          picked.map((i, k) => (
            <button key={`${i}-${k}`} type="button" className="tile is-placed" disabled={checked !== null} onClick={() => unpick(i, k)}>
              <span className="sr-only">拿掉：</span>
              <Fr text={item.tiles[i]} />
            </button>
          ))
        ) : (
          <span className="dq-hint">照順序點下面的詞</span>
        )}
      </div>
      {checked === null ? (
        <>
          <div ref={bankRef} className="dq-bank" role="group" aria-label="可以用的詞">
            {bank.map((i, at) => (
              <button key={i} type="button" className="tile" onClick={() => pick(i, at)}>
                <Fr text={item.tiles[i]} />
              </button>
            ))}
          </div>
          <div className="btn-row">
            <button ref={checkRef} type="button" className="btn btn-sm btn-primary" disabled={picked.length !== item.tiles.length} onClick={check}>
              檢查
            </button>
            {picked.length ? (
              <button
                type="button"
                className="linkbtn"
                onClick={() => {
                  setPicked([]);
                  focusNext.current = firstInBank;
                }}
              >
                重排
              </button>
            ) : null}
          </div>
        </>
      ) : (
        <Verdict ok={checked} focusRef={verdictRef}>
          <Sentence text={full} />
          {checked && full !== answer ? (
            <p className="dv-also">
              也可以說：
              <Fr text={answer} />
            </p>
          ) : null}
          {item.why ? (
            <p>
              <Rich text={item.why} />
            </p>
          ) : null}
          {!checked ? (
            <button
              type="button"
              className="linkbtn"
              onClick={() => {
                setPicked([]);
                setChecked(null);
                focusNext.current = firstInBank;
              }}
            >
              再排一次
            </button>
          ) : null}
        </Verdict>
      )}
    </div>
  );
}
