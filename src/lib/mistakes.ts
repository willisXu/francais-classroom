/**
 * 錯題本：常忘的單字、發音表的對比練習聽錯的那一組（tu／tout…）。
 * 單字練熟了就自動拿掉（在錯題本按「記住了」或變成熟卡）；聽錯的音按「記住了」拿掉，之後再聽錯才會回來。
 * 之後的卡會加上動詞變化、冠詞、聽寫答錯的題目。
 */
import type { CardState } from './srs';
import { SOUND_MISS_TAG, type VocabMisses } from '../state';
import { isCardId } from '../data/content';
import sounds from '../data/sounds.json';

/** 熟卡：間隔 21 天以上（和單字牌組的統計一致） */
const MATURE_IVL = 21;

export interface VocabMistake {
  id: string;
  /** 忘記幾次 */
  n: number;
  /** 最後一次忘記的時間 */
  t: number;
}

/**
 * 常忘的單字：複習時按過「忘記了」、之後還沒在錯題本按「記住了」的卡片。
 * 錯題本出現之前就忘記過的卡片（沒有紀錄，但有 lapses）也算。卡片已經變成熟卡就不算。
 * 這個版本不認得的卡片（比較新版匯出的備份）不算。
 */
export function vocabMistakes(misses: VocabMisses, cards: Record<string, CardState | undefined>): VocabMistake[] {
  const mature = (c: CardState | undefined, since: number) => !!c && c.step === -1 && c.ivl >= MATURE_IVL && c.last > since;
  const out: VocabMistake[] = [];
  for (const [id, m] of Object.entries(misses)) {
    if (m.n > 0 && m.t > m.ok && !mature(cards[id], m.t) && isCardId(id)) out.push({ id, n: m.n, t: m.t });
  }
  for (const [id, c] of Object.entries(cards)) {
    if (c && c.lapses > 0 && !misses[id] && !mature(c, 0) && isCardId(id)) out.push({ id, n: c.lapses, t: c.last });
  }
  return out.sort((a, b) => b.n - a.n || b.t - a.t);
}

export interface SoundMistake {
  /** 對比練習那一組的 id（src/data/sounds.json 的 contrasts） */
  id: string;
  /** 聽錯幾次 */
  n: number;
  /** 最後一次聽錯的時間 */
  t: number;
  words: { fr: string; zh: string }[];
}

/**
 * 聽錯的音：對比練習答錯、之後還沒在錯題本按「記住了」的那一組（紀錄的鍵是 sound:組的 id，見 state 的 recordSoundMiss）。
 * 發音表已經沒有的組不算。
 */
export function soundMistakes(misses: VocabMisses): SoundMistake[] {
  const groups = new Map(sounds.contrasts.map((g) => [g.id, g]));
  const out: SoundMistake[] = [];
  for (const [key, m] of Object.entries(misses)) {
    if (!key.startsWith(SOUND_MISS_TAG)) continue;
    const g = groups.get(key.slice(SOUND_MISS_TAG.length));
    if (g && m.n > 0 && m.t > m.ok) out.push({ id: g.id, n: m.n, t: m.t, words: g.words.map(({ fr, zh }) => ({ fr, zh })) });
  }
  return out.sort((a, b) => b.n - a.n || b.t - a.t);
}

/** 錯題本裡的題數（首頁提示用）：常忘的單字加上聽錯的音 */
export function mistakeCount(misses: VocabMisses, cards: Record<string, CardState | undefined>): number {
  return vocabMistakes(misses, cards).length + soundMistakes(misses).length;
}
