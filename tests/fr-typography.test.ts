// 法文標點的顯示（D6）：畫面上 ? ! ; 前面的空格換成窄的不換行空格（U+202F），: 前面與 « 後、» 前換成不換行空格（U+00A0），
// 標點不會自己掉到下一行。只改顯示：內容檔、比對、判分、語音、tools/check-fr.mjs 讀的都是原文（一般的空格）。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { prerender } from 'react-dom/static';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync, readdirSync } from 'node:fs';
import { displayFr } from '../src/lib/french.mjs';
import { normalizeText } from '../src/lib/text.mjs';
import { speechFor } from '../src/lib/speech';
import { DrillBlock, fillBlank, grade, joinTiles } from '../src/components/Drill';
import { LessonBlockView } from '../src/components/LessonBlocks';
import { CardBack } from '../src/components/CardBack';
import { Rich } from '../src/components/Rich';
import type { DrillItem, LessonBlock, VocabItem } from '../src/data/types';
import { resetAllProgress, settingsStore } from '../src/state';
import { fakeStorage } from './fakeStorage';

const NNBSP = ' ';
const NBSP = ' ';

describe('displayFr：只換標點前後的空格', () => {
  it('? ! ; 前面換成窄的不換行空格（U+202F）', () => {
    expect(displayFr('Ça va ?')).toBe(`Ça va${NNBSP}?`);
    expect(displayFr('Bonjour !')).toBe(`Bonjour${NNBSP}!`);
    expect(displayFr('Il pleut ; je reste.')).toBe(`Il pleut${NNBSP}; je reste.`);
    expect(displayFr('Bonjour ! Ça va ? Oui !')).toBe(`Bonjour${NNBSP}! Ça va${NNBSP}? Oui${NNBSP}!`);
    expect(displayFr('Quoi ?!')).toBe(`Quoi${NNBSP}?!`);
  });

  it(': 前面、« 後面、» 前面換成不換行空格（U+00A0）', () => {
    expect(displayFr('Attention : le train part.')).toBe(`Attention${NBSP}: le train part.`);
    expect(displayFr('Il dit « Bonjour ».')).toBe(`Il dit «${NBSP}Bonjour${NBSP}».`);
  });

  it('其他空格照舊：逗號、句號、時間、網址、縮寫；已經換過的不再變', () => {
    for (const s of ['Oui, merci.', 'Le train part à 14 h 30.', 'https://example.com/fr', 'M. Dupont', "Je m'appelle Léa."]) expect(displayFr(s), s).toBe(s);
    const once = displayFr('Ça va ? « Oui » : bien !');
    expect(displayFr(once)).toBe(once);
    expect(once.replace(/[  ]/g, ' ')).toBe('Ça va ? « Oui » : bien !');
  });
});

describe('比對與語音不受影響', () => {
  const SENTENCES = ["Bonjour ! Je m'appelle Léa. Et vous ?", 'Attention : le train part !', 'Il dit « Bonjour ».', 'Ça va ? — Oui !'];

  it('語音：念之前不換行空格當一般空格，畫面的字和原文念起來一樣', () => {
    for (const s of SENTENCES) expect(speechFor(displayFr(s)), s).toBe(speechFor(s));
  });

  it('比對：normalizeText（選項重複、單字搜尋）把兩種空格看成一樣', () => {
    for (const s of SENTENCES) expect(normalizeText(displayFr(s)), s).toBe(normalizeText(s));
  });

  it('判分用原文：排列題的詞塊、選擇題的整句都不經過 displayFr', () => {
    const order: DrillItem = { kind: 'order', zh: '你好！我叫 Léa。', tiles: ['Bonjour !', 'Je', "m'appelle", 'Léa.'], lemmas: ['bonjour', 'je', "s'appeler"] };
    expect(grade(order, [0, 1, 2, 3])).toBe(true);
    expect(joinTiles(order.tiles)).toBe("Bonjour ! Je m'appelle Léa.");
    expect(fillBlank('Vous vous ___ Willis ?', 'appelez')).toBe('Vous vous appelez Willis ?');
  });

  it('內容檔寫一般的空格（不換行空格由 check-fr 的 punct-fr 擋）；tools/ 不用 displayFr', () => {
    const files = [
      ...readdirSync('content/lessons').map((f) => `content/lessons/${f}`),
      ...readdirSync('content/vocab').map((f) => `content/vocab/${f}`),
      ...readdirSync('content/samples').map((f) => `content/samples/${f}`),
    ];
    for (const f of files) expect(/[  ]/.test(readFileSync(f, 'utf8')), f).toBe(false);
    for (const f of readdirSync('tools').filter((n) => n.endsWith('.mjs')))
      expect(readFileSync(`tools/${f}`, 'utf8'), f).not.toMatch(/import[^;]*\bdisplayFr\b/);
  });

  it('元件裡念的字（speak、SpeakIcon、SpeakButton、SayInline 的 say）不經過 displayFr', () => {
    const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : e.name.endsWith('.tsx') ? [`${dir}/${e.name}`] : []));
    for (const f of walk('src')) {
      const src = readFileSync(f, 'utf8');
      expect(src, f).not.toMatch(/speak\(\s*displayFr|text=\{displayFr|say=\{displayFr/);
    }
  });
});

describe('畫面上的法文（課文、練習題、[[ ]]、單字卡背面）用不換行空格；念的照原文', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', fakeStorage());
    resetAllProgress();
    settingsStore.reset();
  });
  afterEach(() => {
    resetAllProgress();
    settingsStore.reset();
  });

  async function html(node: ReturnType<typeof createElement>) {
    const errors: unknown[] = [];
    const { prelude } = await prerender(createElement(MemoryRouter, null, node), { onError: (e: unknown) => void errors.push(e) });
    expect(errors).toEqual([]);
    // React 在相鄰的文字之間加 <!-- -->；撇號寫成 &#x27;
    return (await new Response(prelude).text()).replace(/<!--[\s\S]*?-->/g, '').replace(/&#x27;/g, "'");
  }

  it('會話、例句、單字：畫面是 U+202F，播放鈕（aria-label 就是念的字）是原文', async () => {
    const dialog: LessonBlock = {
      type: 'dialog',
      lines: [
        { who: 'Léa', fr: "Bonjour ! Je m'appelle Léa. Et vous ?", zh: '您好！', lemmas: ['bonjour'] },
        { who: 'Hugo', fr: 'Attention : le café est chaud !', zh: '小心：咖啡很燙！', lemmas: ['café'] },
      ],
    };
    const out = await html(createElement(LessonBlockView, { block: dialog, lessonId: 1, index: 'd' }));
    expect(out).toContain(`Bonjour${NNBSP}! Je m'appelle Léa. Et vous${NNBSP}?`);
    expect(out).toContain(`Attention${NBSP}: le café est chaud${NNBSP}!`);
    expect(out).toContain(`aria-label="播放 Bonjour ! Je m'appelle Léa. Et vous ?"`);
    expect(out).not.toMatch(/lang="fr"[^>]*>[^<]* [?!:;]/);
    const examples: LessonBlock = { type: 'examples', items: [{ fr: 'Il dit « Bonjour ».', zh: '他說「你好」。', lemmas: ['bonjour'] }] };
    expect(await html(createElement(LessonBlockView, { block: examples, lessonId: 1, index: 'e' }))).toContain(`Il dit «${NBSP}Bonjour${NBSP}».`);
    const vocab: LessonBlock = { type: 'vocab', items: [{ fr: 'Ça va ?', zh: '你好嗎？' }] };
    expect(await html(createElement(LessonBlockView, { block: vocab, lessonId: 1, index: 'w' }))).toContain(`Ça va${NNBSP}?`);
  });

  it('練習題：題目句、選項、排列題的詞塊', async () => {
    const items: DrillItem[] = [
      { kind: 'choice', fr: 'Vous vous ___ Willis ?', zh: '您叫 Willis 嗎？', options: ['appelez', 'appelle'], answer: 0, lemmas: ['vous', "s'appeler"] },
      { kind: 'choice', q: '打招呼：', options: ['Bonjour !', 'Merci !'], answer: 0, lemmas: ['bonjour', 'merci'] },
      { kind: 'order', zh: '你好！我叫 Léa。', tiles: ['Bonjour !', 'Je', "m'appelle", 'Léa.'], lemmas: ['bonjour', 'je', "s'appeler"] },
    ];
    const out = await html(createElement(DrillBlock, { items }));
    expect(out).toContain(`Vous vous ___ Willis${NNBSP}?`);
    expect(out).toContain(`Bonjour${NNBSP}!`);
    expect(out).not.toMatch(/lang="fr"[^>]*>[^<]* [?!:;]/);
  });

  it('[[ ]] 的法文（點了會念）與單字卡背面的例句', async () => {
    expect(await html(createElement(Rich, { text: '反問：[[Et vous ?]]' }))).toContain(`Et vous${NNBSP}?`);
    const card: VocabItem = { id: 'a1-0001', lemma: 'bonjour', pos: 'interjection', zh: '你好', ex: { fr: 'Bonjour, madame !', zh: '女士，您好！' } };
    const out = await html(createElement(CardBack, { item: card }));
    expect(out).toContain(`Bonjour, madame${NNBSP}!`);
  });
});

describe('F-02 第一輪審查：每一處畫面上的法文都經過 displayFr，單字卡背面的冠詞是 lang="fr"', () => {
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : e.name.endsWith('.tsx') ? [`${dir}/${e.name}`] : []));

  it('不直接寫 <span lang="fr">{…}</span>（首頁的問候、複習卡正面、錯題本、單字牌組都改用 Fr）', () => {
    const raw = walk('src').flatMap((f) => (readFileSync(f, 'utf8').match(/<span lang="fr">\{(?!displayFr\()[^}]*\}/g) ?? []).map((m) => `${f}：${m}`));
    expect(raw).toEqual([]);
  });

  it('單字卡背面的「le café／les cafés」放在 lang="fr" 裡', async () => {
    const card: VocabItem = { id: 'x-cafe', lemma: 'café', pos: 'noun', gender: 'm', zh: '咖啡' };
    const { prelude } = await prerender(createElement(MemoryRouter, null, createElement(CardBack, { item: card })));
    const out = (await new Response(prelude).text()).replace(/<!--[\s\S]*?-->/g, '');
    expect(out).toMatch(/<span lang="fr"[^>]*>le café／les cafés<\/span>/);
  });
});
