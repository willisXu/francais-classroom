// 課文練習題（src/components/Drill.tsx）：判分、打亂、排列句子（撇號結尾的詞塊直接接下一個字）、對話的音高；每一題第一次作答記一次學習紀錄
// （判分與打亂照日文教室的同名測試移植）
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { prerender } from 'react-dom/static';
import { DrillBlock, drillSession, fillBlank, grade, joinTiles, optionOrder, orderCorrect, shuffled, talkPitch, withAnswer } from '../src/components/Drill';
import type { DrillItem } from '../src/data/types';
import { activityStore, logActivity, resetAllProgress } from '../src/state';
import { fakeStorage } from './fakeStorage';
import sample from '../content/samples/000-sample.json';
import { readFileSync } from 'node:fs';

/** 固定的亂數（測試每次結果一樣） */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe('課文練習題', () => {
  it('打亂的順序不會剛好是答案，也不會是另一種也對的順序', () => {
    const tiles = ['Je', 'm\'appelle', 'Willis.', 'Enchanté.'];
    const also = [['Enchanté.', 'Je', 'm\'appelle', 'Willis.']];
    for (let seed = 1; seed < 200; seed++) {
      const idx = shuffled(tiles, seeded(seed), also);
      const seq = idx.map((i) => tiles[i]);
      expect([...idx].sort()).toEqual([0, 1, 2, 3]);
      expect(seq).not.toEqual(tiles);
      expect(seq).not.toEqual(also[0]);
    }
    expect(shuffled(['Bonjour !'])).toEqual([0]);
  });

  it('排列題：照答案或 also 的順序都算對；一樣的詞互換也算對', () => {
    const tiles = ['Je', 'voudrais', 'un', 'café.'];
    expect(orderCorrect(tiles, [0, 1, 2, 3])).toBe(true);
    expect(orderCorrect(tiles, [1, 0, 2, 3])).toBe(false);
    expect(orderCorrect(['Je', 'm\'appelle', 'Willis.', 'Enchanté.'], [3, 0, 1, 2], [['Enchanté.', 'Je', 'm\'appelle', 'Willis.']])).toBe(true);
    expect(orderCorrect(tiles, [0, 1])).toBe(false);
    expect(orderCorrect(['et', 'Léa', 'et', 'Hugo'], [2, 1, 0, 3])).toBe(true);
  });

  it('排好的詞接成句子：空一格；撇號結尾的詞塊（l\'、j\'、m\'、qu\'）直接接下一個字；? ! 前面的空格照詞塊原樣', () => {
    expect(joinTiles(['Bonjour !', 'Je', 'm\'appelle', 'Léa.'])).toBe("Bonjour ! Je m'appelle Léa.");
    expect(joinTiles(['Je', "m'", 'appelle', 'Léa.'])).toBe("Je m'appelle Léa.");
    expect(joinTiles(["l'", 'ami', 'de', 'Léa'])).toBe("l'ami de Léa");
    expect(joinTiles(["J'", 'ai', 'un', 'café.'])).toBe("J'ai un café.");
    expect(joinTiles(['Et', 'vous', '?'])).toBe('Et vous ?');
    expect(joinTiles(["Qu'", 'est-ce', 'que', "c'", 'est', '?'])).toBe("Qu'est-ce que c'est ?");
    // 彎的撇號也一樣接（內容檢查會另外要求改成直的）
    expect(joinTiles(['J’', 'aime', 'le', 'thé.'])).toBe('J’aime le thé.');
  });

  it('選擇題的題目句：___ 換成答案；撇號結尾的選項直接接下一個字', () => {
    expect(fillBlank('Je ___ Léa.', "m'appelle")).toBe("Je m'appelle Léa.");
    expect(fillBlank('Je voudrais ___ croissant.', 'un')).toBe('Je voudrais un croissant.');
    expect(fillBlank('___ ami de Léa.', "L'")).toBe("L'ami de Léa.");
    expect(fillBlank('Merci ! — ___.', 'De rien')).toBe('Merci ! — De rien.');
  });

  it('選擇題、聽力題的選項每次打亂：正確答案（常寫在第一個）不會總是在同一個位置', () => {
    const where = new Set<number>();
    for (let seed = 1; seed < 60; seed++) {
      const order = optionOrder(3, seeded(seed));
      expect([...order].sort()).toEqual([0, 1, 2]);
      where.add(order.indexOf(0));
    }
    expect([...where].sort()).toEqual([0, 1, 2]);
    expect(optionOrder(1)).toEqual([0]);
  });

  it('作答的對錯：選擇題比對原本的選項編號，排列題比對排出來的句子；形狀不對的作答不算答了', () => {
    const choice: DrillItem = { kind: 'choice', q: '？', options: ['a', 'b', 'c'], answer: 1, lemmas: ['a'] };
    const order: DrillItem = { kind: 'order', zh: '', tiles: ['A', 'B', 'C'], also: [['B', 'A', 'C']], lemmas: ['a'] };
    expect(grade(choice, null)).toBe(null);
    expect(grade(choice, 1)).toBe(true);
    expect(grade(choice, 0)).toBe(false);
    expect(grade(order, [0, 1, 2])).toBe(true);
    expect(grade(order, [1, 0, 2])).toBe(true);
    expect(grade(order, [2, 1, 0])).toBe(false);
    expect(grade(choice, [0])).toBe(null);
    expect(grade(order, 1)).toBe(null);
    expect(withAnswer([null, null], 1, [0, 1])).toEqual([null, [0, 1]]);
  });

  it('對話聽力：男的低一點、女的高一點；同一題裡不同的人，音高都差得夠多', () => {
    expect(talkPitch([{ who: 'Hugo' }, { who: 'Léa' }, { who: 'Hugo' }])).toEqual([0.8, 1.15, 0.8]);
    expect(talkPitch([{ who: 'Serveur' }, { who: 'Madame' }])).toEqual([0.8, 1.15]);
    // Louise 不能因為開頭是 Louis 就當成男生；Serveuse 不是 Serveur
    expect(talkPitch([{ who: 'Louise' }])).toEqual([1.15]);
    expect(talkPitch([{ who: 'Serveuse' }])).toEqual([1.15]);
    const gap = (a: string, b: string) => {
      const [x, y] = talkPitch([{ who: a }, { who: b }]);
      return Math.abs(x - y);
    };
    expect(gap('Léa', 'Camille')).toBeGreaterThan(0.12);
    expect(gap('Hugo', 'Louis')).toBeGreaterThan(0.12);
    expect(gap('Hugo', 'Willis')).toBeGreaterThan(0.12);
    expect(gap('Willis', 'Client')).toBeGreaterThan(0.12);
  });
});

describe('練習題畫得出來；作答記進學習紀錄', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', fakeStorage());
    resetAllProgress();
  });
  afterEach(() => resetAllProgress());

  it('範例課的四種題型都畫得出來：題號、題目、選項（測試環境不能發音：聽力題看字作答；有語音時的播放鈕見 tests/speech.test.ts）', async () => {
    const blocks = sample.sections.flatMap((s) => s.blocks as { type: string }[]);
    const drill = blocks.find((b) => b.type === 'drill') as unknown as { items: DrillItem[] };
    expect(new Set(drill.items.map((d) => d.kind))).toEqual(new Set(['choice', 'order', 'listen', 'talk']));
    const errors: unknown[] = [];
    const { prelude } = await prerender(createElement(DrillBlock, { items: drill.items }), { onError: (e: unknown) => void errors.push(e) });
    const html = await new Response(prelude).text();
    // React 在相鄰的文字之間加 <!-- -->：比對畫面上的字時拿掉
    const plain = html.replace(/<!--[\s\S]*?-->/g, '');
    expect(errors).toEqual([]);
    for (let n = 1; n <= 4; n++) expect(plain).toContain(`第 ${n} 題`);
    expect(plain).toContain('排成句子：我喜歡咖啡。');
    expect(plain).toContain('看句子，選出意思');
    expect(plain).toContain('對話先看字作答');
    expect(plain).toContain('做了 0／4 題');
    // 選擇題的題目句與選項標成法文
    expect(html).toMatch(/<span lang="fr">Je voudrais ___ croissant, s&#x27;il vous plaît\.<\/span>/);
    expect(html).toMatch(/<span lang="fr">J&#x27;<\/span>/);
  });

  it('每一題第一次作答記一次學習紀錄；再排一次、全部重做之後的同一題不重複算', () => {
    // 元件只呼叫 drillSession 的 answer、reset（DrillBlock）：這裡照畫面的順序走一次
    const logs: number[] = [];
    let last = -1;
    const session = drillSession(2, () => logs.push(last));
    const answer = (i: number, a: number | number[]) => {
      last = i;
      return session.answer(i, a);
    };
    answer(0, 1);
    answer(1, [0, 1]);
    answer(0, 2); // 再排一次
    expect(session.reset().answers).toEqual([null, null]); // 全部重做
    expect(answer(0, 1).answers).toEqual([1, null]);
    answer(1, [1, 0]);
    expect(logs).toEqual([0, 1]);
    expect(session.state().answers).toEqual([1, [1, 0]]);
    // 記進學習日曆的是 drill（學習紀錄頁的練習題）
    logActivity('drill');
    expect(Object.values(activityStore.get()).reduce((n, d) => n + (d.drill ?? 0), 0)).toBe(1);
  });

  it('元件的作答與全部重做都交給 drillSession（狀態不在元件裡另外算）', () => {
    const src = readFileSync('src/components/Drill.tsx', 'utf8');
    const block = src.slice(src.indexOf('export function DrillBlock'), src.indexOf('interface QProps'));
    expect(block).toContain('drillSession(items.length, () => logActivity(\'drill\'))');
    expect(block).toContain('setState(session.answer(i, a))');
    expect(block).toContain('setState(session.reset())');
    expect(block).not.toMatch(/startDrill|answerDrill|resetDrill|logActivity\('drill'\);/);
  });
});
