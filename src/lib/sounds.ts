/**
 * 發音表（#/sounds）的小工具：對比練習出題、IPA 的顯示。資料在 src/data/sounds.json。
 */

/** 對比練習的一題：第幾組（group）、念那一組的第幾個字（which） */
export interface ContrastQuestion {
  group: number;
  which: number;
}

/**
 * 對比練習的下一題：隨機挑一組、念其中一個字（一組有兩三個字：vent／vin／vont）；不和上一題完全一樣。
 * sizes：每一組有幾個字。rand 可以換成固定的（測試用）。
 */
export function nextContrast(sizes: number[], prev: ContrastQuestion | null, rand: () => number = Math.random): ContrastQuestion {
  const total = sizes.reduce((a, b) => a + b, 0);
  for (let tries = 0; ; tries++) {
    const group = Math.min(sizes.length - 1, Math.floor(rand() * sizes.length));
    const which = Math.min(sizes[group] - 1, Math.floor(rand() * sizes[group]));
    const q = { group, which };
    if (!prev || total < 2 || q.group !== prev.group || q.which !== prev.which || tries > 20) return q;
  }
}

/** IPA 欄：「o、ɔ」→「[o]、[ɔ]」；「—」是不發音 */
export function ipaText(ipa: string): string {
  return ipa === '—' ? '不念' : ipa
    .split('、')
    .map((x) => `[${x}]`)
    .join('、');
}
