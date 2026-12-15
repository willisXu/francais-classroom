# 功能地圖

使用者看得到的每一頁、怎麼走到、用什麼證明它正常。agent 說「左邊那個」「複習那頁」時，先查這裡的 id。

- 機器版：`docs/features/routes.json`。`npm run fra -- audit` 會稽核這裡列的每個網址；`tests/feature-map.test.ts` 檢查它和 `src/App.tsx` 的路由一一對應，新增路由沒寫進來，`npm test` 就會失敗。
- 每一頁的 `h1`：`tests/render-smoke.test.ts` 用真的路由在記憶體裡把每個網址畫出來，畫的時候不能出錯、大標題要有這些字（沒有瀏覽器時也驗得到「頁面畫得出來」，版面仍要 fra audit）。
- 這個檔名放在總舖師廚房稽查找得到的路徑（`docs/feature-map.md`）。
- F-01 拿掉了範本的發音表、聽寫、冠詞練習；F-04 加回法文版的發音表（`#/sounds`）與聽寫（`#/dictation`），F-05 加回冠詞練習（`#/articles`），首頁「今天的任務」也加回發音、聽寫、冠詞三種任務；F-03 加上動詞練習（`#/verbs`）與動詞任務。
- 沒有法文語音的裝置（測試環境、沒下載語音的手機）：發音表的發音鍵換成說明卡、對比練習先不出題，聽寫頁說明要先下載語音、不出題，課文的聽力題看字作答，首頁的發音、聽寫任務改成「先下載法文語音」的說明、不擋今天的任務完成，冠詞練習照常，動詞練習全部出「寫」的題目（`tests/speech.test.ts`、`tests/sounds.test.ts`、`tests/dictation.test.ts`、`tests/today.test.ts`）。

| id | 頁面 | 網址 | 使用者怎麼到 | 自動檢查 |
|---|---|---|---|---|
| home | 今天的學習 | `#/` | 打開網站；底部選單「今日」 | fra audit（touch、overflow、axe；a1-done：上課、單字複習、發音、聽寫、冠詞、動詞六種任務）；render-smoke；`tests/today.test.ts`（六種任務、練到題數自動打勾、沒有語音時不擋完成、空任務時的完成狀態） |
| lessons | 課程列表 | `#/lessons` | 底部選單「課程」 | fra audit；render-smoke；`tests/progress.test.ts` |
| lesson | 第 N 課 | `#/lessons/1` | 課程列表點一課；首頁「今天的任務」 | fra audit；render-smoke；`tests/content.test.ts`、`tests/lesson-url.test.ts`、`tests/drill.test.ts`（練習題）、`tests/text.test.ts`（詞塊接合）、`tests/fr-typography.test.ts`（法文的 ? ! : ; 前用不換行空格）；內容由 `tools/check-fr.mjs` 檢查 |
| vocab | 單字牌組 | `#/vocab` | 底部選單「單字」 | fra audit；render-smoke |
| deck | 單一牌組 | `#/vocab/course` | 單字牌組 → 點牌組名稱 | fra audit；render-smoke；`tests/review-deck.test.ts`、`tests/text.test.ts`（搜尋：不用打重音、撇號的各種寫法）、`tests/french.test.ts`（名詞加上推導出的冠詞：le café、l'eau、le héros；單字卡背面同一套） |
| review | 單字複習 | `#/review/all`、`#/review/lesson-1` | 「開始複習」；課文「用單字卡練這一課的單字」 | fra audit；render-smoke；`tests/srs*.test.ts`、`tests/review-limit.test.ts`、`tests/review-deck.test.ts` |
| mistakes | 錯題本 | `#/mistakes` | 底部選單「錯題本」 | fra audit（sound-misses：聽錯的音的例字鍵；article-misses：答錯的冠詞題）；render-smoke；`tests/sounds.test.ts`（對比練習聽錯的組：聽錯的音）、`tests/article-drill.test.ts`（答錯的冠詞題：鍵 article:題目的 id）、`tests/layout-rules.test.ts`（例字鍵 44×44） |
| stats | 學習紀錄 | `#/stats` | 頁首「學習紀錄」 | fra audit；render-smoke；`tests/stats.test.ts`、`tests/stats-dates.test.ts` |
| sounds | 發音表 | `#/sounds` | 課程列表「發音表」；首頁「今天的任務」與「接下來」；聽寫頁「發音表」 | fra audit（sound-misses：IPA 關）；render-smoke；`tests/sounds.test.ts`（規則表的資料、IPA 開關、對比練習、聽錯的組進錯題本、沒有法文語音時的說明卡、靜音的提示）、`tests/speech.test.ts`（只剩 fr-CA 時的提示）、`tests/layout-rules.test.ts`（例字鍵 44×44） |
| dictation | 聽寫 | `#/dictation` | 課程列表「聽寫」；首頁「今天的任務」與「接下來」；發音表「接著練」 | fra audit；render-smoke；`tests/dictation-grade.test.ts`（三級判分、答完怎麼提 accept）、`tests/dictation.test.ts`（題目、accept、重音按鈕與輸入法組字、沒有法文語音時不出題、靜音的提示）；題目的 accept 由 `tools/check-fr.mjs` 的 dictation-accept 檢查 |
| articles | 冠詞練習 | `#/articles` | 首頁「今天的任務」與「接下來」；課程列表「冠詞練習」 | fra audit；render-smoke；`tests/articles.test.ts`（答案和 `src/lib/french.mjs` 的推導一致：定冠詞、不定冠詞、部分冠詞、否定後的 de、à／de 的縮合、看字尾猜陰陽性）、`tests/article-drill.test.ts`（名詞表、一輪 12 題、答完的說明、每題只記一次、答錯進錯題本；專有名詞與語言名不出、不可數名詞不出 un／une／des 與複數、中文量詞） |
| verbs | 動詞練習 | `#/verbs` | 首頁「今天的任務」與「接下來」；課程列表「動詞練習」 | fra audit；render-smoke；`tests/verbs.test.ts`（引擎的變化、公開題、`tools/holdout.mjs`、一輪 10 題寫和聽各半、沒有語音時全部是寫、錯的選項不含同一個動詞的其他人稱、每題只記一次）、`tests/lemmatize.test.ts`（變化形還原成原形，內容檢查的新詞用它） |
| settings | 設定與資料 | `#/settings` | 頁首「設定」 | fra audit；render-smoke；`tests/backup.test.ts`、`tests/import-safety.test.ts`、`tests/forward-compat.test.ts`、`tests/speech.test.ts`（法文語音）、`tests/sounds.test.ts`（發音表的 IPA 開關） |
| notfound | 找不到頁面 | 其他網址 | 打錯網址 | fra audit；render-smoke |

## 稽核的範圍與限制

- 每個網址用 `routes.json` 的 seeds 指定的瀏覽器狀態打開：fresh（沒有紀錄）、a1-done（content 裡現有的課全部上完、最後一課是今天上的，且有到期的單字卡：首頁有上課、單字複習、發音、聽寫、冠詞、動詞六種任務）、due-cards（只有到期的單字卡）、sound-misses（對比練習每一組都聽錯過、發音表不顯示 IPA：錯題本的「聽錯的音」量得到例字鍵）、article-misses（冠詞練習六種題型各答錯一題：錯題本的「答錯的冠詞題」），定義在 `tools/fra-seeds.mjs`。
- 稽核只連 127.0.0.1，對外請求一律擋掉；已知問題列在 `docs/features/audit-baseline.json`（有到期日，只有 Willis 能加或延長），新問題才算失敗。新專案的 baseline 從 0 開始。
- 稽核用 5499 埠和自己的瀏覽器設定檔，不會碰到平常在 5488 學習的紀錄。
- 沒有瀏覽器的環境（例如 Cowork 沙盒）：稽核與截圖回報 inconclusive（結束碼 78、印出 INCONCLUSIVE 開頭的行），在 Mac 上補跑。
