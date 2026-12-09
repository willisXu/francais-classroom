// 冠詞練習（I-05）：每一題的答案都和冠詞推導一致、選項不重複；內建名詞表的資料正確
import { describe, expect, it } from 'vitest';
import nounData from '../src/data/article-nouns.json';
import { adjectiveForm, articulated, definiteArticle, indefiniteArticle, joinArticle, onset, PREPOSITIONS } from '../src/lib/french.mjs';
import { articleNouns, articleQuestion, articleRound, prepositionFits, ROUND_KINDS, type ArticleAdjective, type ArticleNoun } from '../src/lib/articleDrill';
import { MAINLAND_TERMS, SIMPLIFIED_ONLY, SPELLING_RULES } from '../tools/check-fr-rules.mjs';
import { dayActivity } from '../src/lib/stats';

const NOUNS = nounData.nouns as ArticleNoun[];
const ADJS = nounData.adjectives as ArticleAdjective[];
const seq = (...xs: number[]) => {
  let i = 0;
  return () => xs[i++ % xs.length];
};
const by = (w: string) => NOUNS.find((n) => n.fr === w)!;

describe('規則形容詞', () => {
  it('陰性加 e、複數加 s；字尾 -e 陰陽同形；-eux、-if、-er、-el、-al 照規則變；不規則的不出題', () => {
    const four = (w: string) => (['m', 'f'] as const).flatMap((g) => (['sg', 'pl'] as const).map((n) => adjectiveForm(w, g, n)));
    expect(four('noir')).toEqual(['noir', 'noirs', 'noire', 'noires']);
    expect(four('rouge')).toEqual(['rouge', 'rouges', 'rouge', 'rouges']);
    expect(four('heureux')).toEqual(['heureux', 'heureux', 'heureuse', 'heureuses']);
    expect(four('sportif')).toEqual(['sportif', 'sportifs', 'sportive', 'sportives']);
    expect(four('cher')).toEqual(['cher', 'chers', 'chère', 'chères']);
    expect(four('naturel')).toEqual(['naturel', 'naturels', 'naturelle', 'naturelles']);
    expect(four('national')).toEqual(['national', 'nationaux', 'nationale', 'nationales']);
    expect(four('français')).toEqual(['français', 'français', 'française', 'françaises']);
    expect([adjectiveForm('beau', 'f'), adjectiveForm('blanc', 'f'), adjectiveForm('long', 'm', 'pl')]).toEqual([null, null, null]);
  });
  it('內建的形容詞都是規則的，搭配的名詞都在名詞表裡', () => {
    const names = new Set(NOUNS.map((n) => n.fr));
    for (const a of ADJS) {
      expect(adjectiveForm(a.fr, 'f', 'pl'), a.fr).not.toBeNull();
      for (const w of a.with) expect(names.has(w), `${a.fr} 搭的 ${w} 不在名詞表`).toBe(true);
    }
  });
});

describe('內建名詞表', () => {
  it('每個名詞有陰陽性、複數、台灣繁體的中文，拼寫通過內容檢查，不重複', () => {
    expect(NOUNS.length).toBeGreaterThanOrEqual(40);
    expect(new Set(NOUNS.map((n) => n.fr)).size).toBe(NOUNS.length);
    const zh = JSON.stringify(nounData);
    expect([...zh].filter((c) => SIMPLIFIED_ONLY.includes(c))).toEqual([]);
    expect(Object.keys(MAINLAND_TERMS).filter((t) => zh.includes(t))).toEqual([]);
    for (const n of NOUNS) {
      expect(['m', 'f'], n.fr).toContain(n.gender);
      expect(n.plural, n.fr).toMatch(/^\p{L}+$/u);
      expect(n.zh, n.fr).toMatch(/\p{Script=Han}/u);
      for (const w of [n.fr, n.plural])
        for (const rule of SPELLING_RULES) {
          rule.pattern.lastIndex = 0;
          expect(rule.pattern.test(w), `${w} 被 ${rule.id} 抓到`).toBe(false);
        }
    }
  });
  it("每種開頭都有：子音、母音、不發音的 h、h 嘘音；le、la、l'、un、une 都用得到", () => {
    expect(new Set(NOUNS.map((n) => onset(n.fr)))).toEqual(new Set(['consonant', 'vowel', 'aspirate']));
    expect(NOUNS.some((n) => /^h/.test(n.fr) && onset(n.fr) === 'vowel')).toBe(true);
    expect(new Set(NOUNS.map((n) => definiteArticle(n.fr, n.gender)))).toEqual(new Set(['le', 'la', "l'"]));
    expect(new Set(NOUNS.map((n) => indefiniteArticle(n.fr, n.gender)))).toEqual(new Set(['un', 'une']));
  });
  it('複數不規則的幾種都有：-al → -aux、加 x、不變', () => {
    expect(by('journal').plural).toBe('journaux');
    expect(by('gâteau').plural).toBe('gâteaux');
    expect(by('prix').plural).toBe('prix');
  });
  it('單字卡的名詞也拿來出題；寫了例外冠詞、不是名詞的不出', () => {
    const vocab = [
      { id: 'x1', lemma: 'chat', pos: 'noun', gender: 'm', plural: 'chats', zh: '貓' },
      { id: 'x2', lemma: 'gens', pos: 'noun', gender: 'm', plural: 'gens', zh: '人們', article: 'les' },
      { id: 'x3', lemma: 'salut', pos: 'interjection', zh: '嗨' },
    ] as never[];
    const names = articleNouns(NOUNS, vocab).map((n) => n.fr);
    expect(names).toContain('chat');
    expect(names).not.toContain('gens');
    expect(names).not.toContain('salut');
  });
});

describe('每一題的答案都和推導一致', () => {
  for (const kind of ['definite', 'indefinite', 'preposition'] as const)
    it(`${kind}：每個名詞、單複數、介系詞`, () => {
      for (const n of NOUNS)
        for (const num of ['sg', 'pl'] as const)
          for (const prep of kind === 'preposition' ? PREPOSITIONS.filter((p) => prepositionFits(p, n)) : ['de']) {
            const q = articleQuestion(kind, n, { num, prep, rand: seq(0.3, 0.7, 0.1) })!;
            const word = num === 'pl' ? n.plural : n.fr;
            const want =
              kind === 'definite'
                ? definiteArticle(word, n.gender, num)
                : kind === 'indefinite'
                  ? indefiniteArticle(word, n.gender, num)
                  : articulated(prep, definiteArticle(word, n.gender, num));
            expect(q.answer, `${kind} ${word}`).toBe(want);
            expect(q.options).toContain(q.answer);
            expect(new Set(q.options).size, `${kind} ${word} 選項重複`).toBe(q.options.length);
            expect(q.full).toBe(joinArticle(q.answer, word));
          }
    });
  it('plural：答案是名詞表的複數，選項不重複、至少兩個', () => {
    for (const n of NOUNS) {
      const q = articleQuestion('plural', n, { rand: seq(0.4) })!;
      expect(q.answer).toBe(n.plural);
      expect(q.options).toContain(n.plural);
      expect(q.options.length, n.fr).toBeGreaterThanOrEqual(2);
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.full).toBe(`les ${n.plural}`);
    }
  });
  it('adjective：每個形容詞和它搭的名詞', () => {
    for (const a of ADJS)
      for (const w of a.with)
        for (const num of ['sg', 'pl'] as const) {
          const n = by(w);
          const q = articleQuestion('adjective', n, { num, adjective: a, rand: seq(0.5) })!;
          expect(q.answer).toBe(adjectiveForm(a.fr, n.gender, num));
          expect(new Set(q.options).size).toBe(q.options.length);
          expect(q.options).toContain(q.answer);
        }
  });
});

describe('答完的說明', () => {
  it("母音開頭不分陰陽性都是 l'；h 嘘音當子音；複數一律 les；看字尾猜錯陰陽性的另外說", () => {
    expect(articleQuestion('definite', by('école'))!.why).toBe("école 母音開頭 → l'（陰陽性都一樣）");
    expect(articleQuestion('definite', by('hôtel'))!.why).toContain("h 不發音，等於母音開頭 → l'");
    expect(articleQuestion('definite', by('héros'))!.why).toContain('h 是嘘音');
    expect(articleQuestion('definite', by('maison'), { num: 'pl' })!.why).toContain('一律用 les');
    expect(articleQuestion('indefinite', by('amie'))!.why).toContain('un、une 不省略');
    expect(articleQuestion('definite', by('musée'))!.why).toContain('musée 是陽性，雖然字尾是 -e');
    expect(articleQuestion('definite', by('nuit'))!.why).toContain('nuit 是陰性，雖然字尾不是 -e');
    expect(articleQuestion('plural', by('journal'))!.why).toContain('-al 的複數是 -aux');
    expect(articleQuestion('preposition', by('café'), { prep: 'à' })!.why).toContain('合寫成 au');
    expect(articleQuestion('preposition', by('maison'), { prep: 'de' })!.why).toContain('不合寫');
  });
  it('形容詞題的中文提示不夾法文（形容詞另外標 lang="fr"）', () => {
    const q = articleQuestion('adjective', by('café'), { adjective: ADJS.find((a) => a.fr === 'chaud')! })!;
    expect(q.zh).not.toMatch(/[a-z]/);
    expect(q.hint).toMatch(/^\p{Ll}+$/u);
  });
});

describe('介系詞題', () => {
  it('à、de 和四個定冠詞：au、à la、à l\'、aux；du、de la、de l\'、des', () => {
    expect(articleQuestion('preposition', by('café'), { prep: 'à' })!.answer).toBe('au');
    expect(articleQuestion('preposition', by('école'), { prep: 'à' })!.answer).toBe("à l'");
    expect(articleQuestion('preposition', by('gare'), { prep: 'à' })!.answer).toBe('à la');
    expect(articleQuestion('preposition', by('ami'), { prep: 'à', num: 'pl' })!.answer).toBe('aux');
    expect(articleQuestion('preposition', by('eau'), { prep: 'de' })!.full).toBe("de l'eau");
    for (let s = 0.01; s < 1; s += 0.07) {
      const r = articleRound(NOUNS, ADJS, seq(s, (s * 7) % 1, 0.33, (s * 3) % 1));
      for (const q of r.filter((x) => x.kind === 'preposition')) {
        const [, prep, noun] = q.id.split(':');
        expect(prepositionFits(prep, { fr: noun }), q.id).toBe(true);
      }
    }
  });
});

describe('一輪', () => {
  it('10 題、五種各兩題、題目不重複', () => {
    for (const s of [0.11, 0.37, 0.73]) {
      const r = articleRound(NOUNS, ADJS, seq(s, 0.5, 0.91, 0.2, 0.64));
      expect(r).toHaveLength(ROUND_KINDS.length);
      const count = (k: string) => r.filter((q) => q.kind === k).length;
      expect(['definite', 'indefinite', 'plural', 'adjective', 'preposition'].map(count)).toEqual([2, 2, 2, 2, 2]);
      expect(new Set(r.map((q) => q.id)).size).toBe(r.length);
    }
  });
});

describe('學習紀錄', () => {
  it('發音（sound）、冠詞（article）都算進「練習題」的合計', () => {
    expect(dayActivity({ '2026-12-07': { drill: 1, sound: 2, article: 3, review: 4 } }, '2026-12-07')).toMatchObject({ drill: 6, review: 4, total: 10 });
  });
});
