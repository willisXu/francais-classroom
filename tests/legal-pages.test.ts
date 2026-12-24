// 隱私權政策與支援頁（F-01）：App Store 要填這兩個網址；App 裡離線也要打得開，所以不連外部資源
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAINLAND_TERMS, SIMPLIFIED_ONLY } from '../tools/check-fr-rules.mjs';

const PAGES = { privacy: readFileSync('public/privacy.html', 'utf8'), support: readFileSync('public/support.html', 'utf8') };

describe('隱私權政策與支援頁', () => {
  for (const [name, html] of Object.entries(PAGES))
    it(`${name}：繁體中文、手機版面、深色模式、避開瀏海；不載入外部資源`, () => {
      expect(html).toContain('<html lang="zh-Hant-TW">');
      expect(html).toContain('viewport-fit=cover');
      expect(html).toContain('prefers-color-scheme: dark');
      expect(html).toContain('env(safe-area-inset-top)');
      // 只能有「點了才去」的連結；不能有會自己載入的外部檔案（App 裡離線、也不讓第三方知道有人打開）
      expect(html).not.toMatch(/<(script|img|iframe|link)\b[^>]*\b(src|href)=["']https?:/i);
      expect(html).not.toMatch(/url\(\s*['"]?https?:/i);
      expect(html).not.toMatch(/@import/i);
      for (const m of html.matchAll(/href="(https?:[^"]+)"/g)) expect(m[1]).toMatch(/^https:\/\/github\.com\/willisXu\/francais-classroom/);
      expect([...html].filter((c) => SIMPLIFIED_ONLY.includes(c))).toEqual([]);
      expect(Object.keys(MAINLAND_TERMS).filter((t) => html.includes(t))).toEqual([]);
      // 聯絡信箱只有這一個（Willis 2026-12-24 指定公開；App Store 的支援網址要有實際的聯絡方式）
      const mails = [...html.matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g)].map((m) => m[0]);
      expect(mails.length).toBeGreaterThan(0);
      expect([...new Set(mails)]).toEqual(['zhixuan.willis@gmail.com']);
      expect(html).toContain('href="mailto:zhixuan.willis@gmail.com"');
    });

  it('隱私權政策：不收集任何資料、App 與網頁版分開說明、第三方、兒童、變更、聯絡、英文摘要', () => {
    for (const must of ['不收集任何資料', 'App「法文教室」', '網頁版', '第三方', '兒童', '政策的變更', '聯絡我們', 'Privacy Policy (English summary)', '生效日期'])
      expect(PAGES.privacy).toContain(must);
  });

  it('支援頁：紀錄存哪、怎麼搬、離線、沒聲音、重音字母、回報問題、英文', () => {
    for (const must of ['學習紀錄存在哪裡', '匯出備份', '匯入備份', '沒有網路能用嗎', '聽不到發音', '法文語音', '重音字母', '回報問題', 'Support (English)'])
      expect(PAGES.support).toContain(must);
  });

  it('設定頁的「關於」連到這兩頁；兩頁互相連，也能回到教室', () => {
    const settings = readFileSync('src/pages/Settings.tsx', 'utf8');
    expect(settings).toContain('href="./privacy.html"');
    expect(settings).toContain('href="./support.html"');
    expect(PAGES.privacy).toContain('href="./support.html"');
    expect(PAGES.support).toContain('href="./privacy.html"');
    for (const html of Object.values(PAGES)) expect(html).toContain('href="./"');
  });
});
