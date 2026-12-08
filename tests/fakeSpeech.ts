/**
 * 測試用的語音合成（Web Speech API）：裝在假的 window 上，記下每一次念的 utterance（文字、語音、語速），可以模擬開始念、念完、出錯。
 * src/lib/speech.ts 載入的時候才看有沒有語音合成：installFakeSpeech 之後要 vi.resetModules() 再 import（見 loadSpeech）。
 * 測試檔結束時 tests/setup.ts 會還原換掉的全域變數。
 */
import { vi } from 'vitest';
import { fakeStorage } from './fakeStorage';

export interface FakeVoice {
  name: string;
  voiceURI: string;
  lang: string;
  localService: boolean;
  default: boolean;
}

/** 一個語音：local 預設是裝置內建的（false 是線上的語音） */
export const fakeVoice = (name: string, lang: string, local = true): FakeVoice => ({ name, voiceURI: name, lang, localService: local, default: false });

export class FakeUtterance {
  text: string;
  lang = '';
  voice: FakeVoice | null = null;
  rate = 1;
  pitch = 1;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}

export function installFakeSpeech(voices: FakeVoice[]) {
  const spoken: FakeUtterance[] = [];
  const synth = {
    speaking: false,
    pending: false,
    getVoices: () => voices,
    speak: (u: FakeUtterance) => void spoken.push(u),
    cancel: () => undefined,
    addEventListener: () => undefined,
  };
  const win = Object.assign(new EventTarget(), {
    speechSynthesis: synth,
    SpeechSynthesisUtterance: FakeUtterance,
    // 交給當下的 setTimeout：測試用 vi.useFakeTimers() 時也照假的時間走
    setTimeout: (fn: () => void, ms?: number) => setTimeout(fn, ms),
    clearTimeout: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
    matchMedia: () => ({ matches: false }),
  });
  vi.stubGlobal('window', win);
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  vi.stubGlobal('navigator', { onLine: true, userActivation: { hasBeenActive: true } });
  vi.stubGlobal('localStorage', fakeStorage());
  return { spoken, synth, win };
}

/** 裝好假的語音合成、重新載入 speech.ts，讀一次語音清單（還要等語音清單的可以傳 refresh: false） */
export async function loadSpeech(voices: FakeVoice[], { refresh = true } = {}) {
  const fake = installFakeSpeech(voices);
  vi.resetModules();
  const speech = await import('../src/lib/speech');
  if (refresh) speech.refreshVoices();
  return { ...fake, speech };
}
