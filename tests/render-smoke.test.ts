// 每一頁都畫得出來、畫的時候沒有出錯（沙盒沒有瀏覽器時的最低保證；版面與觸控目標由 fra audit 在有瀏覽器的環境量）。
// 用 src/App.tsx 真的路由（AppRoutes），懶載入的頁面也等它載完；頁面出錯時 Layout 的 Suspense 只會顯示「載入中…」，
// 所以要收 onError 的錯誤，並確認主要內容有這一頁自己的大標題（docs/features/routes.json 的 h1）。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { prerender } from 'react-dom/static';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../src/App';
import { activityStore, lastExportStore, lessonStore, resetAllProgress, settingsStore, srsStore } from '../src/state';
import { DECKS, LESSON_META } from '../src/data/content';
import { studyDayKey } from '../src/lib/date';
import routes from '../docs/features/routes.json';
import { fakeStorage } from './fakeStorage';
import { fakeVoice, loadSpeech } from './fakeSpeech';
import { ARTICLE_GOAL, VERB_GOAL } from '../src/lib/today';

type Entry = { id: string; paths: string[]; h1?: string };
const DAY = 86_400_000;

async function render(path: string): Promise<{ html: string; errors: string[] }> {
  const errors: string[] = [];
  const { prelude } = await prerender(createElement(MemoryRouter, { initialEntries: [path] }, createElement(AppRoutes)), {
    // 內容很多的頁面（學習紀錄的圖表）React 預設會先放「載入中…」、內容放到頁尾再換上去：這裡要一次畫在原位
    progressiveChunkSize: Infinity,
    onError(e: unknown) {
      errors.push(e instanceof Error ? `${e.message}\n${(e.stack ?? '').split('\n').slice(1, 4).join('\n')}` : String(e));
    },
  });
  return { html: await new Response(prelude).text(), errors };
}

/** HTML → 畫面上的字（拿掉標籤、React 的 <!-- --> 分隔） */
const text = (html: string) =>
  html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();

beforeEach(() => {
  vi.stubGlobal('localStorage', fakeStorage());
  resetAllProgress();
  settingsStore.reset();
  lastExportStore.reset();
});
afterEach(() => {
  resetAllProgress();
  settingsStore.reset();
  lastExportStore.reset();
});

describe('每一頁都畫得出來', () => {
  for (const r of routes.routes as Entry[]) {
    for (const path of r.paths) {
      it(`${r.id}：#${path}`, async () => {
        expect(r.h1, `docs/features/routes.json 的 ${r.id} 沒有 h1：寫上這一頁大標題要包含的字`).toBeTruthy();
        const { html, errors } = await render(path);
        expect(errors, `#${path} 畫的時候出錯（在瀏覽器裡會變成錯誤畫面或一直「載入中…」）`).toEqual([]);
        expect(html).toContain('法文自學教室');
        const main = /<main\b[^>]*>([\s\S]*)<\/main>/.exec(html)?.[1] ?? '';
        const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/.exec(main)?.[1];
        expect(h1, `#${path} 的主要內容沒有 h1：頁面沒畫出來（只剩「${text(main).slice(0, 40)}」）`).toBeDefined();
        expect(text(h1 ?? '')).toContain(r.h1);
      });
    }
  }

  it('這個檢查本身抓得到壞掉的頁面：Suspense 裡丟錯時 onError 收得到，畫面上沒有 h1', async () => {
    const { Suspense } = await import('react');
    const Broken = () => {
      throw new Error('壞掉的頁面');
    };
    const errors: string[] = [];
    const { prelude } = await prerender(createElement(Suspense, { fallback: createElement('p', null, '載入中…') }, createElement(Broken)), {
      onError: (e: unknown) => void errors.push(String(e)),
    });
    const html = await new Response(prelude).text();
    expect(errors.join('')).toContain('壞掉的頁面');
    expect(html).not.toContain('<h1');
  });
});

describe('沒有瀏覽器的 navigator 也畫得出來', () => {
  // Node 20 沒有全域的 navigator（Node 21 以後才有）；12/3 Mac 上用 Node 20 跑驗收時，設定頁因為畫的時候直接讀 navigator 而出錯。
  // 這裡每一頁都把 navigator 拿掉再畫一次，以後不管用哪一版 Node 都抓得到。
  for (const path of (routes.routes as Entry[]).flatMap((r) => r.paths)) {
    it(`#${path}`, async () => {
      // 要真的拿掉（delete），不能設成 undefined：設成 undefined 時 navigator?.x 照樣能跑，Node 20 卻會 ReferenceError
      const saved = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
      delete (globalThis as { navigator?: unknown }).navigator;
      try {
        expect('navigator' in globalThis).toBe(false);
        const { html, errors } = await render(path);
        expect(errors, `#${path} 在沒有 navigator 時畫的時候出錯`).toEqual([]);
        expect(html).toContain('法文自學教室');
      } finally {
        if (saved) Object.defineProperty(globalThis, 'navigator', saved);
      }
    });
  }
});

describe('學習紀錄頁', () => {
  it('還沒做過練習題：不畫練習題的圖、表格沒有練習題那一欄；做過才出現', async () => {
    const today = studyDayKey(Date.now());
    activityStore.load({ [today]: { review: 3, lesson: 1 } });
    const none = await render('/stats');
    expect(none.errors).toEqual([]);
    expect(none.html).toContain('單字卡複習（次）');
    expect(none.html).not.toContain('練習題');
    activityStore.load({ [today]: { review: 3, drill: 2 } });
    const some = await render('/stats');
    expect(some.errors).toEqual([]);
    expect(some.html).toContain('練習題（題）');
  });

  it('練習題那張圖給讀螢幕軟體的說明，只寫現在真的有的練習（課文、單元小測驗、F-04 的對比練習與聽寫、F-05 的冠詞練習、F-03 的動詞練習）', async () => {
    activityStore.load({ [studyDayKey(Date.now())]: { review: 3, drill: 2 } });
    const { html, errors } = await render('/stats');
    expect(errors).toEqual([]);
    const labels = [...html.matchAll(/aria-label="([^"]*)"/g)].map((m) => m[1]);
    expect(labels).toContain('每週練習題題數（課文、單元小測驗、對比練習、聽寫、冠詞練習、動詞練習）');
  });

  it('只做過聽寫（dictation）、冠詞練習（article）或動詞練習（verb）也算練習題', async () => {
    for (const day of [{ review: 1, dictation: 2 }, { review: 1, article: 3 }, { review: 1, verb: 3 }]) {
      activityStore.load({ [studyDayKey(Date.now())]: day });
      const { html, errors } = await render('/stats');
      expect(errors).toEqual([]);
      expect(html, JSON.stringify(day)).toContain('練習題（題）');
    }
  });

  it('只做過對比練習、聽寫（sound）也算練習題：畫練習題的圖、表格有練習題那一欄', async () => {
    activityStore.load({ [studyDayKey(Date.now())]: { review: 1, sound: 4 } });
    const { html, errors } = await render('/stats');
    expect(errors).toEqual([]);
    expect(html).toContain('練習題（題）');
  });
});

describe('首頁「今天的任務」', () => {
  // F-01 第一次驗收（dc8c86d）：課都上完、卡片沒有到期也沒有新卡時，今天的任務是空的，
  // 首頁卻寫「課程還沒有內容。」（範本有發音、冠詞的任務，任務清單不會空，所以碰不到）。
  // F-05 加回發音、聽寫、冠詞：測試環境不能發音，發音、聽寫改成說明、不擋完成；冠詞、動詞（F-03）各練完一輪就是今天都完成了
  const allDone = () => {
    const now = Date.now();
    expect(LESSON_META.length).toBeGreaterThan(0);
    lessonStore.load({ done: Object.fromEntries(LESSON_META.map((l) => [l.id, now - DAY])), hw: {} });
    const ids = DECKS.flatMap((d) => d.items.map((it) => it.id));
    expect(ids.length).toBeGreaterThan(0);
    const card = { due: now + 5 * DAY, ivl: 6, ease: 2.5, reps: 3, lapses: 0, step: -1, last: now - DAY };
    srsStore.load({ cards: Object.fromEntries(ids.map((id) => [id, card])), days: {} });
    return now;
  };

  it('課都上完、卡片 5 天後才到期、沒有新卡、今天的冠詞、動詞練完了：顯示「今天的任務都完成了」，不能說「課程還沒有內容」', async () => {
    const now = allDone();
    activityStore.load({ [studyDayKey(now)]: { article: ARTICLE_GOAL, verb: VERB_GOAL } });
    const { html, errors } = await render('/');
    expect(errors).toEqual([]);
    const page = text(html);
    expect(page).not.toContain('課程還沒有內容');
    expect(page).toContain('今天的任務都完成了');
  });

  it('沒有法文語音（測試環境不能發音）：發音、聽寫寫明跳過的原因、帶到說明頁，不擋完成；冠詞還沒練時還沒完成', async () => {
    allDone();
    const { html, errors } = await render('/');
    expect(errors).toEqual([]);
    const page = text(html);
    expect(page).not.toContain('今天的任務都完成了');
    expect(html.match(/class="card task is-skip"/g) ?? []).toHaveLength(2);
    expect(page).toContain('這個瀏覽器不能發音');
    expect(page).toContain('（這台裝置先跳過）');
    expect(html).toContain('href="/articles"');
    expect(page).toContain('去練冠詞');
    expect(html).toContain('href="/verbs"');
    expect(page).toContain('去練動詞');
  });

  it('有法文語音：發音、聽寫照常列（沒有跳過的說明）', async () => {
    await loadSpeech([fakeVoice('Thomas', 'fr-FR')]);
    const { AppRoutes: Routes } = await import('../src/App');
    const { prelude } = await prerender(createElement(MemoryRouter, { initialEntries: ['/'] }, createElement(Routes)), { progressiveChunkSize: Infinity });
    const page = text(await new Response(prelude).text());
    expect(page).toContain('去練發音');
    expect(page).toContain('去聽寫');
    expect(page).not.toContain('這台裝置先跳過');
    vi.unstubAllGlobals();
    vi.resetModules();
  });
});
