// 冠詞練習（F-05，#/articles）的答案：每一題都和 src/lib/french.mjs 的推導一致（定冠詞、不定冠詞、部分冠詞、否定後的 de、
// à／de 的縮合，加上看字尾猜陰陽性），選項只有一個對；完整的寫法也過內容檢查的法文規則（tools/check-fr-rules.mjs，另一套寫法的規則）；
// 容易錯的幾個字另外寫出正確的法文（l'eau、le héros、l'hôtel、le yaourt、les yeux、du homard、d'hôtel、aux toilettes、un été…），
// french.mjs 錯了也抓得到。
import { describe, expect, it } from 'vitest';
import {
  contract, definiteArticle, indefiniteArticle, joinArticle, negativeDe, partitiveArticle, pluralOf,
} from '../src/lib/french.mjs';
import {
  BUILTIN_NOUNS, ENDING_RULES, PREPS, ROUND_KINDS, allArticleNouns, articleQuestion, canAsk, endingRule, type ArticleKind, type ArticleNoun, type Num, type Prep,
} from '../src/lib/articleDrill';
import { frenchProblems, hAspireWords, lemmaContext } from '../tools/check-fr-rules.mjs';

const KINDS: ArticleKind[] = ['definite', 'indefinite', 'partitive', 'negation', 'contraction', 'gender'];
const NOUNS = allArticleNouns();
const by = (lemma: string) => BUILTIN_NOUNS.find((n) => n.lemma === lemma)!;
const seq = (...xs: number[]) => {
  let i = 0;
  return () => xs[i++ % xs.length];
};
/** 推導用的選項：單字卡的 h_aspire */
const o = (n: ArticleNoun, number: Num = 'sg') => ({ number, hAspire: n.h_aspire === true });
const wordOf = (n: ArticleNoun, num: Num) => (num === 'pl' ? pluralOf(n) : n.lemma);

/** 這一題直接用 french.mjs 推導的答案（不經過 articleDrill） */
function derive(kind: ArticleKind, n: ArticleNoun, num: Num, prep: Prep): string {
  const word = wordOf(n, num);
  if (kind === 'definite') return definiteArticle(n.gender, word, o(n, num));
  if (kind === 'indefinite') return indefiniteArticle(n.gender, o(n, num));
  if (kind === 'partitive') return partitiveArticle(n.gender, word, o(n, num));
  if (kind === 'negation') return negativeDe(word, o(n, num));
  if (kind === 'contraction') return contract(prep, definiteArticle(n.gender, word, o(n, num)))!;
  return indefiniteArticle(n.gender);
}

/** 每一題（每個名詞、每一種題型、單複數、介系詞）都出一次 */
function everyQuestion() {
  const out: { kind: ArticleKind; n: ArticleNoun; num: Num; prep: Prep; q: NonNullable<ReturnType<typeof articleQuestion>> }[] = [];
  for (const n of NOUNS)
    for (const kind of KINDS)
      for (const want of ['sg', 'pl'] as const)
        for (const prep of kind === 'contraction' ? PREPS : (['à'] as Prep[])) {
          const q = articleQuestion(kind, n, { num: want, prep, rand: seq(0.3, 0.7, 0.1) });
          if (!q) continue;
          const num = q.id.split(':')[1] as Num;
          out.push({ kind, n, num, prep, q });
        }
  return out;
}
const ALL = everyQuestion();

describe('五種題型＋看字尾猜陰陽性：答案都和 french.mjs 的推導一致', () => {
  it('每一種題型都出得了題（內建名詞夠用：每種至少 6 個名詞）', () => {
    for (const kind of KINDS) expect(BUILTIN_NOUNS.filter((n) => canAsk(kind, n)).length, kind).toBeGreaterThanOrEqual(6);
    expect(new Set(ROUND_KINDS)).toEqual(new Set(KINDS));
  });

  for (const kind of KINDS)
    it(`${kind}：每個名詞、單複數${kind === 'contraction' ? '、à 和 de' : ''}的答案都是推導出來的那一個`, () => {
      const qs = ALL.filter((x) => x.kind === kind);
      expect(qs.length).toBeGreaterThan(0);
      for (const { n, num, prep, q } of qs) {
        const word = wordOf(n, num);
        expect(q.answer, q.id).toBe(derive(kind, n, num, prep));
        expect(q.options, q.id).toContain(q.answer);
        expect(new Set(q.options).size, `${q.id} 選項重複`).toBe(q.options.length);
        expect(q.full, q.id).toContain(joinArticle(q.answer, word));
        expect(q.prompt, q.id).toContain(`___ ${word}`);
        expect(q.why, q.id).toContain(joinArticle(q.answer, word));
      }
    });

  it('答案以外的選項都和答案不一樣（選項只有一個對）；選項是同一組的冠詞', () => {
    const groups: Record<ArticleKind, string[]> = {
      definite: ['le', 'la', "l'", 'les'],
      indefinite: ['un', 'une', 'des'],
      partitive: ['du', 'de la', "de l'", 'des'],
      negation: ['de', "d'", 'du', 'de la', "de l'", 'un', 'une', 'des', 'les'],
      contraction: ['au', 'à la', "à l'", 'aux', 'du', 'de la', "de l'", 'des'],
      gender: ['un', 'une'],
    };
    for (const { kind, q } of ALL) {
      for (const opt of q.options) expect(groups[kind], `${q.id} 的選項 ${opt}`).toContain(opt);
      expect(q.options.filter((x) => x === q.answer), q.id).toHaveLength(1);
    }
  });

  it('完整的寫法過內容檢查的法文規則（省略、冠詞與陰陽性、否定後的 de、縮合：另一套寫法的規則，不能報）', () => {
    const cards = NOUNS.map((n, i) => ({ id: `sample-${String(i + 1).padStart(4, '0')}`, lemma: n.lemma, pos: 'noun', gender: n.gender, zh: n.zh, ...(n.plural ? { plural: n.plural } : {}), ...(n.number ? { number: n.number } : {}), ...(n.h_aspire ? { h_aspire: true } : {}) }));
    const hAspire = hAspireWords(cards);
    const check = (text: string, lemma: string) => frenchProblems(text, { ...lemmaContext([lemma], cards), hAspire }).map((f) => f.rule);
    const bad = ALL.flatMap(({ n, q }) => check(q.full, n.lemma).map((rule) => `${q.id}「${q.full}」：${rule}`));
    expect(bad).toEqual([]);
    // 這個檢查本身抓得到錯的選項（不是什麼都放過）
    const wrong: [string, string, string][] = [
      ['la pain', 'pain', 'article-gender'], ['le eau', 'eau', 'elision'], ["l'héros", 'héros', 'elision'], ['une été', 'été', 'article-gender'],
      ["Il n'y a pas du pain.", 'pain', 'negation-de'], ['à le cinéma', 'cinéma', 'contraction'], ['à les toilettes', 'toilettes', 'contraction'], ["de l'homard", 'homard', 'elision'],
    ];
    for (const [text, lemma, rule] of wrong) expect(check(text, lemma), text).toContain(rule);
  });
});

describe('容易錯的字：寫出正確的法文（french.mjs 錯了也抓得到）', () => {
  const full = (kind: ArticleKind, lemma: string, num: Num = 'sg', prep: Prep = 'à') => articleQuestion(kind, by(lemma), { num, prep })!.full;
  it('定冠詞：母音、h muet 省略成 l\'；h aspiré、yaourt 不省略；複數一律 les（les yeux）', () => {
    expect(['eau', 'hôtel', 'homme', 'hiver', 'été', 'école', 'heure', 'œil'].map((w) => full('definite', w))).toEqual(["l'eau", "l'hôtel", "l'homme", "l'hiver", "l'été", "l'école", "l'heure", "l'œil"]);
    expect(['héros', 'haricot', 'hamburger', 'homard', 'yaourt', 'pain', 'plage'].map((w) => full('definite', w))).toEqual(['le héros', 'le haricot', 'le hamburger', 'le homard', 'le yaourt', 'le pain', 'la plage']);
    expect([full('definite', 'œil', 'pl'), full('definite', 'haricot vert', 'pl'), full('definite', 'toilettes'), full('definite', 'grand-mère', 'pl')]).toEqual(['les yeux', 'les haricots verts', 'les toilettes', 'les grands-mères']);
    expect(full('definite', 'pomme de terre')).toBe('la pomme de terre');
  });
  it('不定冠詞：un、une 不省略（un ami、une école、un héros）；複數 des；不可數的（eau、argent）不出', () => {
    expect(['ami', 'école', 'héros', 'été', 'image'].map((w) => full('indefinite', w))).toEqual(['un ami', 'une école', 'un héros', 'un été', 'une image']);
    expect([full('indefinite', 'café', 'pl'), full('indefinite', 'lunettes')]).toEqual(['des cafés', 'des lunettes']);
    expect(articleQuestion('indefinite', by('eau'))).toBeNull();
    expect(articleQuestion('indefinite', by('argent'))).toBeNull();
  });
  it('部分冠詞：du pain、de la viande、de l\'eau、de l\'huile、du homard（h aspiré）、du yaourt；可數的東西（livre）不出', () => {
    expect(['pain', 'viande', 'eau', 'huile', 'homard', 'yaourt', 'argent'].map((w) => full('partitive', w))).toEqual([
      'Il y a du pain.', 'Il y a de la viande.', "Il y a de l'eau.", "Il y a de l'huile.", 'Il y a du homard.', 'Il y a du yaourt.', "Il y a de l'argent.",
    ]);
    expect(articleQuestion('partitive', by('livre'))).toBeNull();
  });
  it('否定後的 de：pas de pain、pas d\'eau、pas d\'hôtel、pas de homard（h aspiré）、pas de toilettes', () => {
    expect(['pain', 'eau', 'hôtel', 'homard', 'argent', 'stylo', 'toilettes', 'problème'].map((w) => full('negation', w))).toEqual([
      "Il n'y a pas de pain.", "Il n'y a pas d'eau.", "Il n'y a pas d'hôtel ici.", "Il n'y a pas de homard.", "Je n'ai pas d'argent.", "Je n'ai pas de stylo.",
      "Il n'y a pas de toilettes ici.", "Il n'y a pas de problème.",
    ]);
  });
  it('縮合：au、aux、du、des；à la、à l\'、de la、de l\' 不縮合；h aspiré 照樣縮合（du héros、au hamburger）', () => {
    expect([full('contraction', 'cinéma'), full('contraction', 'plage'), full('contraction', 'hôtel'), full('contraction', 'toilettes', 'pl', 'à')]).toEqual(['au cinéma', 'à la plage', "à l'hôtel", 'aux toilettes']);
    expect([full('contraction', 'marché', 'sg', 'de'), full('contraction', 'gare', 'sg', 'de'), full('contraction', 'eau', 'sg', 'de'), full('contraction', 'gâteau', 'pl', 'de')]).toEqual(['du marché', 'de la gare', "de l'eau", 'des gâteaux']);
    expect([full('contraction', 'héros', 'sg', 'de'), full('contraction', 'hamburger', 'sg', 'à')]).toEqual(['du héros', 'au hamburger']);
  });
  it('看字尾猜陰陽性：-tion、-té 多半陰性（例外 l\'été、le côté），-ment、-age 多半陽性（例外 la plage、la page、l\'image）', () => {
    expect(['station', 'réservation', 'université', 'spécialité', 'été', 'côté'].map((w) => full('gender', w))).toEqual(['une station', 'une réservation', 'une université', 'une spécialité', 'un été', 'un côté']);
    expect(['moment', 'appartement', 'fromage', 'voyage', 'plage', 'page', 'image'].map((w) => full('gender', w))).toEqual(['un moment', 'un appartement', 'un fromage', 'un voyage', 'une plage', 'une page', 'une image']);
    expect(Object.fromEntries(ENDING_RULES.map((r) => [r.ending, [r.gender, r.exceptions.map((e) => e.lemma)]]))).toEqual({
      tion: ['f', []],
      té: ['f', ['été', 'côté']],
      ment: ['m', []],
      age: ['m', ['plage', 'page', 'image']],
    });
    // 字尾的規則只看一個字的名詞；thé、café 不是 -té
    expect([endingRule('thé'), endingRule('café'), endingRule('pomme de terre')]).toEqual([null, null, null]);
  });
});
