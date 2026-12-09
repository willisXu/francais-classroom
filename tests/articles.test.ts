// 冠詞推導（src/lib/french.mjs）：看緊接的下一個字；母音前省略；à、de 和 le、les 縮合；所有格前面不加冠詞
import { describe, expect, it } from 'vitest';
import {
  allowedArticles, articulated, buildLexicon, checkArticles, definiteArticle, indefiniteArticle, joinArticle, joinTiles, nounWithArticle, onset,
  possessiveTakesArticle, tokenize,
} from '../src/lib/french.mjs';

const LEX = buildLexicon([
  { lemma: 'étudiant', pos: 'noun', gender: 'm', plural: 'étudiants' },
  { lemma: 'ami', pos: 'noun', gender: 'm', plural: 'amis' },
  { lemma: 'amie', pos: 'noun', gender: 'f', plural: 'amies' },
  { lemma: 'maison', pos: 'noun', gender: 'f', plural: 'maisons' },
  { lemma: 'école', pos: 'noun', gender: 'f', plural: 'écoles' },
  { lemma: 'café', pos: 'noun', gender: 'm', plural: 'cafés' },
  { lemma: 'sucre', pos: 'noun', gender: 'm', plural: 'sucres' },
  { lemma: 'prix', pos: 'noun', gender: 'm', plural: 'prix' },
  { lemma: 'héros', pos: 'noun', gender: 'm', plural: 'héros' },
  { lemma: 'touriste', pos: 'noun', gender: 'mf', plural: 'touristes' },
  { lemma: 'grand', pos: 'adjective' },
]);
const fixes = (s: string) => checkArticles(s, LEX).map((p) => `${p.rule}:${p.fix}`);

describe('字的開頭', () => {
  it('母音（含不發音的 h）、h 嘘音、子音（y 開頭、onze、oui 也當子音）', () => {
    expect(['ami', 'hôtel', 'homme', 'école', 'œuf', 'île'].map(onset)).toEqual(Array(6).fill('vowel'));
    expect(['héros', 'haricot', 'hibou', 'huit'].map(onset)).toEqual(Array(4).fill('aspirate'));
    expect(['livre', 'yaourt', 'onze', 'oui'].map(onset)).toEqual(Array(4).fill('consonant'));
  });
});

describe('定冠詞與不定冠詞：看緊接的下一個字', () => {
  it("單數：le、la，母音或不發音的 h 前一律 l'；h 嘘音不省略", () => {
    expect(joinArticle(definiteArticle('café', 'm'), 'café')).toBe('le café');
    expect(joinArticle(definiteArticle('maison', 'f'), 'maison')).toBe('la maison');
    expect(joinArticle(definiteArticle('ami', 'm'), 'ami')).toBe("l'ami");
    expect(joinArticle(definiteArticle('école', 'f'), 'école')).toBe("l'école");
    expect(joinArticle(definiteArticle('hôtel', 'm'), 'hôtel')).toBe("l'hôtel");
    expect(joinArticle(definiteArticle('héros', 'm'), 'héros')).toBe('le héros');
    expect(definiteArticle('yaourt', 'm')).toBe('le');
  });

  it('中間有形容詞時看形容詞：le grand ami、la petite école', () => {
    expect(joinArticle(definiteArticle('grand', 'm'), 'grand ami')).toBe('le grand ami');
    expect(joinArticle(definiteArticle('petite', 'f'), 'petite école')).toBe('la petite école');
  });

  it('複數一律 les；不定冠詞 un、une、des（母音前也不省略）', () => {
    expect(['amis', 'maisons', 'héros'].map((w) => definiteArticle(w, 'm', 'pl'))).toEqual(['les', 'les', 'les']);
    expect(indefiniteArticle('ami', 'm')).toBe('un');
    expect(indefiniteArticle('amie', 'f')).toBe('une');
    expect(indefiniteArticle('école', 'f')).toBe('une');
    expect(indefiniteArticle('amis', 'm', 'pl')).toBe('des');
    expect(allowedArticles('livre', 'm')).toEqual(['le']);
  });

  it('à、de 和 le、les 縮合；la、l\' 不縮合', () => {
    expect(['le', 'la', "l'", 'les'].map((a) => articulated('à', a))).toEqual(['au', 'à la', "à l'", 'aux']);
    expect(['le', 'la', "l'", 'les'].map((a) => articulated('de', a))).toEqual(['du', 'de la', "de l'", 'des']);
    expect(articulated('pour', 'le')).toBeNull();
    expect(articulated('de', 'un')).toBeNull();
    expect(joinArticle(articulated('de', "l'")!, 'eau')).toBe("de l'eau");
  });

  it('單字卡上的名詞加冠詞；陰陽同形用陽性', () => {
    expect(nounWithArticle({ lemma: 'étudiant', pos: 'noun', gender: 'm', plural: 'étudiants' })).toBe("l'étudiant");
    expect(nounWithArticle({ lemma: 'étudiant', pos: 'noun', gender: 'm', plural: 'étudiants' }, 'pl')).toBe('les étudiants');
    expect(nounWithArticle({ lemma: 'table', pos: 'noun', gender: 'f', plural: 'tables' })).toBe('la table');
    expect(nounWithArticle({ lemma: 'touriste', pos: 'noun', gender: 'mf', plural: 'touristes' })).toBe('le touriste');
    expect(nounWithArticle({ lemma: 'boire', pos: 'verb' })).toBeNull();
  });
});

describe('所有格', () => {
  it('法文的所有格前面一律不加冠詞', () => {
    expect(possessiveTakesArticle('ma', 'mère')).toBe(false);
    expect(possessiveTakesArticle('mes', 'parents')).toBe(false);
  });
});

describe('斷詞與詞塊', () => {
  it("省略號跟著前面的字；aujourd'hui、quelqu'un 是一個字；連字號分開", () => {
    expect(tokenize("Qu'est-ce que c'est ? L'ami d'Anne.").map((t) => t.text)).toEqual(["Qu'", 'est', 'ce', 'que', "c'", 'est', "L'", 'ami', "d'", 'Anne']);
    expect(tokenize("Aujourd'hui, quelqu'un arrive.").map((t) => t.text)).toEqual(["Aujourd'hui", "quelqu'un", 'arrive']);
    expect(tokenize('l’ami').map((t) => t.text)).toEqual(["l'", 'ami']);
  });
  it("詞塊接成句子：l'、j'、qu' 直接接下一個字", () => {
    expect(joinTiles(["J'", 'aime', "l'", 'eau.'])).toBe("J'aime l'eau.");
  });
});

describe('句子裡的冠詞', () => {
  it('母音前要省略：建議的寫法照原本的大小寫（Le ami → L\'ami、je aime → j\'aime、que il → qu\'il）', () => {
    expect(fixes('Le ami arrive.')).toEqual(["elision:L'ami"]);
    expect(fixes('la école')).toEqual(["elision:l'école"]);
    expect(fixes('Je aime le café.')).toEqual(["elision:J'aime"]);
    expect(fixes('Il dit que il arrive.')).toEqual(["elision:qu'il"]);
    expect(fixes('un verre de eau')).toEqual(["elision:d'eau"]);
    expect(fixes('Je ne aime pas.')).toEqual(["elision:n'aime"]);
  });

  it("省略的字接子音或 h 嘘音一定錯（l'maison、l'héros）", () => {
    expect(fixes("l'maison")).toEqual(['elision:la maison']);
    expect(fixes("l'héros")).toEqual(['elision:le héros']);
    expect(fixes("d'café")).toEqual(['elision:de café']);
  });

  it('縮合：à le → au、de les → des；陰性名詞前是 à la、de la', () => {
    expect(fixes('Je vais à le café.')).toEqual(['contraction:au']);
    expect(fixes('le prix de les cafés')).toEqual(['contraction:des']);
    expect(fixes('À les amis !')).toEqual(['contraction:Aux']);
    expect(fixes('à le maison')).toEqual(['article:à la maison']);
    expect(fixes('de le école')).toEqual(["article:de l'école"]);
  });

  it('陰陽性、單複數要和名詞一致', () => {
    expect(fixes('le maison')).toEqual(['article:la maison']);
    expect(fixes('Un amie.')).toEqual(['article:Une amie']);
    expect(fixes('une café')).toEqual(['article:un café']);
    expect(fixes('les café')).toEqual(['article:le café']);
    expect(fixes('au maison')).toEqual(['article:à la maison']);
  });

  it('所有格：前面不加冠詞；ma、ta、sa 接母音改 mon、ton、son', () => {
    expect(fixes('La ma mère.')).toEqual(['possessive:Ma']);
    expect(fixes('ma amie')).toEqual(['possessive:mon amie']);
    expect(fixes('Sa école.')).toEqual(['possessive:Son école']);
  });

  it('代名詞、單複數同形、陰陽同形不誤報', () => {
    for (const s of [
      'Je le vois.', 'Je la connais.', 'Je les aime.', 'Je commence à le faire.', 'Il parle de les voir.', 'le prix', 'les prix', 'le touriste', 'la touriste',
      'le grand café', "l'étudiant", 'les étudiants', 'le héros', 'un héros', "aujourd'hui", "Qu'est-ce que c'est ?", 'mon amie', 'le onze', 'le yaourt',
    ])
      expect(fixes(s), s).toEqual([]);
  });
});
