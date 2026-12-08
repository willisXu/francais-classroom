// 法文的冠詞推導（src/lib/french.mjs）：定冠詞、不定冠詞、部分冠詞、否定後的 de、à／de 的縮合、ce／cet、母音前的 mon、bel／nouvel／vieil；
// 省略看緊接的下一個字（母音或 h muet），h aspiré 與不省略清單（src/data/french-elision.json）不省略；同形不同性的字看卡片
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { prerender } from 'react-dom/static';
import { CardBack, articleFacts } from '../src/components/CardBack';
import { VocabRow } from '../src/pages/Deck';
import type { VocabItem } from '../src/data/types';
import sampleVocab from '../content/samples/000-vocab.json';
import courseVocab from '../content/vocab/001.json';
import {
  H_ASPIRE,
  cardWithArticle,
  NO_ELISION,
  buildLexicon,
  contract,
  definiteArticle,
  demonstrative,
  elisionBefore,
  indefiniteArticle,
  isHAspire,
  joinArticle,
  liaisonBefore,
  negativeDe,
  nounWithArticle,
  partitiveArticle,
  pluralOf,
  possessive,
  prenominal,
  regularPlural,
} from '../src/lib/french.mjs';
import data from '../src/data/french-elision.json';

const noun = (lemma: string, gender: 'm' | 'f', extra: Record<string, unknown> = {}) => ({ id: `x-${lemma}`, lemma, pos: 'noun', gender, ...extra });

describe('定冠詞 le、la、l\'、les', () => {
  it('陽性 le、陰性 la；母音或 h muet 開頭省略成 l\'；複數 les', () => {
    expect(definiteArticle('m', 'café')).toBe('le');
    expect(definiteArticle('f', 'plage')).toBe('la');
    expect(definiteArticle('f', 'eau')).toBe("l'");
    expect(definiteArticle('m', 'ami')).toBe("l'");
    expect(definiteArticle('m', 'hôtel')).toBe("l'");
    expect(definiteArticle('m', 'homme')).toBe("l'");
    expect(definiteArticle('f', 'heure')).toBe("l'");
    expect(definiteArticle('m', 'café', { number: 'pl' })).toBe('les');
    expect(definiteArticle('m', 'amis', { number: 'pl' })).toBe('les');
  });

  it('省略看緊接的下一個字（不是看名詞）：l\'ami 但 le nouvel ami；la petite amie', () => {
    expect(definiteArticle('m', 'nouvel')).toBe('le');
    expect(definiteArticle('f', 'petite')).toBe('la');
    expect(definiteArticle('m', 'ancien')).toBe("l'");
  });

  it('h aspiré 不省略：le héros、la honte、le haricot、le hamburger、la hauteur、le huit', () => {
    for (const w of ['héros', 'haricot', 'hamburger', 'hasard', 'hall', 'hamac', 'hamster', 'handicap', 'hibou', 'hockey', 'homard', 'huit', 'haut'])
      expect(definiteArticle('m', w), w).toBe('le');
    for (const w of ['honte', 'hache', 'haie', 'haine', 'hâte', 'hauteur', 'housse']) expect(definiteArticle('f', w), w).toBe('la');
  });

  it('héroïne 是 h muet（l\'héroïne），héros 是 h aspiré（le héros）', () => {
    expect(definiteArticle('f', 'héroïne')).toBe("l'");
    expect(definiteArticle('m', 'héros')).toBe('le');
    expect(isHAspire('héros')).toBe(true);
    expect(isHAspire('héroïne')).toBe(false);
  });

  it('不省略清單：le onze、le onzième、le oui、le yaourt、le yoga；y＋子音省略（l\'ypérite）', () => {
    for (const w of ['onze', 'onzième', 'oui', 'yaourt', 'yoga', 'yacht']) expect(definiteArticle('m', w), w).toBe('le');
    expect(definiteArticle('f', 'ypérite')).toBe("l'");
    expect(elisionBefore('y')).toBe(true); // j'y、n'y
  });

  it('單字卡標了 h_aspire 的字也不省略（清單以外的字）', () => {
    expect(definiteArticle('m', 'hérisson')).toBe('le');
    expect(definiteArticle('m', 'hippie')).toBe("l'");
    expect(definiteArticle('m', 'hippie', { hAspire: true })).toBe('le');
    expect(definiteArticle('m', 'hippie', { hAspire: new Set(['hippie']) })).toBe('le');
  });

  it('清單的複數、陰性也算：les haricots、la haute montagne、honteuse', () => {
    for (const w of ['haricots', 'haute', 'hautes', 'hiboux', 'haut-parleur', 'honteuse']) expect(isHAspire(w), w).toBe(true);
    expect(isHAspire('hôtel')).toBe(false);
    expect(isHAspire('heure')).toBe(false);
  });

  it('資料檔至少有任務卡列的 h aspiré 與不省略清單（改資料檔要在這裡加例子）', () => {
    for (const w of ['hache', 'haie', 'haine', 'hall', 'hamac', 'hamburger', 'hamster', 'handicap', 'haricot', 'hasard', 'hâte', 'haut', 'hauteur', 'héros', 'hibou', 'hockey', 'homard', 'honte', 'housse', 'huit'])
      expect(H_ASPIRE.has(w), w).toBe(true);
    for (const w of ['onze', 'onzième', 'oui', 'yaourt', 'yoga']) expect(NO_ELISION.has(w), w).toBe(true);
    expect(data.h_aspire).not.toContain('héroïne');
    expect(new Set(data.h_aspire).size).toBe(data.h_aspire.length);
    for (const w of data.h_aspire) expect(w, w).toBe(w.normalize('NFC').toLowerCase());
  });
});

describe('不定冠詞、部分冠詞、否定後的 de', () => {
  it('un、une、des（不省略）', () => {
    expect(indefiniteArticle('m')).toBe('un');
    expect(indefiniteArticle('f')).toBe('une');
    expect(indefiniteArticle('f', { number: 'pl' })).toBe('des');
  });

  it('du、de la、de l\'（母音或 h muet）；h aspiré 照常 du、de la', () => {
    expect(partitiveArticle('m', 'pain')).toBe('du');
    expect(partitiveArticle('f', 'salade')).toBe('de la');
    expect(partitiveArticle('f', 'eau')).toBe("de l'");
    expect(partitiveArticle('m', 'argent')).toBe("de l'");
    expect(partitiveArticle('f', 'huile')).toBe("de l'");
    expect(partitiveArticle('m', 'homard')).toBe('du');
    expect(partitiveArticle('f', 'haine')).toBe('de la');
  });

  it('否定以後 un、une、des、du、de la、de l\' 都變成 de／d\'', () => {
    expect(negativeDe('chat')).toBe('de');
    expect(negativeDe('eau')).toBe("d'");
    expect(negativeDe('amis')).toBe("d'");
    expect(negativeDe('haricots')).toBe('de');
  });
});

describe('à、de 和 le、les 的縮合', () => {
  it('à＋le → au、à＋les → aux、de＋le → du、de＋les → des；la、l\' 不縮合', () => {
    expect(contract('à', 'le')).toBe('au');
    expect(contract('à', 'les')).toBe('aux');
    expect(contract('de', 'le')).toBe('du');
    expect(contract('de', 'les')).toBe('des');
    expect(contract('à', 'la')).toBe('à la');
    expect(contract('à', "l'")).toBe("à l'");
    expect(contract('de', 'la')).toBe('de la');
    expect(contract('de', "l'")).toBe("de l'");
    expect(contract('pour', 'le')).toBeNull();
  });
});

describe('ce、cet、cette、ces；mon、ton、son；bel、nouvel、vieil', () => {
  it('陽性單數母音或 h muet 前是 cet；h aspiré 照樣 ce', () => {
    expect(demonstrative('m', 'livre')).toBe('ce');
    expect(demonstrative('m', 'homme')).toBe('cet');
    expect(demonstrative('m', 'ami')).toBe('cet');
    expect(demonstrative('m', 'héros')).toBe('ce');
    expect(demonstrative('f', 'amie')).toBe('cette');
    expect(demonstrative('m', 'amis', { number: 'pl' })).toBe('ces');
  });

  it('陰性單數的字是母音或 h muet 開頭時也用 mon、ton、son（mon amie）；h aspiré 用 ma（ma honte）', () => {
    expect(possessive('mon', 'f', 'amie')).toBe('mon');
    expect(possessive('ton', 'f', 'école')).toBe('ton');
    expect(possessive('son', 'f', 'histoire')).toBe('son');
    expect(possessive('mon', 'f', 'honte')).toBe('ma');
    expect(possessive('mon', 'f', 'table')).toBe('ma');
    expect(possessive('son', 'm', 'livre')).toBe('son');
    expect(possessive('mon', 'f', 'amies', { number: 'pl' })).toBe('mes');
  });

  it('un bel ami、le nouvel an、un vieil homme；子音與 h aspiré 前照常', () => {
    expect(prenominal('beau', 'm', 'ami')).toBe('bel');
    expect(prenominal('nouveau', 'm', 'an')).toBe('nouvel');
    expect(prenominal('vieux', 'm', 'homme')).toBe('vieil');
    expect(prenominal('beau', 'm', 'garçon')).toBe('beau');
    expect(prenominal('beau', 'm', 'héros')).toBe('beau');
    expect(prenominal('beau', 'f', 'amie')).toBe('belle');
    expect(prenominal('vieux', 'f', 'amie')).toBe('vieille');
    expect(prenominal('beau', 'm', 'amis', { number: 'pl' })).toBe('beaux');
    expect(prenominal('grand', 'm', 'ami')).toBeNull();
    expect(joinArticle('un', prenominal('beau', 'm', 'ami')!)).toBe('un bel');
  });
});

describe('連音', () => {
  it('母音、h muet、yeux 前可以連音；h aspiré、onze、oui、子音前不行', () => {
    for (const w of ['amis', 'hôtels', 'yeux']) expect(liaisonBefore(w), w).toBe(true);
    for (const w of ['haricots', 'onze', 'oui', 'livres']) expect(liaisonBefore(w), w).toBe(false);
  });
});

describe('單字卡的名詞加冠詞（單字卡背面、單字牌組）', () => {
  it('le café、l\'eau、la plage、le héros（卡片標了 h_aspire）', () => {
    expect(nounWithArticle(noun('café', 'm'))).toBe('le café');
    expect(nounWithArticle(noun('eau', 'f', { plural: 'eaux' }))).toBe("l'eau");
    expect(nounWithArticle(noun('plage', 'f'))).toBe('la plage');
    expect(nounWithArticle(noun('héros', 'm', { h_aspire: true }))).toBe('le héros');
    expect(nounWithArticle(noun('hippie', 'm', { h_aspire: true }))).toBe('le hippie');
  });

  it('複數：規則的加 s（s、x、z 結尾不變）、不規則的看卡片的 plural', () => {
    expect(nounWithArticle(noun('café', 'm'), { number: 'pl' })).toBe('les cafés');
    expect(nounWithArticle(noun('eau', 'f', { plural: 'eaux' }), { number: 'pl' })).toBe('les eaux');
    expect(nounWithArticle(noun('prix', 'm'), { number: 'pl' })).toBe('les prix');
    expect(regularPlural('nez')).toBe('nez');
    expect(pluralOf({ lemma: 'œil', plural: 'yeux' })).toBe('yeux');
  });

  it('不定冠詞與人的陰性形（fem）：un étudiant、une étudiante、l\'étudiante；陰陽同形 un élève、une élève', () => {
    const etudiant = noun('étudiant', 'm', { fem: 'étudiante' });
    expect(nounWithArticle(etudiant, { definite: false })).toBe('un étudiant');
    expect(nounWithArticle(etudiant, { definite: false, feminine: true })).toBe('une étudiante');
    expect(nounWithArticle(etudiant, { feminine: true })).toBe("l'étudiante");
    expect(nounWithArticle(etudiant, { feminine: true, number: 'pl' })).toBe('les étudiantes');
    expect(nounWithArticle(noun('élève', 'm', { fem: 'élève' }), { definite: false, feminine: true })).toBe('une élève');
    expect(nounWithArticle(noun('café', 'm'), { feminine: true })).toBeNull();
  });

  it('不是名詞、沒寫陰陽性時不加冠詞', () => {
    expect(nounWithArticle({ lemma: 'bonjour', pos: 'interjection' })).toBeNull();
    expect(nounWithArticle({ lemma: 'chose', pos: 'noun' })).toBeNull();
  });

  it('同形不同性的字看卡片（原形 id）：le livre（書）、la livre（磅）', () => {
    const book = { id: 'a1-0101', lemma: 'livre', pos: 'noun', gender: 'm' };
    const pound = { id: 'a1-0102', lemma: 'livre', pos: 'noun', gender: 'f' };
    expect(nounWithArticle(book)).toBe('le livre');
    expect(nounWithArticle(pound)).toBe('la livre');
    expect(nounWithArticle(pound, { definite: false })).toBe('une livre');
    expect(buildLexicon([book, pound]).get('livre')?.map((e) => [e.id, e.gender])).toEqual([
      ['a1-0101', 'm'],
      ['a1-0102', 'f'],
    ]);
  });

  it('字典收原形、複數、陰性形與它的複數；動詞收原形', () => {
    const lex = buildLexicon([noun('étudiant', 'm', { fem: 'étudiante' }), noun('eau', 'f', { plural: 'eaux' }), { id: 'x-voir', lemma: 'voir', pos: 'verb' }]);
    expect(lex.get('étudiantes')?.[0]).toMatchObject({ gender: 'f', number: 'pl' });
    expect(lex.get('eaux')?.[0]).toMatchObject({ gender: 'f', number: 'pl' });
    expect(lex.get('voir')?.[0]).toMatchObject({ pos: 'verb' });
  });
});

describe('單字卡背面（CardBack）與單字牌組（Deck）顯示推導出的冠詞', () => {
  const card = (lemma: string) => (sampleVocab.items as VocabItem[]).find((c) => c.lemma === lemma)!;
  /** 畫出來的 HTML → 畫面上的字（拿掉標籤與 React 的 <!-- -->，撇號還原） */
  async function shown(node: ReturnType<typeof createElement>) {
    const { prelude } = await prerender(node);
    return (await new Response(prelude).text()).replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ');
  }

  it('背面：le café／les cafés、l\'eau／les eaux、la plage／les plages、le héros／les héros（h aspiré）', async () => {
    expect(articleFacts(card('café'))).toEqual(['le café／les cafés']);
    expect(articleFacts(card('eau'))).toEqual(["l'eau／les eaux"]);
    expect(articleFacts(card('plage'))).toEqual(['la plage／les plages']);
    expect(articleFacts(card('héros'))).toEqual(['le héros／les héros', 'h aspiré（不省略、不連音）']);
    expect(articleFacts(card('étudiant'))).toEqual(["l'étudiant／les étudiants", 'un étudiant／une étudiante']);
    expect(articleFacts(card('élève'))).toEqual(["l'élève／les élèves", 'un élève／une élève']);
    const html = await shown(createElement(CardBack, { item: card('eau') }));
    expect(html).toContain("名詞 · f. 陰性 · l'eau／les eaux");
  });

  it('同形不同性：兩張 livre 卡各自是 le livre、la livre', () => {
    const [book, pound] = (sampleVocab.items as VocabItem[]).filter((c) => c.lemma === 'livre');
    expect([articleFacts(book), articleFacts(pound)]).toEqual([['le livre／les livres'], ['la livre／les livres']]);
  });

  it('稱呼（madame、monsieur）不加冠詞，照舊顯示不規則的複數；不是名詞的字沒有冠詞', () => {
    const madame = (courseVocab.items as VocabItem[]).find((c) => c.lemma === 'madame')!;
    expect(cardWithArticle(madame)).toBeNull();
    expect(articleFacts(madame)).toEqual(['複數 mesdames']);
    expect(articleFacts(card('vouloir'))).toEqual([]);
  });

  it('單字牌組的每一列：冠詞＋原形＋陰陽性標記', async () => {
    const status = { label: '新卡', cls: 's-new' };
    expect(await shown(createElement(VocabRow, { item: card('eau'), status }))).toContain("l'eau f.");
    expect(await shown(createElement(VocabRow, { item: card('héros'), status }))).toContain('le héros m.');
    expect(await shown(createElement(VocabRow, { item: card('plage'), status }))).toContain('la plage f.');
    const madame = (courseVocab.items as VocabItem[]).find((c) => c.lemma === 'madame')!;
    expect(await shown(createElement(VocabRow, { item: madame, status }))).toContain(' madame f.');
  });
});
