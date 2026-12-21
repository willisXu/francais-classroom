// 聽寫的題目與頁面（F-04）：從學過的課取會話與例句（太長、有數字或縮寫的不出）、一輪幾句、say 與 accept 帶著；
// 念法一樣的寫法（il parle／ils parlent：內容檢查的 dictation-accept 用同一個函式）；重音按鈕（插在游標處、大寫）；
// 學習紀錄每一題只記一次；沒有法文語音時（測試環境不能發音）聽寫頁說明要先下載語音、不出題，有語音才出題。
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { prerender } from 'react-dom/static';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { dictationLessons, dictationSentences, gradeDictation, MAX_LETTERS, pickRound, ROUND_SIZE } from '../src/lib/dictation';
import { acceptCovers, dictationCandidate, erSameSoundForms, partialSwaps, sameSentence, sameSoundAlternative, sameSoundSpots } from '../src/lib/dictation-source.mjs';
import * as accentKeysModule from '../src/components/AccentKeys';
import { ACCENT_KEYS, AccentKeys, insertAt, upperKey } from '../src/components/AccentKeys';
import { AppRoutes } from '../src/App';
import type { Lesson } from '../src/data/types';
import { fakeVoice, loadSpeech } from './fakeSpeech';

// 固定的測試資料（範例課的會話與例句）：正式的第 1 課換內容時，這裡要的句子不變
const lesson1 = JSON.parse(readFileSync('tests/fixtures/content/lesson-001-sample.json', 'utf8'));
const L1 = { id: 1, sections: lesson1.sections } as Pick<Lesson, 'id' | 'sections'>;
const seq = (...xs: number[]) => {
  let i = 0;
  return () => xs[i++ % xs.length];
};

describe('要聽寫的課', () => {
  const metas = [{ id: 3 }, { id: 1 }, { id: 2 }];
  it('上過的課（照課次排）；一課都沒上就用第一課；紀錄裡已經不在的課不拿來出題', () => {
    expect(dictationLessons({}, metas)).toEqual([1]);
    expect(dictationLessons({ 3: 100, 1: 50 }, metas)).toEqual([1, 3]);
    expect(dictationLessons({ 9: 100 }, metas)).toEqual([1]);
  });
});

describe('句子：課文的會話與例句', () => {
  it('課的會話、例句都拿來出題（固定的範例課資料），附中文；Enchanté／Enchantée 念法一樣，兩種都收（accept）', () => {
    const items = dictationSentences([L1]);
    expect(items.map((x) => x.fr)).toEqual([
      "Bonjour ! Je m'appelle Léa. Et vous ?", "Je m'appelle Willis. Enchanté.", 'Enchantée !', 'Bonjour, madame.', "Bonjour, monsieur. Je m'appelle Willis.",
      'Vous vous appelez Léa ? — Oui.', "Non, je m'appelle Camille.", 'Oui, merci.', 'Non, merci.', 'Merci, madame. Au revoir !',
    ]);
    expect(items.every((x) => x.zh && x.lesson === 1)).toBe(true);
    expect(items.find((x) => x.fr === 'Enchantée !')?.accept).toEqual(['Enchanté !']);
    for (const x of items) {
      expect(gradeDictation(x.fr, x.fr).verdict, x.fr).toBe('ok');
      for (const a of x.accept ?? []) expect(gradeDictation(x.fr, a, { accept: x.accept })).toMatchObject({ verdict: 'ok', alternative: true });
    }
  });

  it('太長、有數字、有縮寫（M.、8 h、€）的不出；只差標點大小寫的算重複；say 和 fr 不同才留；accept 有寫才留', () => {
    const items = dictationSentences([
      {
        id: 2,
        sections: [
          {
            id: 'a',
            title: 'a',
            blocks: [
              { type: 'dialog', lines: [{ who: 'A', fr: 'Bonjour !', zh: '你好', lemmas: [] }, { who: 'B', fr: 'bonjour', zh: '你好', lemmas: [] }] },
              {
                type: 'examples',
                items: [
                  { fr: 'Il est 8 h.', zh: '八點', say: 'Il est huit heures.', lemmas: [] },
                  { fr: 'M. Martin prend un café.', zh: '…', say: 'Monsieur Martin prend un café.', lemmas: [] },
                  { fr: 'Ça coûte deux euros.', zh: '兩歐元', lemmas: [] },
                  { fr: 'a'.repeat(MAX_LETTERS + 1), zh: '太長', lemmas: [] },
                  { fr: 'Oui, merci.', zh: '好，謝謝', say: 'Oui, merci !', lemmas: [] },
                  { fr: 'Elle parle avec Léa.', zh: '她在跟 Léa 說話', say: 'Elle parle avec Léa.', accept: ['Elles parlent avec Léa.'], lemmas: [] },
                ],
              },
              { type: 'p', text: '說明' },
            ],
          },
        ],
      },
    ]);
    expect(items).toEqual([
      { fr: 'Bonjour !', zh: '你好', lesson: 2 },
      { fr: 'Ça coûte deux euros.', zh: '兩歐元', lesson: 2 },
      { fr: 'Oui, merci.', zh: '好，謝謝', say: 'Oui, merci !', lesson: 2 },
      { fr: 'Elle parle avec Léa.', zh: '她在跟 Léa 說話', accept: ['Elles parlent avec Léa.'], lesson: 2 },
    ]);
    expect([dictationCandidate('Il est 8 h.'), dictationCandidate('Mme Martin arrive.'), dictationCandidate('Bonjour !'), dictationCandidate('')]).toEqual([false, false, true, false]);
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
});

describe('念法一樣的寫法（il parle／ils parlent）：內容檢查要求寫 accept', () => {
  const V = ['parler', 'aimer', "s'appeler", 'manger', 'habiter', 'acheter', 'préférer', 'commencer', 'payer', 'hurler', 'neiger', 'geler', 'sembler', 'chanter'];
  const alt = (s: string) => sameSoundAlternative(s, V);
  it('il／elle、ils／elles 接 -er 動詞的第三人稱：現在式、未完成過去式、條件式；中間可以有 ne、se、les、l\' 這類小字', () => {
    expect(alt('Il parle avec le serveur.')).toBe('Ils parlent avec le serveur.');
    expect(alt('Elles parlent français.')).toBe('Elle parle français.');
    expect(alt('Il ne parle pas.')).toBe('Ils ne parlent pas.');
    expect(alt("Il n'aime pas le thé.")).toBe("Ils n'aiment pas le thé.");
    expect(alt("Elle s'appelle Léa.")).toBe("Elles s'appellent Léa.");
    expect(alt("Il l'achète.")).toBe("Ils l'achètent.");
    expect(alt('Elle préfère le thé.')).toBe('Elles préfèrent le thé.');
    expect(alt('Il mangeait une pomme.')).toBe('Ils mangeaient une pomme.');
    expect(alt('Il commençait.')).toBe('Ils commençaient.');
    expect(alt('Il paie.')).toBe('Ils paient.');
    expect(alt("Je pense qu'il parle.")).toBe("Je pense qu'ils parlent.");
    expect(alt('Ils hurlent.')).toBe('Il hurle.');
    expect(sameSoundSpots('Il parle et elle mange.', V).map((s) => [s.found, s.swap])).toEqual([['Il parle', 'Ils parlent'], ['elle mange', 'elles mangent']]);
  });
  it('倒裝也算：s\'appelle-t-il／s\'appellent-ils、parlait-il／parlaient-ils（-t- 只在母音結尾的動詞後面）', () => {
    expect(alt("Comment s'appelle-t-il ?")).toBe("Comment s'appellent-ils ?");
    expect(alt("Comment s'appellent-elles ?")).toBe("Comment s'appelle-t-elle ?");
    expect(alt('Parlait-il français ?')).toBe('Parlaient-ils français ?');
  });
  it('accept 只要主詞和動詞都換了就算（後面要配合的字可以一起改）；一句兩處時，只換一處的寫法另外算', () => {
    expect(acceptCovers('Elle semble fatiguée.', ['Elles semblent fatiguées.'], V)).toBe(true);
    expect(acceptCovers('Elle semble fatiguée.', ['Elle semble fatiguée !'], V)).toBe(false);
    expect(acceptCovers('Il parle et elle chante.', ['Ils parlent et elle chante.'], V)).toBe(false);
    expect(acceptCovers('Bonjour !', undefined, V)).toBe(true);
    expect(partialSwaps('Il parle et elle chante.', V)).toEqual(['Ils parlent et elle chante.', 'Il parle et elles chantent.']);
    expect(partialSwaps('Il parle.', V)).toEqual([]);
  });
  it('念法不一樣的不算：連音（ils‿aiment、ils‿habitent、ils‿en）、不是 -er 動詞（Ils‿ont、Ils sont、ils vont、peut-il）、天氣的 il neige、il gèle', () => {
    for (const s of ['Elle aime le café.', 'Ils aiment le thé.', 'Ils habitent à Paris.', 'Il en mange.', 'Ils ont un café.', 'Ils sont ici.', 'Ils vont au cinéma.', 'Il neige.', 'Il gèle.', 'Peut-il venir ?', "C'est elle qui parle."])
      expect(alt(s), s).toBeNull();
    expect(erSameSoundForms('aller')).toEqual([]);
    expect(erSameSoundForms("s'appeler")).toContainEqual(['appelle', 'appellent']);
  });
  it('accept 比對：大小寫、撇號的寫法、句尾的標點不算', () => {
    expect(sameSentence('Ils parlent avec le serveur.', 'ils parlent avec le serveur')).toBe(true);
    expect(sameSentence("Ils s'appellent Léa.", 'Ils s’appellent Léa !')).toBe(true);
    expect(sameSentence('Ils parlent.', 'Elles parlent.')).toBe(false);
  });
});

describe('重音按鈕', () => {
  it('é è ê ë à â î ï ô û ù ü ÿ ç œ；大寫 É È Ê Ë À Â Î Ï Ô Û Ù Ü Ÿ Ç Œ', () => {
    expect([...ACCENT_KEYS]).toEqual(['é', 'è', 'ê', 'ë', 'à', 'â', 'î', 'ï', 'ô', 'û', 'ù', 'ü', 'ÿ', 'ç', 'œ']);
    expect(ACCENT_KEYS.map(upperKey).join(' ')).toBe('É È Ê Ë À Â Î Ï Ô Û Ù Ü Ÿ Ç Œ');
  });
  it('插在游標處；有選取時換掉選取的字；游標移到插入的字後面', () => {
    expect(insertAt('caf', 3, 3, 'é')).toEqual({ value: 'café', caret: 4 });
    expect(insertAt('a demain', 0, 1, 'à')).toEqual({ value: 'à demain', caret: 1 });
    expect(insertAt('garon', 3, 3, 'ç')).toEqual({ value: 'garçon', caret: 4 });
    expect(insertAt('Ca va', 0, 1, upperKey('ç'))).toEqual({ value: 'Ça va', caret: 1 });
    expect(insertAt('soeur', 1, 3, 'œ')).toEqual({ value: 'sœur', caret: 2 });
    expect(insertAt('Merci', null, null, 'é')).toEqual({ value: 'Mercié', caret: 6 });
  });
  it('畫出來：15 個字母加一個「大寫」切換鍵；按下去不搶輸入框的焦點（手機鍵盤不收起）', () => {
    const out = renderToString(createElement(AccentKeys, { target: { current: null }, onInsert: () => undefined }));
    expect(out.match(/class="accent-key"/g)).toHaveLength(15);
    expect(out).toContain('aria-label="打 é"');
    expect(out).toMatch(/class="accent-key accent-caps"[^>]*aria-pressed="false"[^>]*>大寫</);
    const src = readFileSync('src/components/AccentKeys.tsx', 'utf8');
    expect(src).toContain('onPointerDown: (e: { preventDefault(): void }) => e.preventDefault()');
    expect(src).toContain('onMouseDown: (e: { preventDefault(): void }) => e.preventDefault()');
    expect(src).toContain('caps || e.shiftKey ? upperKey(k) : k');
  });
});

describe('學習紀錄每一題只記一次（再來一輪、同一題又出現都不再記）', () => {
  it('聽寫：每一句第一次對答案記一次（onceEach；F-05 起記成 dictation，首頁的聽寫任務看它）；發音表的對比練習記 sound', () => {
    const dict = readFileSync('src/pages/Dictation.tsx', 'utf8');
    expect(dict).toContain('const [shouldLog] = useState(() => onceEach());');
    expect(dict).toContain("if (shouldLog(item.fr)) logActivity('dictation');");
    const sounds = readFileSync('src/pages/Sounds.tsx', 'utf8');
    expect(sounds).toContain("if (shouldLog(`${group.id}-${q.which}`)) logActivity('sound');");
  });
});

async function render(path: string) {
  const errors: string[] = [];
  const { prelude } = await prerender(createElement(MemoryRouter, { initialEntries: [path] }, createElement(AppRoutes)), {
    progressiveChunkSize: Infinity,
    onError: (e: unknown) => void errors.push(String(e)),
  });
  return { html: (await new Response(prelude).text()).replace(/<!--[\s\S]*?-->/g, ''), errors };
}

describe('聽寫頁', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });
  it('沒有法文語音（測試環境不能發音）：畫得出來，說明要先下載語音，不出題；其他功能照常', async () => {
    const { html, errors } = await render('/dictation');
    expect(errors).toEqual([]);
    expect(html).toContain('<h1>聽寫</h1>');
    expect(html).toContain('聽寫要先聽得到法文語音');
    expect(html).toContain('這個瀏覽器不支援語音合成');
    expect(html).toContain('其他功能照常可以用');
    expect(html).not.toContain('id="dict-input"');
  });
  it('F-05：說明寫「有這個動詞的單字卡時」parle、parlé 才算錯（判分只認單字卡的 -er 動詞，F-04 複驗）', async () => {
    const { html } = await render('/dictation');
    const lede = /<p class="lede">([\s\S]*?)<\/p>/.exec(html)?.[1] ?? '';
    expect(lede).toMatch(/有這個動詞的單字卡時[^。]*parle[^。]*parlé/);
    expect(lede).not.toMatch(/和 parle、parlé 這種時態不一樣的算錯/);
  });
  it('有法文語音：不顯示說明卡，準備出題', async () => {
    await loadSpeech([fakeVoice('Thomas', 'fr-FR')]);
    const { default: Dictation } = await import('../src/pages/Dictation');
    const html = renderToString(createElement(MemoryRouter, null, createElement(Dictation)));
    expect(html).not.toContain('聽寫要先聽得到法文語音');
    expect(html).toContain('準備句子中');
  });
});

/* ---------------- F-04 第一輪（獨立驗收、第三階段審查、法文審稿：review-round1.md） ---------------- */

/** 按重音鍵要插入的結果；輸入法還在組字時是 null（src/components/AccentKeys.tsx 的 keyInsert） */
type KeyInsert = (el: { value: string; selectionStart: number | null; selectionEnd: number | null }, ch: string, composing: boolean) => { value: string; caret: number } | null;

describe('F-04 第一輪審查：聽寫', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('geler 只在主詞是 il 時當非人稱（Il gèle 天氣）：Elle gèle、Ils gèlent、Gèle-t-elle 照樣有念法一樣的另一種寫法', () => {
    const alt = (s: string) => sameSoundAlternative(s, ['geler', 'parler']);
    expect(alt('Il gèle.')).toBeNull();
    expect(alt('Il gèle cette nuit.')).toBeNull();
    expect(alt('Gèle-t-il ?')).toBeNull();
    expect(alt('Elle gèle.')).toBe('Elles gèlent.');
    expect(alt('Elles gèlent.')).toBe('Elle gèle.');
    expect(alt('Ils gèlent.')).toBe('Il gèle.');
    expect(alt('Gèle-t-elle ?')).toBe('Gèlent-elles ?');
  });

  it('重音鍵在輸入法組字中（注音、拼音還沒選字）不插字，等組字結束；組字的狀態看輸入框的 compositionstart／compositionend', () => {
    const keyInsert = (accentKeysModule as unknown as { keyInsert?: KeyInsert }).keyInsert;
    expect(keyInsert, 'src/components/AccentKeys.tsx 要匯出 keyInsert').toBeTypeOf('function');
    const el = { value: 'caf', selectionStart: 3, selectionEnd: 3 };
    expect(keyInsert!(el, 'é', true)).toBeNull();
    expect(keyInsert!(el, 'é', false)).toEqual({ value: 'café', caret: 4 });
    const src = readFileSync('src/components/AccentKeys.tsx', 'utf8');
    expect(src).toContain("'compositionstart'");
    expect(src).toContain("'compositionend'");
    expect(src).toContain('keyInsert(el, caps || e.shiftKey ? upperKey(k) : k, composing)');
  });

  it('有法文語音時提示「聽不到？請檢查靜音開關與音量」（iPhone 開靜音時語音可能沒聲音、也不報錯）；沒有法文語音時不提（說明卡會說怎麼下載）', async () => {
    const none = await render('/dictation');
    expect(none.html).not.toContain('聽不到？請檢查靜音開關與音量');
    await loadSpeech([fakeVoice('Thomas', 'fr-FR')]);
    const { default: Dictation } = await import('../src/pages/Dictation');
    const html = renderToString(createElement(MemoryRouter, null, createElement(Dictation)));
    expect(html).toContain('聽不到？請檢查靜音開關與音量');
  });
});
