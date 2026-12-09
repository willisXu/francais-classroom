# 功能地圖

使用者看得到的每一頁、怎麼走到、用什麼證明它正常。agent 說「左邊那個」「複習那頁」時，先查這裡的 id。

- 機器版：`docs/features/routes.json`。`npm run fra -- audit` 會稽核這裡列的每個網址；`tests/feature-map.test.ts` 檢查它和 `src/App.tsx` 的路由一一對應，新增路由沒寫進來，`npm test` 就會失敗。
- 每一頁的 `h1`：`tests/render-smoke.test.ts` 用真的路由在記憶體裡把每個網址畫出來，畫的時候不能出錯、大標題要有這些字（沒有瀏覽器時也驗得到「頁面畫得出來」，版面仍要 fra audit）。
- 這個檔名放在總舖師廚房稽查找得到的路徑（`docs/feature-map.md`）。

| id | 頁面 | 網址 | 使用者怎麼到 | 自動檢查 |
|---|---|---|---|---|
| home | 今天的學習 | `#/` | 打開網站；底部選單「今日」 | fra audit（touch、overflow、axe）；render-smoke；`tests/today.test.ts` |
| lessons | 課程列表 | `#/lessons` | 底部選單「課程」 | fra audit；render-smoke；`tests/progress.test.ts` |
| lesson | 第 N 課 | `#/lessons/1` | 課程列表點一課 | fra audit；render-smoke；`tests/content.test.ts`、`tests/lesson-url.test.ts`、`tests/drill.test.ts`（練習題）；內容由 `tools/check-fr.mjs` 檢查 |
| vocab | 單字牌組 | `#/vocab` | 底部選單「單字」 | fra audit；render-smoke |
| deck | 單一牌組 | `#/vocab/course` | 單字牌組 → 點牌組名稱 | fra audit；render-smoke；`tests/review-deck.test.ts` |
| review | 單字複習 | `#/review/all`、`#/review/lesson-1` | 「開始複習」 | fra audit；render-smoke；`tests/srs*.test.ts`、`tests/review-limit.test.ts`、`tests/review-deck.test.ts` |
| mistakes | 錯題本 | `#/mistakes` | 底部選單「錯題本」 | fra audit；render-smoke |
| stats | 學習紀錄 | `#/stats` | 頁首「學習紀錄」 | fra audit；render-smoke；`tests/stats.test.ts`、`tests/stats-dates.test.ts` |
| sounds | 發音表與對比練習 | `#/sounds` | 首頁「接下來」；課程列表上方 | fra audit；render-smoke；`tests/sounds.test.ts`、`tests/speech.test.ts` |
| dictation | 聽寫 | `#/dictation` | 首頁「接下來」；發音表最下面 | fra audit；render-smoke；`tests/dictation-grade.test.ts`、`tests/dictation.test.ts` |
| articles | 冠詞練習 | `#/articles` | 首頁「今天的任務」與「接下來」 | fra audit；render-smoke；`tests/article-drill.test.ts` |
| settings | 設定與資料 | `#/settings` | 頁首「設定」 | fra audit；render-smoke；`tests/backup.test.ts`、`tests/import-safety.test.ts`、`tests/forward-compat.test.ts` |
| notfound | 找不到頁面 | 其他網址 | 打錯網址 | fra audit；render-smoke |

## 稽核的範圍與限制

- 每個網址用 `routes.json` 的 seeds 指定的瀏覽器狀態打開：fresh（沒有紀錄）、a1-done（現有的課都上完、單字卡有到期的）、due-cards（只有到期的單字卡），定義在 `tools/fra-seeds.mjs`。
- 稽核只連 127.0.0.1，對外請求一律擋掉；已知問題列在 `docs/features/audit-baseline.json`（有到期日，只有 Willis 能加或延長），新問題才算失敗。新專案的 baseline 從 0 開始。
- 稽核用 5499 埠和自己的瀏覽器設定檔，不會碰到平常在 5488 學習的紀錄。
- 沒有瀏覽器的環境（例如 Cowork 沙盒）：稽核與截圖回報 inconclusive（結束碼 78、印出 INCONCLUSIVE 開頭的行），在 Mac 上補跑。
