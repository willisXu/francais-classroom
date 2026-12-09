import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/app.css';
import App, { applyTheme } from './App';
import { settingsStore } from './state';
import { storageHealth } from './state/store';
import { initSpeech } from './lib/speech';
import { initPwa } from './lib/pwa';
import { reloadOnce } from './components/ErrorBoundary';

// 網站更新後，舊分頁載不到新版的程式檔：自動重新整理一次（30 秒內不重複）。
// 沒有重新整理時不攔下錯誤，交給頁面的錯誤畫面顯示「重新整理」按鈕。
window.addEventListener('vite:preloadError', (event) => {
  if (reloadOnce()) event.preventDefault();
});

applyTheme(settingsStore.get().theme);
storageHealth.probe();
initSpeech();
// 離線使用與安裝成 App（service worker 等頁面載完才註冊）
initPwa();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
