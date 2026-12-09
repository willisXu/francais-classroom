// 發音表與聽寫頁（I-04）：資料完整、例字拼寫通過內容檢查的規則、對比詞只差一個音；
// 沒有法文語音（或瀏覽器不能發音）時，頁面照常畫出來並說明怎麼加裝語音。
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { prerender } from 'react-dom/static';
import { MemoryRouter } from 'react-router-dom';
import data from '../src/data/sounds.json';
import { stripAccents } from '../src/lib/french.mjs';
import { MAINLAND_TERMS, SIMPLIFIED_ONLY, SPELLING_RULES } from '../tools/check-fr-rules.mjs';
import { AppRoutes } from '../src/App';

const HAN = /\p{Script=Han}/u;

describe('發音表的資料', () => {
  it('每一條規則都有寫法、中文近似音、IPA、至少兩個例字，例字都附中文', () => {
    expect(data.groups.length).toBeGreaterThanOrEqual(5);
    for (const g of data.groups) {
      expect(g.title, g.id).toBeTruthy();
      for (const r of g.rules) {
        expect(r.spell && r.approx && r.ipa, `${g.id} ${r.spell}`).toBeTruthy();
        expect(r.examples.length, `${g.id} ${r.spell}`).toBeGreaterThanOrEqual(2);
        for (const e of r.examples) {
          expect(e.fr, `${r.spell}`).toMatch(/^\p{L}+$/u);
          expect(e.zh, `${e.fr} 要附中文`).toMatch(HAN);
        }
      }
    }
  });
  it('例字和對比詞的拼寫通過內容檢查的規則（très 不是 trés、café 不是 cafe）', () => {
    const words = [
      ...data.groups.flatMap((g) => g.rules.flatMap((r) => r.examples.map((e) => e.fr))),
      ...data.pairs.flatMap((p) => [p.a.fr, p.b.fr]),
    ];
    for (const w of words)
      for (const rule of SPELLING_RULES) {
        rule.pattern.lastIndex = 0;
        expect(rule.pattern.test(w), `${w} 被 ${rule.id} 抓到`).toBe(false);
      }
  });
  it('中文是台灣繁體、台灣用語（和內容檢查用同一份字表）', () => {
    const zh = JSON.stringify(data);
    expect([...zh].filter((c) => SIMPLIFIED_ONLY.includes(c))).toEqual([]);
    expect(Object.keys(MAINLAND_TERMS).filter((t) => zh.includes(t))).toEqual([]);
  });
  it('對比詞是兩個不同的字，只差一個音（字母差不多：拿掉重音後最多差三個字母），意思不同', () => {
    expect(data.pairs.length).toBeGreaterThanOrEqual(8);
    const dist = (x: string, y: string) => {
      const d = Array.from({ length: x.length + 1 }, (_, i) => [i, ...Array(y.length).fill(0)]);
      for (let j = 1; j <= y.length; j++) d[0][j] = j;
      for (let i = 1; i <= x.length; i++)
        for (let j = 1; j <= y.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
      return d[x.length][y.length];
    };
    for (const { a, b } of data.pairs) {
      expect(a.fr).not.toBe(b.fr);
      expect(dist(stripAccents(a.fr), stripAccents(b.fr)), `${a.fr}／${b.fr}`).toBeLessThanOrEqual(3);
      expect(a.zh).not.toBe(b.zh);
    }
  });
});

async function render(path: string) {
  const errors: string[] = [];
  const { prelude } = await prerender(createElement(MemoryRouter, { initialEntries: [path] }, createElement(AppRoutes)), {
    progressiveChunkSize: Infinity,
    onError: (e: unknown) => void errors.push(String(e)),
  });
  return { html: await new Response(prelude).text(), errors };
}

describe('沒有語音時照常可用', () => {
  // 測試環境沒有語音合成：等於「這個瀏覽器不能發音」
  for (const [path, h1] of [
    ['/sounds', '法文怎麼念'],
    ['/dictation', '聽寫'],
  ]) {
    it(`#${path} 畫得出來，並說明聽不到聲音、怎麼處理`, async () => {
      const { html, errors } = await render(path);
      expect(errors).toEqual([]);
      expect(html).toContain(h1);
      expect(html).toContain('這個瀏覽器不支援語音合成');
      expect(html).toContain('其他功能照常可以用');
    });
  }
  it('發音表的 IPA 預設不顯示', async () => {
    const { html } = await render('/sounds');
    expect(html).not.toContain('[ʃ]');
    expect(html).toContain('顯示國際音標');
  });
});
