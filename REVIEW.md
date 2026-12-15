# REVIEW.md：法文自學教室（francais-classroom）
給審查者看（review-change skill、驗收 agent）。Willis 維護，越短越好；審查者反覆抓到同一類問題，就把它寫進來。

## 這個專案的失敗長什麼樣
- 學錯的法文：重音、陰陽性、省略、? ! : ; 前面的空格錯了，冠詞推導或內容檢查放過錯的寫法、擋掉對的寫法，或中文說明誤導（學習者會照著背）。
- 學習紀錄被蓋掉或丟掉：兩個分頁互蓋、匯入備份只換一半、儲存鍵沒用 fra 開頭和同源的其他教室撞名、App 的來源（francais://app）改了，App 裡的紀錄全部對不到。
- 離線打不開：service worker 的預先下載清單漏了檔案、快取名稱被其他教室刪掉，飛航模式只剩白畫面。
- iPhone 上按不到：觸控範圍小於 44×44、320 寬整頁撐開、語音只在 Mac 上測過。
- Mac 上才壞的腳本：.command 和 ios/tools/*.sh 用了 bash 4 的寫法或 $VAR 緊接全形字，Mac 的 bash 3.2 中途停掉。
- 繞過審批線：改 .claude、CI、已知問題清單，或推送、合併、刪檔沒有經過 Willis。

## 高風險路徑
改到這些就是「高」：要 Mac／真瀏覽器／iPhone 的證據，Willis 看證據卡；總舖師的任務另要核准碼。
全域一律算高：測試與例外清單、CI 設定、`.command`、安裝／部署／排程腳本、hook 與護欄設定。
- `src/state/**` — 學習紀錄、備份匯入匯出、兩個分頁同時開
- `scripts/sw-template.js` — 離線快取；壞掉的版本要等使用者下次更新才救得回來
- `scripts/fra-pwa.mjs` — 預先下載清單（離線能不能打開每一頁）
- `tools/verify.mjs` — 唯一的驗證入口；改壞了什麼都會「通過」
- `tools/fra.mjs` — UI 稽核本身（44×44 觸控、320 寬、axe、離線）；改壞了版面問題全部「通過」
- `tools/prove-checks.mjs` — 證明每條規則在真的舊錯上會報錯；拿掉一筆，那條規則就沒人驗
- `tools/lint-rules.mjs` — 護欄本身（計時器焦點、直接取時間、繞過 store、儲存前綴、重複記紀錄）
- `tools/check-fr*.mjs` — 內容檢查和它的規則表（check-fr-rules.mjs 的 FRENCH_RULES：省略、冠詞、重音、標點…）；放太鬆錯的法文過關，太嚴誤報
- `tools/content-schema.mjs` — 課文與單字卡的格式（gender、plural 什麼時候要寫、number: "pl"、fem、h_aspire）；放太鬆，錯的複數、冠詞直接上畫面
- `src/lib/french.mjs` — 冠詞推導、省略、連音、顯示用的不換行空格（網站與內容檢查共用）
- `src/data/french-elision.json` — h aspiré 與不省略清單（le héros、le onze）；少一個字就推導出 l'héros
- `src/lib/text.mjs` — 詞塊接合與正規化（練習題和內容檢查共用）
- `src/lib/speech.ts` — 挑語音（法國的法文優先、只剩 fr-CA 時提示）、線上語音失敗退回內建、沒有法文語音時的判斷；壞了全站聽不到或念成別的口音
- `src/lib/say.mjs` — 念法（M. → Monsieur、14 h 30 → quatorze heures trente）與照標點分段（網站與 `npm run fra -- say` 共用）；念錯學習者就跟著念錯
- `src/lib/dictation.ts` — 聽寫三級判分（對、差一點、錯）、詞對與字尾 e／é、1990 新拼法；判太鬆學錯，太嚴挫折
- `src/lib/dictation-source.mjs` — 聽寫出哪些句子、念法一樣的寫法（il parle／ils parlent），和內容檢查的 dictation-accept 共用
- `src/data/accent-pairs.json` — 聽寫判分的詞對（a／à、sale／salé…）、1990 新拼法、連字號；少一對，寫成另一個字也只算「差一點」
- `src/data/sounds.json` — 發音表的說明、例字與對比練習（錯題本的鍵是組的 id）；說明寫錯，學習者照著念錯
- `src/data/article-nouns.json` — 冠詞練習的名詞（陰陽性、h aspiré、不規則複數、可不可數、否定題的句子）；陰陽性寫錯，答案和說明跟著錯
- `src/lib/articleDrill.ts` — 冠詞練習出題、選項與「為什麼」、錯題本的鍵（答案由 french.mjs 推導）；說明寫錯學習者照著背
- `src/lib/verb*` — 動詞引擎（變化、助動詞、分詞一致、還原成原形；網站、內容檢查、holdout 共用）與動詞練習的選項；錯一格，答案跟著錯，或把對的當成錯的
- `tools/scale-check.mjs` — npm run verify 的一步：工作區的檔案補到 44 課再跑全部測試；改壞了，寫死課數、卡數的測試就沒人抓
- `tools/content-ids.json` — 單字卡 id 登記；改掉舊 id，學習紀錄就對不到卡片
- `src/lib/pwa.ts` — 註冊與更新 service worker；壞掉時卡在舊版或離線打不開
- `.claude/**` — 審批線 hook、權限、驗收與審稿 agent
- `.github/**` — CI 與 GitHub Pages 部署
- `docs/features/audit-baseline.json` — 已知問題清單，只有 Willis 能加或延長
- `content/**` — 學習者實際讀到的法文與中文
- `ios/**` — iOS App 外殼：App 的學習紀錄綁在 `francais://app` 這個來源（scheme、host、資料存放改了就全部對不到）；只有 Mac 上的 `bash ios/tools/mac-check.sh` 驗得到

## 略過
- `package-lock.json`
- `dist/**`

## 審查規則
- 小問題最多 3 個，只談會出錯的事，不談風格和重構。
- 「重要」要附 file:line 和確認方式（指令與輸出，或一步步的推理）；確認不了寫「待確認」。
- 摘要第一行寫數字：「重要 N、小問題 N、原本就有 N」；沒有就寫「沒有要修的」。
- 不是這次改動造成的，標「原本就有」。
- 環境：Mac 的 /bin/bash 3.2、Node 22.12 以上；觸控與語音只有 iPhone／iPad 的 Safari 看得到，沙盒驗不了的寫 inconclusive。

## 驗證指令
`npm run verify`

## 合併關卡
gate: report
