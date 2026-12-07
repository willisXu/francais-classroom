/**
 * 錯題本：常忘的單字。練熟了就自動拿掉：在錯題本按「記住了」或變成熟卡。
 * 之後的卡會加上動詞變化、冠詞、聽寫答錯的題目。
 */
import type { CardState } from './srs';
import type { VocabMisses } from '../state';
import { isCardId } from '../data/content';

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

/** 錯題本裡的題數（首頁提示用） */
export function mistakeCount(misses: VocabMisses, cards: Record<string, CardState | undefined>): number {
  return vocabMistakes(misses, cards).length;
}
