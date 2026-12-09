// 冠詞練習（F-05，#/articles）：內建名詞表的資料（照單字卡的格式、台灣繁體）、課程單字卡的名詞也出題、一輪 12 題（六種各兩題）、
// 答完的說明、學習紀錄每一題只記一次（onceEach）、答錯進錯題本（fra.misses 的 article:題目的 id，和單字、聽錯的音同一個格式，
// 備份格式版本不變）、錯題本畫得出這類錯題。答案和 french.mjs 的推導一致在 tests/articles.test.ts。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { prerender } from 'react-dom/static';
import { MemoryRouter } from 'react-router-dom';
import nounData from '../src/data/article-nouns.json';
import {
  BUILTIN_NOUNS, ENDING_RULES, KIND_LABEL, PREPS, ROUND_KINDS, articleNouns, articleQuestion, articleRound, canAsk, endingRule, nounKey, parseQuestionId, questionFromId,
  questionId, type ArticleKind, type ArticleNoun, type ArticleQuestion,
} from '../src/lib/articleDrill';
import { cardWithArticle, isHAspire, pluralOf, wordKey } from '../src/lib/french.mjs';
import { articleFacts } from '../src/components/CardBack';
import { articleMistakes, mistakeCount, soundMistakes, vocabMistakes } from '../src/lib/mistakes';
import { dayActivity } from '../src/lib/stats';
import {
  clearArticleMiss, exportBackup, importBackup, missStore, recordArticleMiss, resetAllProgress, settingsStore, lastExportStore,
} from '../src/state';
import { validateVocab } from '../tools/content-schema.mjs';
import { MAINLAND_TERMS, SIMPLIFIED_ONLY, SPELLING_RULES } from '../tools/check-fr-rules.mjs';
import { lintSource } from '../tools/lint-rules.mjs';
import { SEEDS } from '../tools/fra-seeds.mjs';
import routes from '../docs/features/routes.json';
import { AppRoutes } from '../src/App';
import { fakeStorage } from './fakeStorage';
import type { VocabItem } from '../src/data/types';

const NOUNS = BUILTIN_NOUNS;
const by = (lemma: string) => NOUNS.find((n) => n.lemma === lemma)!;
const seq = (...xs: number[]) => {
  let i = 0;
  return () => xs[i++ % xs.length];
};
const KINDS: ArticleKind[] = ['definite', 'indefinite', 'partitive', 'negation', 'contraction', 'gender'];

describe('內建名詞表（src/data/article-nouns.json）', () => {
  it('照單字卡的格式：陰陽性、推導不了的複數（œil → yeux、名詞片語）、只有複數的 number、h aspiré 的 h_aspire、不可數的 count: "mass"（tools/content-schema.mjs 一樣的檢查）', () => {
    // count 和單字卡是同一個欄位（F-05 第一輪審查）：照單字卡的格式一起檢查；partitive、neg、unit 是練習用的欄位
    const items = NOUNS.map(({ partitive: _p, neg: _n, unit: _u, ...n }, i) => ({ id: `sample-${String(i + 1).padStart(4, '0')}`, pos: 'noun', ...n }));
    expect(validateVocab({ items })).toEqual([]);
    for (const n of NOUNS) expect(Object.keys(n).every((k) => ['lemma', 'gender', 'zh', 'plural', 'number', 'fem', 'h_aspire', 'count', 'partitive', 'neg', 'unit'].includes(k)), n.lemma).toBe(true);
    // h aspiré 和資料檔（src/data/french-elision.json）一致：清單裡的字要標，標了的要在清單裡
    for (const n of NOUNS.filter((x) => /^h/.test(x.lemma))) expect(n.h_aspire === true, n.lemma).toBe(isHAspire(n.lemma));
  });

  it('不重複；每個名詞有台灣繁體的中文；拼寫通過內容檢查的規則；練習用的欄位只寫認得的值', () => {
    expect(NOUNS.length).toBeGreaterThanOrEqual(80);
    expect(new Set(NOUNS.map(nounKey)).size).toBe(NOUNS.length);
    const zh = JSON.stringify(nounData);
    expect([...zh].filter((c) => SIMPLIFIED_ONLY.includes(c))).toEqual([]);
    expect(Object.keys(MAINLAND_TERMS).filter((t) => zh.includes(t))).toEqual([]);
    for (const n of NOUNS) {
      expect(n.zh, n.lemma).toMatch(/\p{Script=Han}/u);
      expect(n.zh, n.lemma).not.toMatch(/[A-Za-z]/);
      for (const w of [n.lemma, n.plural ?? ''].filter(Boolean))
        for (const rule of SPELLING_RULES) {
          rule.pattern.lastIndex = 0;
          expect(rule.pattern.test(w), `${w} 被 ${rule.id} 抓到`).toBe(false);
        }
      if (n.count !== undefined) expect(n.count, n.lemma).toBe('mass');
      if (n.partitive !== undefined) expect(n.partitive, n.lemma).toBe(true);
      if (n.neg !== undefined) expect(['il-y-a', 'ici', 'avoir'], n.lemma).toContain(n.neg);
      if (n.unit !== undefined) expect(n.unit, n.lemma).toMatch(/^\p{Script=Han}$/u);
      // 只有複數的字不出部分冠詞（des pâtes 那種另外教）
      if (n.number === 'pl') expect(n.partitive, n.lemma).toBeUndefined();
    }
  });

  it('每一種開頭都有：子音、母音、h muet、h aspiré、不省略的例外（yaourt）；也有只有複數的、複數不規則的、名詞片語、有連字號的', () => {
    const has = (f: (n: (typeof NOUNS)[number]) => boolean) => NOUNS.some(f);
    expect(has((n) => /^[bcdfgjklmnpqrstvwxz]/.test(n.lemma))).toBe(true);
    expect(has((n) => /^[aeiouéœ]/.test(n.lemma))).toBe(true);
    expect(has((n) => /^h/.test(n.lemma) && !n.h_aspire)).toBe(true);
    expect(has((n) => n.h_aspire === true)).toBe(true);
    expect(has((n) => n.lemma === 'yaourt')).toBe(true);
    expect(has((n) => n.number === 'pl')).toBe(true);
    expect(by('œil').plural).toBe('yeux');
    expect(has((n) => n.lemma.includes(' '))).toBe(true);
    expect(has((n) => n.lemma.includes('-'))).toBe(true);
  });

  it('看字尾猜陰陽性的例外都在名詞表裡、陰陽性對得上；名詞表裡和字尾規則不合的字都列在例外裡（畫面上的例外清單沒漏）', () => {
    for (const r of ENDING_RULES) for (const e of r.exceptions) expect(by(e.lemma)?.gender, e.lemma).toBe(e.gender);
    for (const n of NOUNS) {
      const r = endingRule(n.lemma);
      if (r && n.gender !== r.gender) expect(r.exceptions.map((e) => e.lemma), n.lemma).toContain(n.lemma);
    }
    // 每條規則都有合規則的字可以出題
    for (const r of ENDING_RULES) expect(NOUNS.filter((n) => endingRule(n.lemma) === r && n.gender === r.gender && canAsk('gender', n)).length, r.ending).toBeGreaterThanOrEqual(2);
  });
});

describe('課程單字卡的名詞也拿來出題', () => {
  const card = (patch: Partial<VocabItem>): VocabItem => ({ id: 'a1-0999', lemma: 'x', pos: 'noun', zh: '測試', ...patch }) as VocabItem;
  it('有陰陽性的名詞才出；稱呼（madame、monsieur）不出（la madame 不自然）；和內建同一個字同一個陰陽性時用內建的（不可數、部分冠詞的欄位）', () => {
    const vocab = [
      card({ lemma: 'billetterie', gender: 'f', zh: '售票處' }),
      card({ lemma: 'madame', gender: 'f', plural: 'mesdames', zh: '女士' }),
      card({ lemma: 'monsieur', gender: 'm', plural: 'messieurs', zh: '先生' }),
      card({ lemma: 'bonjour', pos: 'interjection', zh: '你好' }),
      card({ lemma: 'eau', gender: 'f', zh: '水（單字卡）' }),
      card({ lemma: 'livre', gender: 'f', zh: '磅（重量單位）' }),
    ];
    const all = articleNouns(NOUNS, vocab);
    const lemmas = all.map((n) => n.lemma);
    expect(lemmas).toContain('billetterie');
    expect(lemmas).not.toContain('madame');
    expect(lemmas).not.toContain('monsieur');
    expect(lemmas).not.toContain('bonjour');
    expect(all.filter((n) => n.lemma === 'eau')).toEqual([by('eau')]);
    // 同形不同性（le livre 書、la livre 磅）兩個都留著，各自用自己的陰陽性
    expect(all.filter((n) => n.lemma === 'livre').map((n) => n.gender).sort()).toEqual(['f', 'm']);
    const q = articleQuestion('definite', all.find((n) => n.lemma === 'livre' && n.gender === 'f')!)!;
    expect([q.full, q.id]).toEqual(['la livre', 'definite:sg:f:livre']);
  });
  it('單字卡的名詞預設可數、不出部分冠詞與否定題（不知道是不是吃的、能不能說「一些」）', () => {
    const n = articleNouns([], [card({ lemma: 'billetterie', gender: 'f', zh: '售票處' })])[0];
    expect(KINDS.filter((k) => canAsk(k, n))).toEqual(['definite', 'indefinite', 'contraction']);
  });
});

describe('一輪', () => {
  it(`${ROUND_KINDS.length} 題、六種題型各兩題、題目不重複、名詞不重複`, () => {
    expect(ROUND_KINDS).toHaveLength(12);
    for (const s of [0.11, 0.37, 0.73, 0.05, 0.99]) {
      const r = articleRound(NOUNS, seq(s, 0.5, 0.91, 0.2, 0.64, (s * 7) % 1));
      expect(r).toHaveLength(ROUND_KINDS.length);
      expect(KINDS.map((k) => r.filter((q) => q.kind === k).length)).toEqual([2, 2, 2, 2, 2, 2]);
      expect(new Set(r.map((q) => q.id)).size).toBe(r.length);
      const nouns = r.map((q) => q.id.split(':').slice(2).join(':'));
      expect(new Set(nouns).size, nouns.join('、')).toBe(r.length);
    }
  });
  it('名詞不夠時也不出重複的題目（只有幾個名詞的清單）', () => {
    const few = ['pain', 'eau', 'station', 'été', 'hôtel'].map(by);
    const r = articleRound(few, seq(0.3, 0.6, 0.9));
    expect(new Set(r.map((q) => q.id)).size).toBe(r.length);
    expect(r.length).toBeGreaterThan(6);
  });
});

describe('答完的說明', () => {
  const why = (kind: ArticleKind, lemma: string, num: 'sg' | 'pl' = 'sg', prep: 'à' | 'de' = 'à') => articleQuestion(kind, by(lemma), { num, prep })!.why;
  it('看陰陽性和開頭：「eau 是陰性、母音開頭 → l\'eau」；h muet、h aspiré、yaourt 的例外分開講', () => {
    expect(why('definite', 'eau')).toMatch(/^eau 是陰性、母音開頭 → l'eau/);
    expect(why('definite', 'hôtel')).toContain('h 不發音（h muet），當母音開頭 → l\'hôtel');
    expect(why('definite', 'héros')).toContain('h aspiré（h 不發音，但當子音開頭：不省略、不連音） → le héros');
    expect(why('definite', 'yaourt')).toContain('y＋母音開頭，y 念 [j]，當子音開頭（不省略、不連音） → le yaourt');
    expect(why('definite', 'pain')).toBe('pain 是陽性、子音開頭 → le pain');
    expect(why('definite', 'œil', 'pl')).toBe('yeux 是複數 → les yeux（複數不分陰陽性；les 和 yeux 要連音，s 念 z）');
    expect(why('definite', 'héros', 'pl')).toContain('les 和 héros 不連音');
  });
  it('部分冠詞說「一些」；否定題寫出肯定句；縮合題說縮不縮合；猜陰陽性說規則和例外', () => {
    expect(why('partitive', 'pain')).toContain('du pain（du 是 de＋le）');
    expect(why('partitive', 'eau')).toContain("de l'eau（母音前的 du、de la 都寫成 de l'）");
    expect(why('negation', 'eau')).toBe("否定句（ne…pas）裡，un、une、des、du、de la、de l' 都換成 de（être 後面不換：Ce n'est pas un problème.）；eau 是母音開頭 → d'eau（肯定句：Il y a de l'eau.）");
    expect(why('negation', 'stylo')).toContain('（肯定句：J\'ai un stylo.）');
    expect(why('contraction', 'cinéma')).toBe('cinéma 是陽性、子音開頭 → le cinéma；à＋le 縮合成 au → au cinéma');
    expect(why('contraction', 'plage')).toContain('à＋la 不縮合 → à la plage');
    expect(why('gender', 'station')).toBe('-tion 結尾的名詞多半是陰性 → une station');
    expect(why('gender', 'été')).toBe("-té 結尾的名詞多半是陰性，但 été 是例外，是陽性 → un été（定冠詞寫成 l'été，看不出陰陽性；其他常見的例外：le côté）");
    expect(why('gender', 'fromage')).toBe("-age 結尾的名詞多半是陽性（常見的例外：la plage、la page、l'image） → un fromage");
  });
  it('題目的中文提示不夾法文；題型名稱照規劃', () => {
    for (const n of NOUNS)
      for (const k of KINDS) {
        const q = articleQuestion(k, n);
        if (q) expect(q.zh, q.id).not.toMatch(/[A-Za-z]/);
      }
    expect(Object.values(KIND_LABEL)).toEqual(['定冠詞', '不定冠詞', '部分冠詞', '否定後的 de', 'à、de 的縮合', '看字尾猜陰陽性']);
  });
});

describe('學習紀錄每一題只記一次', () => {
  it('冠詞練習頁：每一題第一次作答記一次 article（onceEach：再來一輪、同一題又出現都不再記）', () => {
    const src = readFileSync('src/pages/Articles.tsx', 'utf8');
    expect(src).toContain('const [shouldLog] = useState(() => onceEach());');
    expect(src).toContain("if (shouldLog(q.id)) logActivity('article');");
    expect(lintSource(src, 'src/pages/Articles.tsx')).toEqual([]);
    // 拿掉 shouldLog 的寫法會被 tools/lint-rules.mjs 的 log-once 擋
    const bad = src.replace("if (shouldLog(q.id)) logActivity('article');", "logActivity('article');");
    expect(lintSource(bad, 'src/pages/Articles.tsx').map((p) => p.rule)).toContain('log-once');
  });
  it('同一題在不同輪的 id 一樣（再來一輪出到同一題，shouldLog 認得出來）；id 拆得回來', () => {
    const a = articleQuestion('contraction', by('hôtel'), { prep: 'de', rand: seq(0.1) })!;
    const b = articleQuestion('contraction', by('hôtel'), { prep: 'de', rand: seq(0.9) })!;
    expect(a.id).toBe(b.id);
    expect(a.id).toBe('contraction-de:sg:m:hôtel');
    expect(parseQuestionId(a.id)).toEqual({ kind: 'contraction', prep: 'de', num: 'sg', gender: 'm', lemma: 'hôtel' });
    expect(parseQuestionId('definite:pl:f:pommes de terre')).toEqual({ kind: 'definite', num: 'pl', gender: 'f', lemma: 'pommes de terre' });
    expect(parseQuestionId('nope')).toBeNull();
    expect(questionId('gender', by('été'), 'sg')).toBe('gender:sg:m:été');
  });
  it('冠詞練習（article）、聽寫（dictation）算進學習紀錄頁「練習題」的合計', () => {
    expect(dayActivity({ '2026-12-09': { drill: 1, sound: 2, dictation: 3, article: 4, review: 5 } }, '2026-12-09')).toMatchObject({ drill: 10, review: 5, total: 15 });
  });
});

describe('答錯進錯題本', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', fakeStorage());
    resetAllProgress();
    settingsStore.reset();
  });
  afterEach(() => {
    resetAllProgress();
    settingsStore.reset();
    lastExportStore.reset();
  });

  it('紀錄存在 fra.misses，鍵是 article:題目的 id，格式和單字、聽錯的音一樣；按「記住了」拿掉，再錯才回來；首頁的題數算進去', () => {
    const q = articleQuestion('negation', by('eau'))!;
    recordArticleMiss(q.id);
    recordArticleMiss(q.id);
    expect(missStore.get()[`article:${q.id}`]).toEqual({ n: 2, t: expect.any(Number), ok: 0 });
    const list = articleMistakes(missStore.get());
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: q.id, n: 2, q: { full: "Il n'y a pas d'eau.", why: q.why, answer: "d'" } });
    // 單字、聽錯的音不會把它當成自己的
    expect(vocabMistakes(missStore.get(), {})).toEqual([]);
    expect(soundMistakes(missStore.get())).toEqual([]);
    expect(mistakeCount(missStore.get(), {})).toBe(1);
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 1000);
    clearArticleMiss(q.id);
    expect(articleMistakes(missStore.get())).toEqual([]);
    vi.setSystemTime(Date.now() + 1000);
    recordArticleMiss(q.id);
    expect(articleMistakes(missStore.get())).toHaveLength(1);
    vi.useRealTimers();
  });

  it('名詞表已經沒有的字、格式不對的鍵不顯示（紀錄照樣留著）', () => {
    missStore.load({ 'article:definite:sg:f:zzz': { n: 1, t: 1, ok: 0 }, 'article:bogus': { n: 1, t: 1, ok: 0 }, 'article:indefinite:sg:f:eau': { n: 1, t: 1, ok: 0 } });
    expect(articleMistakes(missStore.get())).toEqual([]);
    expect(Object.keys(missStore.get())).toHaveLength(3);
    expect(questionFromId('definite:sg:m:pain')?.full).toBe('le pain');
  });

  it('備份格式版本不變（version 1）；冠詞的錯題跟著備份匯出再匯入', () => {
    recordArticleMiss('gender:sg:m:été');
    const text = exportBackup();
    expect(JSON.parse(text).version).toBe(1);
    resetAllProgress();
    importBackup(text);
    expect(articleMistakes(missStore.get()).map((m) => m.q.full)).toEqual(['un été']);
  });

  it('種子 article-misses：六種題型各一題，每一個都做得回題目；錯題本用它稽核', () => {
    const misses = (SEEDS['article-misses'](Date.now()) as { 'fra.misses': Record<string, { n: number; t: number; ok: number }> })['fra.misses'];
    missStore.load(misses);
    const list = articleMistakes(missStore.get());
    expect(list).toHaveLength(Object.keys(misses).length);
    expect(new Set(list.map((m) => m.q.kind))).toEqual(new Set(KINDS));
    expect(routes.routes.find((r) => r.id === 'mistakes')?.seeds).toContain('article-misses');
  });

  it('錯題本頁列出答錯的冠詞題：完整的寫法、題型、為什麼、答錯幾次、「記住了」', async () => {
    recordArticleMiss('negation:sg:m:hôtel');
    const errors: string[] = [];
    const { prelude } = await prerender(createElement(MemoryRouter, { initialEntries: ['/mistakes'] }, createElement(AppRoutes)), {
      progressiveChunkSize: Infinity,
      onError: (e: unknown) => void errors.push(String(e)),
    });
    const html = (await new Response(prelude).text()).replace(/<!--[\s\S]*?-->/g, '');
    expect(errors).toEqual([]);
    expect(html).toContain('答錯的冠詞題');
    expect(html).toContain("Il n&#x27;y a pas d&#x27;hôtel ici.");
    expect(html).toContain('否定後的 de｜這裡沒有旅館');
    expect(html).toContain('答錯 1 次');
    expect(html).toContain('記住了');
  });
});

describe('名詞的 key', () => {
  it('同一個字同一個陰陽性只算一次；wordKey 比對大小寫與撇號', () => {
    expect(nounKey(by('eau'))).toBe('f:eau');
    expect(wordKey('L’Eau')).toBe("l'eau");
  });
});

/* ---------------- F-05 獨立法文審稿（第一輪）：先寫會失敗的重現，修正在下一個 commit ---------------- */

describe('F-05 法文審稿：答案只能有一個對、說明不能教錯', () => {
  const card = (patch: Partial<VocabItem>): VocabItem => ({ id: 'a1-0998', lemma: 'x', pos: 'noun', zh: '測試', ...patch }) as VocabItem;
  it('陰陽同形的人（enfant、touriste：un／une 都對）不出看陰陽性的單數題：不定冠詞、子音開頭的定冠詞與縮合改出複數，猜陰陽性不出', () => {
    expect((by('enfant') as { fem?: string }).fem).toBe('enfant');
    const touriste = articleNouns([], [card({ lemma: 'touriste', gender: 'm', fem: 'touriste', zh: '觀光客' })])[0];
    expect((touriste as { fem?: string }).fem).toBe('touriste');
    for (const n of [by('enfant'), touriste]) {
      expect(articleQuestion('indefinite', n, { num: 'sg' })!.id, n.lemma).toMatch(/^indefinite:pl:/);
      expect(articleQuestion('gender', n), n.lemma).toBeNull();
    }
    expect(articleQuestion('definite', touriste, { num: 'sg' })!.full).toBe('les touristes');
    expect(articleQuestion('contraction', touriste, { num: 'sg', prep: 'à' })!.full).toBe('aux touristes');
    // 陰性形不一樣的人（étudiant → étudiante）：un étudiant 只有一個對，照樣出單數
    const etudiant = articleNouns([], [card({ lemma: 'étudiant', gender: 'm', fem: 'étudiante', zh: '大學生' })])[0];
    expect(articleQuestion('indefinite', etudiant, { num: 'sg' })!.full).toBe('un étudiant');
  });

  it('否定後的 de 的說明寫出 être 的例外（Ce n\'est pas un problème.）', () => {
    const why = articleQuestion('negation', by('eau'))!.why;
    expect(why).toContain('être 後面不換');
    expect(why).toContain("Ce n'est pas un problème.");
  });

  it('只有複數的字（toilettes、vacances、lunettes）的不定冠詞提示不寫「好幾個」（des lunettes 是一副眼鏡）', () => {
    for (const w of ['toilettes', 'vacances', 'lunettes']) {
      const zh = articleQuestion('indefinite', by(w))!.zh;
      expect(zh, w).not.toContain('好幾個');
      expect(zh, w).toContain('只有複數');
    }
  });

  it('à 加上去通常不用冠詞或換介系詞的字（à côté de、à vélo、en été、en train、en vacances）不出 à 的縮合題；de 照樣出（du côté）', () => {
    for (const w of ['côté', 'vélo', 'été', 'hiver', 'train', 'bus', 'avion', 'métro', 'voiture', 'vacances'])
      expect(articleQuestion('contraction', by(w), { prep: 'à' }), w).toBeNull();
    expect(articleQuestion('contraction', by('côté'), { prep: 'de' })!.full).toBe('du côté');
    expect(by('côté').zh).not.toContain('旁邊');
  });
});

describe('F-05 法文審稿：注意到的事', () => {
  it('yaourt 的說明：y 接母音念 [j]，當子音開頭（不是另外的例外）', () => {
    const why = articleQuestion('definite', by('yaourt'))!.why;
    expect(why).toContain('[j]');
    expect(why).toContain('當子音');
    expect(why).not.toContain('（例外）');
  });
  it('字尾規則的例外寫「常見的例外」（le pâté、la cage 也是例外，清單不是全部）', () => {
    expect(articleQuestion('gender', by('fromage'))!.why).toContain('常見的例外：la plage、la page、l\'image');
    expect(articleQuestion('gender', by('été'))!.why).toContain('其他常見的例外：le côté');
  });
  it('中文提示：vêtement 不寫「（一件）」；吃的、喝的不定冠詞提示寫「一份、一杯」', () => {
    expect(by('vêtement').zh).not.toContain('（');
    expect(articleQuestion('indefinite', by('café'), { num: 'sg' })!.zh).toContain('一杯');
    expect(articleQuestion('indefinite', by('livre'), { num: 'sg' })!.zh).toContain('一本');
  });
  it('否定題、肯定句不出不自然的（Il y a un train ici、Il y a un village ici、Je n\'ai pas d\'ami、Il n\'y a pas de station ici）', () => {
    for (const w of ['train', 'village', 'ami', 'médicament', 'station']) expect(canAsk('negation', by(w)), w).toBe(false);
  });
  it('陰性的 h aspiré 也練得到（la harpe）', () => {
    const fem = NOUNS.filter((n) => n.h_aspire && n.gender === 'f');
    expect(fem.length).toBeGreaterThan(0);
    expect(articleQuestion('definite', fem[0], { num: 'sg' })!.full).toMatch(/^la h/);
  });
});

/* ---------------- F-05 第一輪審查（獨立驗收、正確性審查、法文審稿）：先寫會失敗的重現，修正在下一個 commit ---------------- */

/** 這個名詞出得了的每一題（每一種題型、單數與複數、à 和 de）的完整寫法 */
const fullsOf = (n: ArticleNoun) =>
  KINDS.flatMap((kind) => (['sg', 'pl'] as const).flatMap((num) => PREPS.map((prep) => articleQuestion(kind, n, { num, prep, rand: () => 0 }))))
    .filter((q): q is ArticleQuestion => !!q)
    .map((q) => q.full);
const vocabCard = (patch: Record<string, unknown>): VocabItem => ({ id: 'a1-0997', lemma: 'x', pos: 'noun', zh: '測試', ...patch }) as VocabItem;

describe('F-05 第一輪審查：專有名詞、語言名不出冠詞題', () => {
  // 單字卡寫了 proper: true 的專有名詞（國名、城市）與當成名字用的語言名：國名的冠詞與 en、au、aux 之後的課另外教，冠詞練習不出
  const PROPER = [
    vocabCard({ lemma: 'États-Unis', gender: 'm', number: 'pl', proper: true, zh: '美國' }),
    vocabCard({ lemma: 'France', gender: 'f', proper: true, zh: '法國' }),
    vocabCard({ lemma: 'Italie', gender: 'f', proper: true, zh: '國名' }),
    vocabCard({ lemma: 'Taïwan', gender: 'm', proper: true, zh: '台灣' }),
    vocabCard({ lemma: 'français', gender: 'm', proper: true, zh: '法文（語言）' }),
  ];

  it('審查的例子一個都不出：des États-Unis、à la France、à l\'Italie、le Taïwan、un français', () => {
    expect(articleNouns([], PROPER)).toEqual([]);
    const all = articleNouns(NOUNS, PROPER);
    for (const c of PROPER) expect(all.some((n) => n.lemma === c.lemma), c.lemma).toBe(false);
    const fulls = all.flatMap(fullsOf);
    for (const bad of ['des États-Unis', 'à la France', "à l'Italie", 'le Taïwan', 'un français']) expect(fulls, bad).not.toContain(bad);
  });

  it('漏寫 proper 時，大寫開頭的名詞（國名、城市）與語言名照樣不出（內容檢查另外要求寫 proper）', () => {
    const noFlag = [
      vocabCard({ lemma: 'Japon', gender: 'm', zh: '日本' }),
      vocabCard({ lemma: 'Paris', gender: 'm', zh: '巴黎' }),
      vocabCard({ lemma: 'anglais', gender: 'm', zh: '英文（語言）' }),
    ];
    expect(articleNouns([], noFlag)).toEqual([]);
  });

  it('單字卡背面、單字牌組也不加推導的冠詞（不會顯示 le Taïwan）', () => {
    const taiwan = vocabCard({ id: 'a1-0996', lemma: 'Taïwan', gender: 'm', proper: true, zh: '台灣' });
    expect(cardWithArticle(taiwan)).toBeNull();
    expect(articleFacts(taiwan).join('、')).not.toContain('le Taïwan');
    expect(cardWithArticle(vocabCard({ lemma: 'États-Unis', gender: 'm', number: 'pl', proper: true, zh: '美國' }))).toBeNull();
  });
});

describe('F-05 第一輪審查：不可數名詞（count: "mass"）只出定冠詞與部分冠詞', () => {
  const MASS = [
    vocabCard({ lemma: 'farine', gender: 'f', count: 'mass', zh: '麵粉' }),
    vocabCard({ lemma: 'musique', gender: 'f', count: 'mass', zh: '音樂' }),
    vocabCard({ lemma: 'santé', gender: 'f', count: 'mass', zh: '健康' }),
  ];

  it('不出 un、une、des 與複數，也不進看字尾猜陰陽性：沒有 une farine、les farines、une musique、une santé', () => {
    const nouns = articleNouns([], MASS);
    expect(nouns.map((n) => n.lemma)).toEqual(['farine', 'musique', 'santé']);
    for (const n of nouns) {
      expect(n.count, n.lemma).toBe('mass');
      expect(articleQuestion('indefinite', n, { num: 'sg' }), n.lemma).toBeNull();
      expect(articleQuestion('indefinite', n, { num: 'pl' }), n.lemma).toBeNull();
      expect(articleQuestion('gender', n), n.lemma).toBeNull();
      const pl = pluralOf(n);
      const bad = [`un ${n.lemma}`, `une ${n.lemma}`, `des ${pl}`, `les ${pl}`, `aux ${pl}`];
      expect(fullsOf(n).filter((f) => bad.includes(f)), n.lemma).toEqual([]);
      for (const kind of KINDS) {
        const q = articleQuestion(kind, n, { num: 'pl' });
        if (q) expect(q.id, q.id).toMatch(/^[a-zà-]+:sg:/);
      }
    }
    // 定冠詞照樣出（一律單數）
    expect(nouns.map((n) => articleQuestion('definite', n, { num: 'pl' })!.full)).toEqual(['la farine', 'la musique', 'la santé']);
    // 一輪 12 題裡也不會出現
    const round = articleRound([...NOUNS, ...nouns], () => 0.42).map((q) => q.full);
    for (const bad of ['une farine', 'les farines', 'une musique', 'une santé']) expect(round, bad).not.toContain(bad);
  });

  it('la farine、de la farine、pas de farine：名詞表有這個字（能說「一些」）時出部分冠詞與否定題', () => {
    const farine = articleNouns(NOUNS, [MASS[0]]).find((n) => n.lemma === 'farine')!;
    expect(farine.count).toBe('mass');
    expect(articleQuestion('definite', farine, { num: 'pl' })!.full).toBe('la farine');
    expect(articleQuestion('partitive', farine)!.full).toBe('Il y a de la farine.');
    expect(articleQuestion('negation', farine)!.full).toBe("Il n'y a pas de farine.");
    expect(articleQuestion('indefinite', farine)).toBeNull();
  });

  it('名詞表沒有的不可數名詞（單字卡）只出定冠詞與 à／de 的縮合（不知道能不能說「一些」：不出 Il y a de la santé.）', () => {
    const sante = articleNouns(NOUNS, [MASS[2]]).find((n) => n.lemma === 'santé')!;
    expect(KINDS.filter((k) => canAsk(k, sante))).toEqual(['definite', 'contraction']);
    expect(articleQuestion('contraction', sante, { num: 'pl', prep: 'à' })!.full).toBe('à la santé');
  });
});

describe('F-05 第一輪審查：單字卡的 proper、count 欄位（tools/content-schema.mjs）', () => {
  const v = (it: Record<string, unknown>) => validateVocab({ items: [{ id: 'a1-0995', pos: 'noun', zh: '測試', ...it }] });
  const paths = (it: Record<string, unknown>) => v(it).map((p) => p.path);

  it('寫對的不報（國名、城市、語言名 proper: true；不可數 count: "mass"）；寫錯的要報：count 只能寫 "mass"、只有名詞有 proper 與 count、proper 只寫 true 且不和 count 一起寫、只有複數的字與人（fem）不寫 count', () => {
    expect(v({ lemma: 'France', gender: 'f', proper: true })).toEqual([]);
    expect(v({ lemma: 'États-Unis', gender: 'm', number: 'pl', proper: true })).toEqual([]);
    expect(v({ lemma: 'français', gender: 'm', proper: true })).toEqual([]);
    expect(v({ lemma: 'farine', gender: 'f', count: 'mass' })).toEqual([]);
    expect(paths({ lemma: 'farine', gender: 'f', count: false })).toContain('items[0].count');
    expect(paths({ lemma: 'farine', gender: 'f', count: 'countable' })).toContain('items[0].count');
    expect(paths({ lemma: 'manger', pos: 'verb', verb: { class: 'er', aux: 'avoir' }, count: 'mass' })).toContain('items[0].count');
    expect(paths({ lemma: 'petit', pos: 'adjective', proper: true })).toContain('items[0].proper');
    expect(paths({ lemma: 'France', gender: 'f', proper: false })).toContain('items[0].proper');
    expect(paths({ lemma: 'France', gender: 'f', proper: true, count: 'mass' })).toContain('items[0].count');
    expect(paths({ lemma: 'toilettes', gender: 'f', number: 'pl', count: 'mass' })).toContain('items[0].count');
    expect(paths({ lemma: 'ami', gender: 'm', fem: 'amie', count: 'mass' })).toContain('items[0].count');
  });

  it('大寫開頭的名詞（國名、城市）與語言名沒寫 proper 要報，訊息說要加 "proper": true', () => {
    for (const [lemma, gender] of [['France', 'f'], ['Taïwan', 'm'], ['Paris', 'm'], ['français', 'm'], ['anglais', 'm']]) {
      const problems = v({ lemma, gender });
      expect(problems.map((p) => p.path), lemma).toContain('items[0].proper');
      expect(problems.find((p) => p.path === 'items[0].proper')?.message, lemma).toContain('"proper": true');
    }
  });
});

describe('F-05 第一輪審查（法文）：不定冠詞題的中文量詞', () => {
  it('名詞表裡出得了不定冠詞題的字都寫了量詞（unit）；書一本、票一張、頁一頁、天一天、起司一種、冰淇淋一份（一球是 une boule）', () => {
    expect(NOUNS.filter((n) => canAsk('indefinite', n) && n.number !== 'pl' && !n.unit).map((n) => n.lemma)).toEqual([]);
    expect(['livre', 'billet', 'page', 'jour', 'fromage', 'glace'].map((l) => by(l).unit)).toEqual(['本', '張', '頁', '天', '種', '份']);
    expect(articleQuestion('indefinite', by('livre'), { num: 'sg' })!.zh).toBe('書（一本，不特定的）');
    expect(articleQuestion('indefinite', by('billet'), { num: 'pl' })!.zh).toBe('票（好幾張，不特定的）');
    expect(articleQuestion('indefinite', by('fromage'), { num: 'sg' })!.zh).not.toContain('塊');
    expect(articleQuestion('indefinite', by('glace'), { num: 'sg' })!.zh).not.toContain('球');
  });

  it('沒寫量詞的字（課程單字卡的名詞）不用「一個」，改成中性的說法', () => {
    const n = articleNouns([], [vocabCard({ lemma: 'billetterie', gender: 'f', zh: '售票處' })])[0];
    expect(articleQuestion('indefinite', n, { num: 'sg' })!.zh).toBe('售票處（單數，不特定的）');
    expect(articleQuestion('indefinite', n, { num: 'pl' })!.zh).toBe('售票處（複數，不特定的）');
  });
});
