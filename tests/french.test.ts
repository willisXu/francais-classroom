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

  it('陰陽同形（fem 和原形一樣：élève、enfant）顯示「m./f. 陰陽同形」，不是只標 m.', async () => {
    expect(await shown(createElement(CardBack, { item: card('élève') }))).toContain('名詞 · m./f. 陰陽同形');
    expect(await shown(createElement(VocabRow, { item: card('élève'), status: { label: '新卡', cls: 's-new' } }))).toContain("l'élève m./f.");
    const enfant = { id: 'x-enfant', lemma: 'enfant', pos: 'noun', gender: 'm', fem: 'enfant', zh: '小孩' } as VocabItem;
    expect(await shown(createElement(CardBack, { item: enfant }))).toContain('名詞 · m./f. 陰陽同形');
  });

  it('只有複數的字（number: "pl"）：背面是 les toilettes，「只有複數」標在陰陽性那一段（F-02 複驗：不再另外寫一次）', async () => {
    const toilettes = { id: 'x-toilettes', lemma: 'toilettes', pos: 'noun', gender: 'f', number: 'pl', zh: '廁所' } as VocabItem;
    expect(articleFacts(toilettes)).toEqual(['les toilettes']);
    expect(await shown(createElement(CardBack, { item: toilettes }))).toContain('名詞 · f. pl. 陰性、只有複數 · les toilettes');
    // 範例單字的 toilettes（有 note）背面也只出現一次
    expect((await shown(createElement(CardBack, { item: card('toilettes') }))).match(/只有複數/g) ?? []).toHaveLength(1);
    expect(await shown(createElement(VocabRow, { item: toilettes, status: { label: '新卡', cls: 's-new' } }))).toContain('les toilettes f.');
  });
});

describe('F-02 第一輪審查：h＋y、名詞片語、複數、只有複數、陰性形的 h、補上的 h aspiré', () => {
  it("h 後面接 y 是母音開頭：l'hypermarché、l'hygiène、l'hypothèse、l'hymne、cet hypermarché、mon hygiène", () => {
    for (const w of ['hypermarché', 'hygiène', 'hypothèse', 'hymne']) expect(elisionBefore(w), w).toBe(true);
    expect(nounWithArticle(noun('hypermarché', 'm'))).toBe("l'hypermarché");
    expect(demonstrative('m', 'hypermarché')).toBe('cet');
    expect(possessive('mon', 'f', 'hygiène')).toBe('mon');
  });

  it("名詞片語看第一個字（空格與連字號都切）：le haricot vert、le hockey sur glace；l'hôtel de ville", () => {
    expect(definiteArticle('m', 'haricot vert')).toBe('le');
    expect(definiteArticle('m', 'hockey sur glace')).toBe('le');
    expect(isHAspire('haricot vert')).toBe(true);
    expect(definiteArticle('m', 'hôtel de ville')).toBe("l'");
    expect(nounWithArticle(noun('haricot vert', 'm', { plural: 'haricots verts' }))).toBe('le haricot vert');
  });

  it('複數照法文規則推導：-eau、-au、-eu、-œu 加 x（pneu、bleu、landau 例外）；-al → -aux（bal、carnaval、festival、chacal、récital、régal 例外）', () => {
    const cases: Record<string, string> = {
      gâteau: 'gâteaux', eau: 'eaux', tuyau: 'tuyaux', jeu: 'jeux', cheveu: 'cheveux', vœu: 'vœux', pneu: 'pneus', bleu: 'bleus', landau: 'landaus',
      journal: 'journaux', cheval: 'chevaux', bal: 'bals', carnaval: 'carnavals', festival: 'festivals', chacal: 'chacals', récital: 'récitals', régal: 'régals',
    };
    for (const [w, pl] of Object.entries(cases)) expect(regularPlural(w), w).toBe(pl);
  });

  it('-ail 加 s（travail、vitrail、corail、émail、bail、soupirail、vantail → -aux）；-ou 加 s（bijou、caillou、chou、genou、hibou、joujou、pou 加 x）；-s、-x、-z 不變', () => {
    const cases: Record<string, string> = {
      détail: 'détails', rail: 'rails', travail: 'travaux', vitrail: 'vitraux', corail: 'coraux', émail: 'émaux', bail: 'baux', soupirail: 'soupiraux', vantail: 'vantaux',
      trou: 'trous', clou: 'clous', bijou: 'bijoux', caillou: 'cailloux', chou: 'choux', genou: 'genoux', hibou: 'hiboux', joujou: 'joujoux', pou: 'poux',
      prix: 'prix', choix: 'choix', nez: 'nez', bus: 'bus', café: 'cafés',
    };
    for (const [w, pl] of Object.entries(cases)) expect(regularPlural(w), w).toBe(pl);
  });

  it('卡片沒寫 plural 時照規則推導（les gâteaux、les journaux、les bijoux），不規則的看卡片（les yeux）', () => {
    expect(nounWithArticle(noun('gâteau', 'm'), { number: 'pl' })).toBe('les gâteaux');
    expect(nounWithArticle(noun('journal', 'm'), { number: 'pl' })).toBe('les journaux');
    expect(nounWithArticle(noun('bijou', 'm'), { number: 'pl' })).toBe('les bijoux');
    expect(nounWithArticle(noun('œil', 'm', { plural: 'yeux' }), { number: 'pl' })).toBe('les yeux');
  });

  it('只有複數的字（number: "pl"）：les toilettes、des vacances、les lunettes、les États-Unis；字典收成複數', () => {
    expect(nounWithArticle(noun('toilettes', 'f', { number: 'pl' }))).toBe('les toilettes');
    expect(nounWithArticle(noun('vacances', 'f', { number: 'pl' }), { definite: false })).toBe('des vacances');
    expect(nounWithArticle(noun('lunettes', 'f', { number: 'pl' }), { number: 'pl' })).toBe('les lunettes');
    expect(nounWithArticle(noun('États-Unis', 'm', { number: 'pl' }))).toBe('les États-Unis');
    const gens = noun('gens', 'm', { number: 'pl' });
    expect(pluralOf(gens)).toBe('gens');
    expect(buildLexicon([gens]).get('gens')).toEqual([expect.objectContaining({ gender: 'm', number: 'pl' })]);
  });

  it("h_aspire 只算原形：héros 是 h aspiré（le héros），陰性形 héroïne 自己看（l'héroïne）；陰陽同形的人照原形", () => {
    const heros = noun('héros', 'm', { fem: 'héroïne', h_aspire: true });
    expect(nounWithArticle(heros)).toBe('le héros');
    expect(nounWithArticle(heros, { feminine: true })).toBe("l'héroïne");
    expect(nounWithArticle(heros, { feminine: true, number: 'pl' })).toBe('les héroïnes');
    expect(nounWithArticle(noun('hippie', 'm', { fem: 'hippie', h_aspire: true }), { feminine: true })).toBe('la hippie');
  });

  it('h aspiré 補上 hachis、haddock、hammam、harcèlement、hurlement；-er 動詞的變化形也算（je hume、il hisse、ils hurlent、je harcèle）', () => {
    for (const w of ['hachis', 'haddock', 'hammam', 'harcèlement', 'hurlement']) expect(isHAspire(w), w).toBe(true);
    for (const w of ['hume', 'humes', 'hument', 'humons', 'humez', 'humé', 'humait', 'hisse', 'hissons', 'hoche', 'harcèle', 'harcèlent', 'harcelons', 'hurle', 'hurlera', 'heurte', 'hante', 'hausse', 'hue', 'halète'])
      expect(isHAspire(w), w).toBe(true);
    for (const w of ['humain', 'humide', 'humeur', 'humour', 'huile', 'huître', 'habite', 'hiver', 'horaire', 'hôtel', 'heure', 'héroïne']) expect(isHAspire(w), w).toBe(false);
    expect(definiteArticle('m', 'hachis')).toBe('le');
  });
});

/* ---------------- F-02 複驗（第三回合）：推導不了的複數、單字卡背面 ---------------- */

describe('F-02 複驗：推導不了的複數不會自己加 s；單字卡背面不重複、h aspiré 只標在原形旁', () => {
  /** 推導不了的名詞與複數（複驗列的；ciel、aïeul 意思不同時另外有 ciels、aïeuls） */
  const IRREGULAR: [string, 'm' | 'f', string][] = [
    ['œil', 'm', 'yeux'],
    ['ciel', 'm', 'cieux'],
    ['aïeul', 'm', 'aïeux'],
    ['bonhomme', 'm', 'bonshommes'],
    ['gentilhomme', 'm', 'gentilshommes'],
    ['monsieur', 'm', 'messieurs'],
    ['madame', 'f', 'mesdames'],
    ['mademoiselle', 'f', 'mesdemoiselles'],
  ];
  const sample = (lemma: string) => (sampleVocab.items as VocabItem[]).find((c) => c.lemma === lemma)!;
  /** 畫出來的 HTML → 畫面上的字（拿掉標籤與 React 的 <!-- -->，撇號還原；相鄰的字照原樣接起來） */
  async function shown(node: ReturnType<typeof createElement>) {
    const { prelude } = await prerender(node);
    return (await new Response(prelude).text()).replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'");
  }

  it('卡片沒寫 plural 時照清單推導（les yeux、les cieux、les messieurs），不會自己加 s（les œils、les ciels）', () => {
    for (const [lemma, gender, plural] of IRREGULAR) {
      expect(pluralOf({ lemma }), lemma).toBe(plural);
      expect(regularPlural(lemma), lemma).toBe(plural);
      expect(nounWithArticle(noun(lemma, gender), { number: 'pl' }), lemma).toBe(`les ${plural}`);
      const lex = buildLexicon([noun(lemma, gender)]);
      expect(lex.get(plural)?.[0], lemma).toMatchObject({ gender, number: 'pl' });
      expect(lex.has(`${lemma}s`), lemma).toBe(false);
    }
  });

  it("單字卡背面：œil、ciel 沒寫 plural 也是 l'œil／les yeux、le ciel／les cieux（不是 les œils）", async () => {
    const oeil = { id: 'x-oeil', lemma: 'œil', pos: 'noun', gender: 'm', zh: '眼睛' } as VocabItem;
    const ciel = { id: 'x-ciel', lemma: 'ciel', pos: 'noun', gender: 'm', zh: '天空' } as VocabItem;
    expect(articleFacts(oeil)).toEqual(["l'œil／les yeux"]);
    expect(articleFacts(ciel)).toEqual(['le ciel／les cieux']);
    expect(await shown(createElement(CardBack, { item: oeil }))).not.toContain('œils');
  });

  it('只有複數的字（toilettes）：背面「只有複數」只出現一次', async () => {
    const toilettes = { id: 'x-toilettes', lemma: 'toilettes', pos: 'noun', gender: 'f', number: 'pl', zh: '廁所' } as VocabItem;
    const html = await shown(createElement(CardBack, { item: toilettes }));
    expect(html.match(/只有複數/g) ?? []).toHaveLength(1);
    expect(html).toContain('名詞 · f. pl. 陰性、只有複數 · les toilettes');
  });

  it("héros 寫了 fem héroïne：h aspiré 只標在 héros 旁（le héros（h aspiré…）／l'héroïne），不寫成「un héros／une héroïne · h aspiré」", async () => {
    const heros = { id: 'x-heros', lemma: 'héros', pos: 'noun', gender: 'm', fem: 'héroïne', h_aspire: true, zh: '英雄；主角' } as VocabItem;
    expect(articleFacts(heros)).toEqual(['le héros／les héros', "le héros（h aspiré：不省略、不連音）／l'héroïne"]);
    const html = await shown(createElement(CardBack, { item: heros }));
    expect(html.match(/h aspiré/g) ?? []).toHaveLength(1);
    expect(html).toContain("le héros（h aspiré：不省略、不連音）／l'héroïne");
    expect(html).not.toContain('une héroïne');
    // 陰性形自己也是 h aspiré（資料檔的 handicapé）時兩邊都標
    const handicape = { id: 'x-handicape', lemma: 'handicapé', pos: 'noun', gender: 'm', fem: 'handicapée', h_aspire: true, zh: '身心障礙者' } as VocabItem;
    expect(articleFacts(handicape)).toEqual(['le handicapé／les handicapés', 'le handicapé（h aspiré：不省略、不連音）／la handicapée（h aspiré）']);
    // 沒有陰性形、陰陽同形（同一個字）照舊：h aspiré 另外一段
    expect(articleFacts(sample('héros'))).toEqual(['le héros／les héros', 'h aspiré（不省略、不連音）']);
    const hippie = { id: 'x-hippie', lemma: 'hippie', pos: 'noun', gender: 'm', fem: 'hippie', h_aspire: true, zh: '嬉皮' } as VocabItem;
    expect(articleFacts(hippie)).toEqual(['le hippie／les hippies', 'un hippie／une hippie', 'h aspiré（不省略、不連音）']);
  });
});
