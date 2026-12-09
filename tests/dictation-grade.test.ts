// 聽寫的三級判分（I-04）：對、差一點（只差重音記號或軟音符）、錯。
// 大小寫、標點、撇號的寫法不計；去掉重音後變成另一個字的算錯（詞對在 src/data/accent-pairs.json）。
import { describe, expect, it } from 'vitest';
import { gradeDictation, gradeWord, normalizeTyped, stripAccents } from '../src/lib/french.mjs';
import accentPairs from '../src/data/accent-pairs.json';

const PAIRS = accentPairs.pairs;
const verdict = (target: string, typed: string) => gradeDictation(target, typed, PAIRS).verdict;

describe('正規化', () => {
  it('組合好的字、拆開的重音記號一樣；彎的撇號、反引號當成直的', () => {
    expect(normalizeTyped('Café')).toBe('café');
    expect(normalizeTyped('l’ami')).toBe("l'ami");
    expect(normalizeTyped('l`ami')).toBe("l'ami");
    expect(stripAccents('très déjà garçon où')).toBe('tres deja garcon ou');
    expect(stripAccents('sœur cœur')).toBe('soeur coeur');
    expect(stripAccents("l'été")).toBe("l'ete");
  });
});

describe('一個字', () => {
  it('cafe 對 café 是「差一點」；方向錯（trés）、漏了軟音符（garcon）、œ 寫成 oe 也是', () => {
    expect(gradeWord('café', 'cafe')).toBe('near');
    expect(gradeWord('très', 'trés')).toBe('near');
    expect(gradeWord('garçon', 'garcon')).toBe('near');
    expect(gradeWord('sœur', 'soeur')).toBe('near');
    expect(gradeWord('fête', 'fete')).toBe('near');
  });
  it('大小寫、撇號的寫法不計', () => {
    expect(gradeWord('Café', 'café')).toBe('ok');
    expect(gradeWord("l'ami", 'l’ami')).toBe('ok');
  });
  it('拼錯字母是錯', () => {
    expect(gradeWord('parle', 'parles')).toBe('wrong');
    expect(gradeWord('beaucoup', 'bocoup')).toBe('wrong');
  });
});

describe('去掉重音後變成另一個字：算錯', () => {
  it('詞對資料檔有常見的幾對', () => {
    const flat = PAIRS.map((p) => p.join('/'));
    for (const want of ['a/à', 'ou/où', 'la/là', 'du/dû', 'sur/sûr', 'des/dès', 'côte/côté']) expect(flat).toContain(want);
  });
  for (const [plain, other] of PAIRS) {
    it(`${plain} 和 ${other} 兩個方向都算錯`, () => {
      expect(verdict(`Je dis ${other} ici.`, `je dis ${plain} ici`)).toBe('wrong');
      expect(verdict(`Je dis ${plain} ici.`, `je dis ${other} ici`)).toBe('wrong');
    });
  }
  it('真的句子：où 寫成 ou、à 寫成 a 是錯', () => {
    expect(verdict('Où est la gare ?', 'ou est la gare')).toBe('wrong');
    expect(verdict('Il va à Paris.', 'il va a Paris')).toBe('wrong');
  });
});

describe('一句', () => {
  it('對：大小寫、句尾與句中的標點、多的空白都不計', () => {
    expect(verdict('Salut, ça va ?', 'salut ça va')).toBe('ok');
    expect(verdict('Salut, ça va ?', '  Salut,   ça va!! ')).toBe('ok');
    expect(verdict("J'aime le café.", 'j’aime le café')).toBe('ok');
    expect(verdict("L'ami est ici.", "l' ami est ici")).toBe('ok');
    expect(verdict("Aujourd'hui, il fait beau.", "aujourd'hui il fait beau")).toBe('ok');
  });
  it('差一點：只差重音記號', () => {
    const r = gradeDictation('Le café est très bon.', 'le cafe est tres bon', PAIRS);
    expect(r.verdict).toBe('near');
    expect(r.words.find((w) => w.status === 'near')).toMatchObject({ text: 'cafe', expected: 'café' });
  });
  it('錯：漏寫、多寫、寫成別的字都標出來', () => {
    const miss = gradeDictation('Salut, ça va ?', 'salut va', PAIRS);
    expect(miss.verdict).toBe('wrong');
    expect(miss.words).toContainEqual({ text: '', expected: 'ça', status: 'missing' });
    const extra = gradeDictation('Salut, ça va ?', 'salut ça va bien', PAIRS);
    expect(extra.words).toContainEqual({ text: 'bien', expected: '', status: 'extra' });
    const other = gradeDictation('Je parle français.', 'je parles français', PAIRS);
    expect(other.words).toContainEqual({ text: 'parles', expected: 'parle', status: 'wrong' });
  });
  it('拆開的重音記號（e＋U+0301）、反引號與彎的撇號，從輸入到判分都當成一樣', () => {
    expect(verdict('Le café est là.', 'Le café est là')).toBe('ok');
    expect(verdict("J'aime le thé.", 'j`aime le thé')).toBe('ok');
    expect(verdict("J'aime le thé.", 'j‘aime le thé')).toBe('ok');
    expect(verdict("L'ami est ici.", 'l＇ami est ici')).toBe('ok');
    expect(gradeWord("l'ami", 'lʼami')).toBe('ok');
  });
  it("省略號連著寫才對（lami 不是 l'ami）；沒寫是錯", () => {
    expect(verdict("L'ami est ici.", 'lami est ici')).toBe('wrong');
    expect(verdict('Salut !', '')).toBe('wrong');
    expect(verdict('Salut !', '   ')).toBe('wrong');
  });
});
