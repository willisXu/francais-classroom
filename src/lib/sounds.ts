/**
 * 發音表（#/sounds）的小工具：對比練習出題、IPA 的顯示。資料在 src/data/sounds.json。
 */

/** 對比練習的一題：第幾組（group）、念那一組的第幾個字（which） */
export interface ContrastQuestion {
  group: number;
  which: number;
}

/**
 * 對比練習的下一題：隨機挑一組、念其中一個字（一組有兩三個字：vent／vin／vont）。
 * asked：這次打開頁面已經出過的題目（照順序）。同一輪不重複：每一組的每一個字都出過一次，才開始下一輪；換輪時也不和上一題一樣。
 * 學習紀錄同一個字只記一次（發音表頁的 onceEach），所以今天的任務「對比練習 5 題」答 5 題就記滿 5 次（F-05 第一輪審查）。
 * sizes：每一組有幾個字。rand 可以換成固定的（測試用）。
 */
export function nextContrast(sizes: readonly number[], asked: readonly ContrastQuestion[] = [], rand: () => number = Math.random): ContrastQuestion {
  const all = sizes.flatMap((n, group) => Array.from({ length: n }, (_, which) => ({ group, which })));
  if (!all.length) return { group: 0, which: 0 };
  const key = (q: ContrastQuestion) => `${q.group}:${q.which}`;
  // 這一輪出過的：asked 最後的（asked.length 除以總題數的餘數）幾題；餘數是 0 就是新的一輪
  const inRound = asked.length % all.length;
  const used = new Set(asked.slice(asked.length - inRound).map(key));
  const prev = asked.at(-1);
  const fresh = all.filter((q) => !used.has(key(q)) && !(prev && all.length > 1 && key(q) === key(prev)));
  return fresh[Math.min(fresh.length - 1, Math.floor(rand() * fresh.length))];
}

/** IPA 欄：「o、ɔ」→「[o]、[ɔ]」；「—」是不發音 */
export function ipaText(ipa: string): string {
  return ipa === '—' ? '不念' : ipa
    .split('、')
    .map((x) => `[${x}]`)
    .join('、');
}
