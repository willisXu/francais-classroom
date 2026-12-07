import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fraPwa } from './scripts/fra-pwa.mjs';
import { fraLicenses } from './scripts/fra-licenses.mjs';
import { fraContent } from './scripts/fra-content.mjs';

// 學習紀錄存在瀏覽器的 localStorage，而 localStorage 是跟著「網址＋連接埠」走的。
// 固定用 5488（開發和預覽都一樣；日文教室用 5288、另一個語言教室用 5388，各教室不共用紀錄），strictPort 讓它不會悄悄換成別的埠。
// 啟動程式（scripts/start-lib.mjs 的 PORT）也寫死同一個埠，tests/start.test.ts 會檢查兩邊一致。
const PORT = 5488;

export default defineConfig({
  // './' 讓建置結果可以放在任何子路徑（例如 GitHub Pages 的 /francais-classroom/）
  base: './',
  // fraContent：每一課的摘要（見 scripts/fra-content.mjs）
  // fraPwa：產生 sw.js，讓網站可以離線使用、加到主畫面（見 scripts/fra-pwa.mjs）
  // fraLicenses：補上套件沒附的授權全文（見 scripts/fra-licenses.mjs）
  plugins: [react(), fraContent(), fraPwa(), fraLicenses()],
  server: { port: PORT, strictPort: true },
  preview: { port: PORT, strictPort: true },
  build: {
    chunkSizeWarningLimit: 700,
    // 打包進網站的 npm 套件（React、React Router）的授權全文輸出成 dist/THIRD-PARTY-LICENSES.md
    license: { fileName: 'THIRD-PARTY-LICENSES.md' },
    rolldownOptions: {
      output: {
        // 首頁一開始就要的程式拆成套件（vendor）和共用模組（shared）：改一課的內容只會換掉少數幾個檔（同日文教室的做法）
        codeSplitting: {
          groups: [
            { name: 'vendor', test: /node_modules[\\/]/, tags: ['$initial'], priority: 2 },
            {
              name: 'shared',
              priority: 1,
              tags: ['$initial'],
              test: (id: string) =>
                /[\\/]src[\\/]/.test(id) && !/\.css$/.test(id) && !/[\\/]src[\\/](main\.tsx|App\.tsx|pages[\\/])/.test(id),
            },
          ],
        },
      },
    },
  },
});
