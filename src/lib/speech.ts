/**
 * 法文發音：使用瀏覽器內建的語音合成（Web Speech API），網站本身不放音檔。
 * iPhone、iPad、Mac 有內建的法文語音（可在系統設定下載「增強」「進階」版，比較自然）；
 * Windows 的 Edge／Chrome 另有線上語音。線上語音念不出來（離線、連不到）時改用裝置內建的語音再念一次，
 * 這次開網頁之後都先用內建的（重新連上網路時再試線上語音）。
 * 自動挑語音先看地區（學的是法國的法文：fr-FR 優先，加拿大的 fr-CA 最後），同一個地區裡再看品質。
 * 語音的名稱各平台不同，品質的排序不寫死人名：先挑裝置內建的進階、增強版，其次線上的自然語音，再其次內建的一般語音。
 */
import { useSyncExternalStore } from 'react';
import { settingsStore } from '../state';

export interface SpeechState {
  supported: boolean;
  /** 已經拿到語音清單 */
  ready: boolean;
  voices: SpeechSynthesisVoice[];
  /** 找到法文語音 */
  hasFrench: boolean;
  /** 線上語音這次念不出來（離線、連不到），之後先用內建語音 */
  remoteFailed: boolean;
}

const supported = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
let state: SpeechState = { supported, ready: !supported, voices: [], hasFrench: false, remoteFailed: false };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/**
 * 自動挑語音的優先順序（數字越小越優先）。名稱只看「進階／增強／自然」這類字樣，不寫死某一個人名：
 * 0 內建的進階版、1 內建的增強版、2 線上的自然語音（Edge 的 Natural、Google）、3 內建的一般語音、4 其他。
 */
export function voiceRank(v: Pick<SpeechSynthesisVoice, 'name' | 'localService'>): number {
  const local = v.localService !== false;
  if (local && /premium|進階|高品質/i.test(v.name)) return 0;
  if (local && /enhanced|增強|加強/i.test(v.name)) return 1;
  if (!local && /natural|neural|online|google/i.test(v.name)) return 2;
  if (local) return 3;
  return 4;
}

/** 語言代碼裡的地區（fr-FR、fr_FR、FR-fr → FR；fr-Latn-FR → FR；只有 fr → 空字串） */
function regionOf(lang: string): string {
  const sub = (lang || '').split(/[-_]/).slice(1);
  return (sub.find((x) => /^(?:[A-Za-z]{2}|\d{3})$/.test(x)) ?? '').toUpperCase();
}

/**
 * 自動挑語音時地區的優先順序（數字越小越優先），比品質（voiceRank）先比。學的是法國的法文：
 * 0 fr-FR；1 fr-BE、fr-CH、fr-LU 與沒寫地區的 fr；2 其他地區（很少見）；3 fr-CA（加拿大法文的母音、語調和法國差最多）。
 * 只有 fr-CA 的裝置照樣用 fr-CA；不是法文的語音不在這裡比（pickVoice 只從 frenchVoices 挑）。
 * F-01 第一次驗收：只比品質時，iPhone 上加拿大的 Amélie (Enhanced) 會勝過法國的 Thomas。
 */
export function regionRank(lang: string): number {
  const r = regionOf(lang);
  if (r === 'FR') return 0;
  if (r === '' || r === 'BE' || r === 'CH' || r === 'LU') return 1;
  return r === 'CA' ? 3 : 2;
}

/** 在網路上合成的語音（localService 是 false）：離線、連不到時念不出來 */
export function isRemoteVoice(v: Pick<SpeechSynthesisVoice, 'localService'>): boolean {
  return v.localService === false;
}

/** 只留法文的語音（fr-FR、fr_FR、fr-CA、fr-BE、fr-CH、fr）：其他語言的語音念法文會很怪，不拿來用。地區的先後見 regionRank */
export function frenchVoices<V extends Pick<SpeechSynthesisVoice, 'lang'>>(all: readonly V[]): V[] {
  return all.filter((v) => /^fr([-_]|$)/i.test(v.lang || ''));
}

/** 重新讀一次語音清單（有些瀏覽器清單晚到，又不觸發 voiceschanged） */
export function refreshVoices() {
  if (!supported) return;
  let all: SpeechSynthesisVoice[] = [];
  try {
    all = window.speechSynthesis.getVoices() || [];
  } catch {
    all = [];
  }
  const fr = frenchVoices(all);
  // ready（可以判斷有沒有法文語音了）：找到法文語音，或等夠久了（見 initSpeech 的 VOICE_WAIT_MS）。
  // 清單裡只有別的語言時還不算：有的瀏覽器先給內建語音，線上語音過幾秒才出來
  state = { ...state, ready: fr.length > 0 || state.ready, voices: fr, hasFrench: fr.length > 0 };
  emit();
}

/**
 * 等語音清單最多等多久，才當成「這台裝置沒有法文語音」（頁首的提醒看 ready）。
 * 清單要好幾秒才出來的裝置，等太短會先閃一下「沒有找到法文語音」，剛好按了「知道了」就再也不提醒。
 */
export const VOICE_WAIT_MS = 8000;

/** 線上語音念不出來之後，多久再試一次（網路只是一時太慢的話，不會整次都只能用內建語音） */
export const REMOTE_RETRY_MS = 10 * 60_000;
let remoteFailedAt = 0;

function setRemoteFailed(failed: boolean) {
  if (failed) remoteFailedAt = Date.now();
  if (state.remoteFailed === failed) return;
  state = { ...state, remoteFailed: failed };
  emit();
}

/** 現在要不要避開線上語音：剛剛念不出來（過一陣子再試），或沒有網路 */
function avoidRemote(): boolean {
  if (state.remoteFailed && Date.now() - remoteFailedAt > REMOTE_RETRY_MS) setRemoteFailed(false);
  return state.remoteFailed || offline();
}

let started = false;
export function initSpeech() {
  if (started || !supported) return;
  started = true;
  refreshVoices();
  try {
    window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
  } catch {
    /* 舊瀏覽器 */
  }
  // 重新連上網路、在設定頁換了語音：線上語音再給一次機會
  window.addEventListener('online', () => setRemoteFailed(false));
  let voiceURI = settingsStore.get().voiceURI;
  settingsStore.subscribe(() => {
    const next = settingsStore.get().voiceURI;
    if (next === voiceURI) return;
    voiceURI = next;
    setRemoteFailed(false);
  });
  // 有些瀏覽器不會觸發 voiceschanged，稍後再查（清單有時要好幾秒才出來）
  window.setTimeout(refreshVoices, 2500);
  window.setTimeout(() => {
    if (!state.voices.length) refreshVoices();
    if (!state.ready) {
      state = { ...state, ready: true };
      emit();
    }
  }, VOICE_WAIT_MS);
}

/** 目前的語音狀態（測試用；元件請用 useSpeech） */
export function speechState(): SpeechState {
  return state;
}

export function useSpeech(): SpeechState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

/**
 * 挑語音：只從法文的語音挑（別的語言的語音念法文會很怪，設定指到它也不用）。
 * 使用者在設定頁指定的優先，其次照地區（regionRank），同一個地區裡照品質（voiceRank）。
 * 離線、線上語音剛剛念不出來（avoidRemote）時，有內建的法文語音就只從內建的挑。
 */
export function pickVoice(
  voices: SpeechSynthesisVoice[],
  voiceURI: string,
  avoidRemote: boolean,
): SpeechSynthesisVoice | undefined {
  const fr = frenchVoices(voices);
  const local = fr.filter((v) => !isRemoteVoice(v));
  const pool = avoidRemote && local.length ? local : fr;
  if (voiceURI) {
    const chosen = pool.find((v) => v.voiceURI === voiceURI);
    if (chosen) return chosen;
  }
  return [...pool].sort((a, b) => regionRank(a.lang) - regionRank(b.lang) || voiceRank(a) - voiceRank(b))[0];
}

/**
 * 實際念的字：念之前把排版用的符號換成語音引擎念得自然的寫法（例如破折號念成停頓）。
 * 不換行空格（畫面上 ? ! : ; 前面的 U+202F、U+00A0）當一般空格：念的結果和原文一樣。
 */
export function speechFor(text: string): string {
  return text
    .replace(/[\u00A0\u202F]/g, ' ')
    .replace(/\s*[—–]\s*/g, ', ')
    .trim();
}

/** 線上語音多久沒開始念，就當成念不出來 */
const REMOTE_START_MS = 3000;
/** 這些錯誤是連不到合成服務；取消、被打斷、還沒互動過不能出聲，都不算 */
const REMOTE_ERRORS = new Set(['network', 'synthesis-unavailable', 'synthesis-failed', 'language-unavailable', 'voice-unavailable']);

/** 線上語音的這個錯誤要不要改用裝置內建的語音重念：連不到合成服務才要；取消、被打斷、還沒互動過不能出聲都不算 */
export function isRemoteFailure(error: string): boolean {
  return REMOTE_ERRORS.has(error);
}

let current: SpeechSynthesisUtterance | null = null;

function offline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/** 使用者還沒和網頁互動過時，瀏覽器不讓網頁出聲：這時沒有開始念不是語音的問題 */
function canAutoplay(): boolean {
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  return ua ? ua.hasBeenActive : true;
}

/**
 * onEnd：這一句念完（或念不出來、放棄）時呼叫，用來一句接一句念整段會話。
 * 被下一句、stopSpeaking() 取消的不呼叫（整段播放就停在那裡）。
 */
function utter(text: string, rate: number, onEnd?: () => void, pitch?: number): boolean {
  const ss = window.speechSynthesis;
  // 先放掉上一句：被取消的那一句之後觸發的 end、error 都不算念不出來
  current = null;
  if (ss.speaking || ss.pending) ss.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'fr-FR';
  const v = pickVoice(state.voices, settingsStore.get().voiceURI, avoidRemote());
  if (v) u.voice = v;
  u.rate = rate;
  if (pitch) u.pitch = pitch;
  current = u;
  let ended = false;
  let endTimer = 0;
  const finish = () => {
    window.clearTimeout(endTimer);
    if (ended || current !== u) return;
    ended = true;
    current = null;
    onEnd?.();
  };
  // 開始念以後，超過預估時間太久還沒收到 end（Chrome 的線上語音念太久會自己停掉、也不觸發 end）：
  // 當成念完了，整段播放才會接著念下一句，不會一直卡在這一句
  const watchEnd = () => {
    window.clearTimeout(endTimer);
    endTimer = window.setTimeout(finish, endTimeout(text, rate));
  };
  if (v && isRemoteVoice(v)) {
    let begun = false;
    const fallback = () => {
      window.clearTimeout(watchdog);
      if (begun || current !== u) return;
      if (!canAutoplay()) return finish();
      setRemoteFailed(true);
      // 有內建的法文語音才重念；沒有的話頁面會提示加裝
      if (state.voices.some((x) => !isRemoteVoice(x))) {
        ended = true;
        utter(text, rate, onEnd, pitch);
      } else finish();
    };
    const watchdog = window.setTimeout(fallback, REMOTE_START_MS);
    u.onstart = () => {
      begun = true;
      window.clearTimeout(watchdog);
      watchEnd();
    };
    // 沒開始念就結束了（有些瀏覽器連不到時是這樣）：也算念不出來
    u.onend = () => {
      if (!begun) return fallback();
      window.clearTimeout(watchdog);
      finish();
    };
    u.onerror = (e) => {
      if (isRemoteFailure(e.error)) return fallback();
      window.clearTimeout(watchdog);
      finish();
    };
  } else {
    u.onstart = watchEnd;
    u.onend = finish;
    u.onerror = finish;
  }
  ss.speak(u);
  return true;
}

/**
 * 估計念完要多久（毫秒）：語速 1 時一秒約念 13 個字母。只用來決定拆句和「太久沒念完」的保險，不用很準。
 */
export function estimateSpeechMs(text: string, rate: number): number {
  const chars = [...text].filter((c) => /[\p{L}\p{N}]/u.test(c)).length;
  return (chars * 1000) / (13 * Math.max(rate, 0.1));
}

/** 開始念以後最多等多久沒收到 end，就當成念完：預估時間的兩倍再多 2 秒（念得比較慢的語音不會被切掉） */
export function endTimeout(text: string, rate: number): number {
  return 2 * estimateSpeechMs(text, rate) + 2000;
}

/**
 * 長句一次念完，Chrome 的線上語音念到約 15 秒會自己停掉、也不觸發 end：超過這個長度（一般語速 0.9 時的字數）就分開念。
 * 慢速念得久，門檻照語速縮短（見 splitLimit）。
 */
export const SPLIT_OVER = 160;

/** 這個語速下超過幾個字就拆開念：一般語速（0.9）是 SPLIT_OVER；比一般快也不放寬 */
export function splitLimit(rate: number): number {
  return Math.max(40, Math.round((SPLIT_OVER * Math.min(rate, 0.9)) / 0.9));
}

/** 是不是夾在兩個數字中間（2,50 €、1.300）：小數點和千位符號不切 */
const between = (chars: string[], i: number) => /\d/.test(chars[i - 1] ?? '') && /\d/.test(chars[i + 1] ?? '');

/** 一句還是太長：照逗號、分號分成不超過 limit 個字的幾段（數字裡的逗號不切；一段本身就太長的照樣念） */
function splitClauses(sentence: string, limit: number): string[] {
  const chars = [...sentence];
  const clauses: string[] = [];
  let buf = '';
  chars.forEach((c, i) => {
    buf += c;
    if (/[,;:]/.test(c) && !between(chars, i)) {
      clauses.push(buf);
      buf = '';
    }
  });
  if (buf) clauses.push(buf);
  const out: string[] = [];
  for (const cl of clauses) {
    const last = out.length - 1;
    if (last >= 0 && (!/[\p{L}\p{N}]/u.test(cl) || out[last].length + cl.length <= limit)) out[last] += cl;
    else out.push(cl);
  }
  return out.map((x) => x.trim()).filter(Boolean);
}

/**
 * 拆成一句一句念：句尾的「. ! ? …」後面切開（數字裡的點不切，例如 1.300）；連在一起的句尾符號算同一個句尾。
 * 一句本身還是超過門檻的，再照逗號分開（見 splitClauses）。rate：語速（慢速時門檻比較短）。
 */
export function speechChunks(text: string, rate = 0.9): string[] {
  const limit = splitLimit(rate);
  if (text.length <= limit) return [text];
  const chars = [...text];
  const out: string[] = [];
  let buf = '';
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    buf += c;
    if (/[.!?…]/.test(c) && !between(chars, i)) {
      while (i + 1 < chars.length && /[.!?…»"”)]/.test(chars[i + 1])) buf += chars[++i];
      out.push(buf);
      buf = '';
    }
  }
  if (buf) out.push(buf);
  const merged: string[] = [];
  for (const part of out.map((p) => p.trim()).filter(Boolean)) {
    if (merged.length && !/[\p{L}\p{N}]/u.test(part)) merged[merged.length - 1] += part;
    else merged.push(part);
  }
  if (!merged.length) return [text];
  return merged.flatMap((x) => (x.length > limit ? splitClauses(x, limit) : [x]));
}

/** 正在念的那一句的 onStop（念完就清掉） */
let onStopped: (() => void) | undefined;

/** 正在念的那一句被別的 speak()、stopSpeaking() 取代：通知它（整段播放的按鈕才不會一直停在「停止」） */
function stopped() {
  const f = onStopped;
  onStopped = undefined;
  f?.();
}

/** 念出法文。回傳 false 表示這台裝置不能發音（這時 onEnd 不會被呼叫）。 */
/** pitch：音高（1 是正常；之後的對話聽力用來分出兩個人） */
/** onStop：還沒念完就被別的 speak()、stopSpeaking() 取代時呼叫（和 onEnd 只會呼叫其中一個） */
/** 長的文字照句號分開、一句接一句念（見 speechChunks）；被取代時後面的句子就不念了 */
export function speak(text: string, opts: { rate?: number; pitch?: number; onEnd?: () => void; onStop?: () => void } = {}): boolean {
  if (!text || !supported) return false;
  // 語音清單晚到、又沒觸發 voiceschanged：念之前再讀一次
  if (!state.voices.length) refreshVoices();
  stopped();
  const { onEnd, onStop } = opts;
  onStopped = onStop;
  const ended = () => {
    if (onStopped === onStop) onStopped = undefined;
    onEnd?.();
  };
  const rate = opts.rate ?? (settingsStore.get().slow ? 0.6 : 0.9);
  const chunks = speechChunks(speechFor(text), rate);
  // 前一句念完才念下一句；被取消的那一句不會呼叫 onEnd（見 utter），後面的就停在那裡
  const sayFrom = (i: number): boolean => utter(chunks[i], rate, i < chunks.length - 1 ? () => void sayFrom(i + 1) : ended, opts.pitch);
  try {
    return sayFrom(0);
  } catch {
    onStopped = undefined;
    return false;
  }
}

export function stopSpeaking() {
  if (!supported) return;
  current = null;
  try {
    window.speechSynthesis.cancel();
  } catch {
    /* ignore */
  }
  stopped();
}
