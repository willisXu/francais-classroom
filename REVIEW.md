# REVIEW.md：法文自學教室（francais-classroom）

## 這個專案的失敗長什麼樣
- 學錯的法文：重音、陰陽性、省略、? ! : ; 前面的空格錯了，或中文說明誤導（學習者會照著背）。
- 學習紀錄被蓋掉或丟掉：兩個分頁互蓋、匯入備份只換一半、儲存鍵沒用 fra 開頭和同源的其他教室撞名。
- 離線打不開：service worker 的預先下載清單漏了檔案、快取名稱被其他教室刪掉，飛航模式只剩白畫面。
- iPhone 上按不到：觸控範圍小於 44×44、320 寬整頁撐開、語音只在 Mac 上測過。
- Mac 上才壞的腳本：.command 用了 bash 4 的寫法或 $VAR 緊接全形字，Mac 的 bash 3.2 中途停掉。
- 繞過審批線：改 .claude、CI、已知問題清單，或推送、合併、刪檔沒有經過 Willis。

## 高風險路徑
- `src/state/**` — 學習紀錄、備份匯入匯出、兩個分頁同時開
- `scripts/sw-template.js` — 離線快取；壞掉的版本要等使用者下次更新才救得回來
- `scripts/fra-pwa.mjs` — 預先下載清單（離線能不能打開每一頁）
- `tools/verify.mjs` — 唯一的驗證入口；改壞了什麼都會「通過」
- `tools/lint-rules.mjs` — 護欄本身（計時器焦點、直接取時間、繞過 store、儲存前綴、重複記紀錄）
- `tools/check-fr.mjs` — 內容檢查；放太鬆會讓錯的法文過關
- `tools/check-fr-rules.mjs` — 內容檢查的規則表（F-02 起加法文的拼寫規則）
- `src/lib/text.mjs` — 詞塊接合與正規化（練習題和內容檢查共用）
- `.claude/**` — 審批線 hook、權限、驗收與審稿 agent
- `.github/**` — CI 與 GitHub Pages 部署
- `docs/features/audit-baseline.json` — 已知問題清單，只有 Willis 能加或延長
- `content/**` — 學習者實際讀到的法文與中文

## 略過
- `package-lock.json`
- `dist/**`

## 審查規則
- 小問題最多列 3 個；挑會影響學習者或下一張卡的，風格偏好不列。
- 「重要」一定要附 `file:line` 和確認方式（指令、測試名稱或重現步驟）；說不出怎麼確認的降成小問題。
- 摘要第一行寫「重要 N、小問題 N、原本就有 N」（原本就有：範本 2228dae 就有、這次沒碰到的問題）。
- 環境：Mac 的 /bin/bash 3.2、Node 22.12 以上；觸控與語音只有 iPhone／iPad 的 Safari 看得到，沙盒驗不了的寫 inconclusive。

## 驗證指令
`npm run verify`

## 合併關卡
gate: report
