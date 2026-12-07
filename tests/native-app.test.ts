// App 版的網頁部分（F-01；外殼是 F-A2）：外殼注入 window.francaisNative 時，不註冊 service worker、不顯示加到主畫面、文案說這台裝置、提醒不附網址
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { here, isNativeApp } from '../src/lib/pwa';
import { googleCalendarUrl, reminderIcs } from '../src/lib/reminder';
import { prerender } from 'react-dom/static';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../src/App';
import { fakeStorage } from './fakeStorage';
import { checkBackup } from '../src/state';

const NOW = new Date(2026, 11, 7, 20, 0).getTime();

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('判斷是不是 App', () => {
  it('沒有 window（測試、預先產生頁面）、一般瀏覽器：不是 App；外殼注入 francaisNative：是 App', () => {
    expect(isNativeApp()).toBe(false);
    expect(here()).toBe('這個瀏覽器');
    vi.stubGlobal('window', { location: { href: 'https://willisxu.github.io/francais-classroom/' } });
    expect(isNativeApp()).toBe(false);
    vi.stubGlobal('window', { francaisNative: { platform: 'ios', version: '1.0' } });
    expect(isNativeApp()).toBe(true);
    expect(here()).toBe('這台裝置');
  });
});

describe('開站時', () => {
  it('App 裡不註冊 service worker、不聽安裝事件；設定頁說這是 App 版、不教加到主畫面', async () => {
    const register = vi.fn(() => Promise.resolve(null));
    const listeners: string[] = [];
    vi.stubGlobal('window', { francaisNative: { platform: 'ios' }, addEventListener: (t: string) => listeners.push(t), matchMedia: () => ({ matches: false }) });
    vi.stubGlobal('navigator', { serviceWorker: { register }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', maxTouchPoints: 5 });
    vi.stubGlobal('document', { readyState: 'complete', addEventListener: () => undefined });
    // 用一份新的模組（pwa.ts 的狀態是模組裡的變數，不能留給別的測試檔）
    vi.resetModules();
    const pwa = await import('../src/lib/pwa');
    const { AppInstall } = await import('../src/components/AppInstall');
    pwa.initPwa();
    expect(register).not.toHaveBeenCalled();
    expect(listeners).not.toContain('beforeinstallprompt');
    const html = renderToString(createElement(AppInstall));
    expect(html).toContain('這是 App 版');
    expect(html).toContain('這台裝置的 App 裡');
    expect(html).not.toContain('加入主畫面');
  });

  it('一般瀏覽器照舊：頁面載完註冊 service worker', async () => {
    const register = vi.fn(() => Promise.resolve(null));
    vi.stubGlobal('window', { addEventListener: () => undefined, matchMedia: () => ({ matches: false }) });
    vi.stubGlobal('navigator', { serviceWorker: { register }, userAgent: 'Mozilla/5.0', maxTouchPoints: 0 });
    vi.stubGlobal('document', { readyState: 'complete', addEventListener: () => undefined });
    vi.stubEnv('PROD', true);
    vi.resetModules();
    const pwa = await import('../src/lib/pwa');
    pwa.initPwa();
    expect(register).toHaveBeenCalledWith('./sw.js');
  });
});

describe('每天的提醒', () => {
  it('App 版（沒有網址）：說明只寫打開教室、.ics 不寫 URL 那一行；網頁版照樣附網址', () => {
    const app = reminderIcs({ time: '20:00', url: '', now: NOW });
    expect(app).not.toMatch(/^URL:/m);
    expect(app).toContain('DESCRIPTION:打開法文自學教室，做完今天的任務。');
    expect(decodeURIComponent(googleCalendarUrl({ time: '20:00', url: '', now: NOW }))).not.toContain('任務：');
    const web = reminderIcs({ time: '20:00', url: 'https://willisxu.github.io/francais-classroom/', now: NOW });
    expect(web).toMatch(/^URL:https:\/\/willisxu\.github\.io\/francais-classroom\/\r?$/m);
  });
});

describe('App 裡的文案', () => {
  async function render(path: string) {
    const { prelude } = await prerender(createElement(MemoryRouter, { initialEntries: [path] }, createElement(AppRoutes)), { progressiveChunkSize: Infinity });
    return new Response(prelude).text();
  }
  it('學習紀錄頁、設定頁、頁尾說「這台裝置」，不說「這個瀏覽器」；提醒的說明不說附上網站連結', async () => {
    vi.stubGlobal('localStorage', fakeStorage());
    vi.stubGlobal('window', { francaisNative: { platform: 'ios' }, addEventListener: () => undefined, removeEventListener: () => undefined, matchMedia: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }) });
    for (const path of ['/stats', '/settings']) {
      // 測試環境沒有語音合成（App 裡有），那一句「這個瀏覽器不支援語音合成」不算
      const html = (await render(path)).replace(/這個瀏覽器不支援語音合成/g, '');
      expect(html, path).not.toContain('這個瀏覽器');
      expect(html, path).toContain('這台裝置');
      if (path === '/settings') {
        expect(html).not.toContain('附上這個網站的連結');
        expect(html).not.toContain('瀏覽器內建的語音合成');
        expect(html).toContain('App 本身不放音檔');
      }
    }
  });
});

describe('App 裡匯入比較新版的備份', () => {
  it('說要更新 App，不說重新整理網站', () => {
    const newer = JSON.stringify({ app: 'francais-classroom', version: 99, data: {} });
    vi.stubGlobal('window', { francaisNative: { platform: 'ios' } });
    expect(() => checkBackup(newer)).toThrow(/更新 App/);
    vi.stubGlobal('window', {});
    expect(() => checkBackup(newer)).toThrow(/重新整理/);
  });
});
