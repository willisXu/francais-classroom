// 聽寫的題目與對比練習（I-04）：從學過的課取句子、一輪幾句、重音按鈕插在游標處、訂正寫成文字
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dictationFixes, dictationLessons, dictationSentences, MAX_LETTERS, nextContrast, pickRound, ROUND_SIZE } from '../src/lib/dictation';
import { gradeDictation } from '../src/lib/french.mjs';
import { ACCENT_KEYS, insertAt } from '../src/components/AccentKeys';
import type { Lesson } from '../src/data/types';

const lesson1 = JSON.parse(readFileSync('content/lessons/001.json', 'utf8'));
const L1 = { id: 1, sections: lesson1.sections } as Pick<Lesson, 'id' | 'sections'>;
const seq = (...xs: number[]) => {
  let i = 0;
  return () => xs[i++ % xs.length];
};

describe('要聽寫的課', () => {
  const metas = [{ id: 3 }, { id: 1 }, { id: 2 }];
  it('上過的課（照課次排）；一課都沒上就用第一課', () => {
    expect(dictationLessons({}, metas)).toEqual([1]);
    expect(dictationLessons({ 3: 100, 1: 50 }, metas)).toEqual([1, 3]);
  });
  it('紀錄裡有已經不在的課，不拿來出題', () => {
    expect(dictationLessons({ 9: 100 }, metas)).toEqual([1]);
  });
});

describe('句子', () => {
  it('第 1 課的會話與例句都拿來出題，附中文', () => {
    const items = dictationSentences([L1]);
    expect(items.map((x) => x.fr)).toEqual(["Salut, Willis ! Ça va ?", "Ça va bien, merci. Et toi ?", "Moi aussi, ça va !", "Bonsoir, monsieur !", "Bonsoir, madame. Comment allez-vous ?", "Très bien, merci. Et vous ?", "Bien, merci. Au revoir, madame !", "Au revoir, monsieur. À bientôt !", "Bonjour, monsieur !", "Ça va ? — Oui, très bien.", "Merci, monsieur ! — De rien.", "Au revoir, madame. À bientôt !"]);
    expect(items.every((x) => x.zh && x.lesson === 1)).toBe(true);
  });
  it('會話與例句都收；有數字、太長、重複（只差標點大小寫）的不出；say 不同才留', () => {
    const items = dictationSentences([
      {
        id: 2,
        sections: [
          {
            id: 'a',
            title: 'a',
            blocks: [
              { type: 'dialog', lines: [{ who: 'A', fr: 'Salut !', zh: '嗨', lemmas: [] }, { who: 'B', fr: 'salut', zh: '嗨', lemmas: [] }] },
              {
                type: 'examples',
                items: [
                  { fr: 'Ça coûte 2 euros.', zh: '兩歐元', lemmas: [] },
                  { fr: 'a'.repeat(MAX_LETTERS + 1), zh: '太長', lemmas: [] },
                  { fr: 'Oui, merci.', zh: '好，謝謝', say: 'Oui, merci !', lemmas: [] },
                  { fr: "D'accord.", zh: '好', say: "D'accord.", lemmas: [] },
                ],
              },
              { type: 'p', text: '說明' },
            ],
          },
        ],
      },
    ]);
    expect(items).toEqual([
      { fr: 'Salut !', zh: '嗨', lesson: 2 },
      { fr: 'Oui, merci.', zh: '好，謝謝', say: 'Oui, merci !', lesson: 2 },
      { fr: "D'accord.", zh: '好', lesson: 2 },
    ]);
  });
  it('每一句的正確答案照原句打，判分是「對」', () => {
    for (const x of dictationSentences([L1])) expect(gradeDictation(x.fr, x.fr).verdict).toBe('ok');
  });
});

describe('一輪', () => {
  it(`最多 ${ROUND_SIZE} 句、不重複；句子不夠就全部`, () => {
    const pool = Array.from({ length: 12 }, (_, i) => i);
    const r = pickRound(pool, ROUND_SIZE, seq(0.1, 0.7, 0.3, 0.9, 0.5));
    expect(r).toHaveLength(ROUND_SIZE);
    expect(new Set(r).size).toBe(ROUND_SIZE);
    expect(pickRound([1, 2], ROUND_SIZE, seq(0.5)).sort()).toEqual([1, 2]);
  });
  it('對比練習的下一題不和上一題一樣', () => {
    const q = nextContrast(10, { pair: 3, which: 'a' }, seq(0.35, 0.2, 0.35, 0.8));
    expect(q).toEqual({ pair: 3, which: 'b' });
  });
});

describe('重音按鈕', () => {
  it('十二個字母：é è ê à â ù û î ï ô ç œ', () => {
    expect([...ACCENT_KEYS]).toEqual(['é', 'è', 'ê', 'à', 'â', 'ù', 'û', 'î', 'ï', 'ô', 'ç', 'œ']);
  });
  it('插在游標處；有選取時換掉選取的字；游標移到插入的字後面', () => {
    expect(insertAt('caf', 3, 3, 'é')).toEqual({ value: 'café', caret: 4 });
    expect(insertAt('un gar on', 6, 7, 'ç')).toEqual({ value: 'un garçon', caret: 7 });
    expect(insertAt('a demain', 0, 1, 'à')).toEqual({ value: 'à demain', caret: 1 });
    expect(insertAt('tr', null, null, 'è')).toEqual({ value: 'trè', caret: 3 });
  });
});

describe('訂正', () => {
  it('顏色以外也寫出哪裡錯：只差重音、寫成別的字、漏寫、多寫', () => {
    const g = gradeDictation('Le café est là et il est bon.', 'le cafe est la et il beau bon très', [['la', 'là']]);
    expect(dictationFixes(g.words)).toEqual(['cafe → café（只差重音記號）', 'la → là', 'beau → est', '多寫了 très']);
  });
});

describe('學習紀錄每一題只記一次（再來一輪、同一題又出現都不再記）', () => {
  it('同一個 key 第二次起不記；不同的 key 各記一次', async () => {
    const { onceEach } = await import('../src/lib/dictation');
    const shouldLog = onceEach();
    const round1 = ['Salut ! Ça va ?', 'Ça va bien, merci. Et toi ?', 'Moi aussi, ça va !'];
    expect(round1.map(shouldLog)).toEqual([true, true, true]);
    // 再來一輪：同樣三句
    expect(round1.map(shouldLog)).toEqual([false, false, false]);
    // 另一次打開頁面：重新算
    expect(onceEach()(round1[0])).toBe(true);
  });
});
