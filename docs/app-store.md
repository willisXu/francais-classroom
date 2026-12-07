# App Store 上架資料（草稿）

給之後的 App 卡（打包、截圖、TestFlight）用。**送不送審由 Willis 決定**；這份只是草稿，標「待決」的要 Willis 選。審查聯絡電話、電子郵件只填在 App Store Connect，不寫進這個檔案。

照日文教室（nihongo-classroom-ios 的 `ios/AppStore.md`）和義大利文教室的格式。

## 基本資料

| 欄位 | 內容 |
|---|---|
| App 名稱 | 法文自學教室 |
| 主畫面上的名稱 | 法文教室 |
| 副標題（30 字內） | 零基礎旅遊法文：從打招呼到 A2 |
| bundle id | `io.github.willisxu.francais` |
| SKU | `francais-ios` |
| 類別 | 主要：教育；次要：參考（待決） |
| 價格 | 免費 |
| 支援網址 | https://willisxu.github.io/francais-classroom/support.html（網站上線後才有） |
| 隱私權政策網址 | https://willisxu.github.io/francais-classroom/privacy.html（網站上線後才有） |
| 版權 | © 2026 Willis Xu（待決：要不要寫全名） |

## 關鍵字（上限 100，逗號分隔）

法語,自學,單字卡,背單字,文法,會話,旅遊,A1,Français,French

（名稱和副標已經有的「法文」「零基礎」「A2」不重複放；送審前用位元組再算一次：中文一個字算 3 個位元組，要在 100 以內）

## 描述

給母語是繁體中文、零基礎的人用的法文自學教室，以旅遊和日常生活為主，從打招呼開始一路學到 A2。

• 課程：會話、例句、單字、練習題和作業，法文例句都附中文，點了就念
• 練習題：選擇題、排列句子、聽力，每題答完說明為什麼
• 單字卡：間隔複習，顯示名詞的陰陽性；忘記的單字自動進錯題本
• 學習紀錄：學習日曆、每週練習量、學過的單字

不需要帳號、不收集任何資料，學習紀錄只存在你的裝置上；不需要網路也能用。發音使用 iOS 內建的法文語音（可以在「設定 → 輔助使用 → 朗讀內容」下載更自然的版本）。

（發音、聽寫、冠詞練習做好以後再加進描述；描述只寫 App 裡真的有的功能。）

## 年齡分級（待決）

- 點餐的課可能出現「vin（葡萄酒）」「bière（啤酒）」這類字。照實填「偶爾／輕微的酒精、菸草或藥物使用或提及」會變成 **13+**（日文教室就是因為例句有酒和菸填 13+）。
- 想要 4+：內容卡不要出現酒類用字（點咖啡、果汁、熱巧克力），或等內容寫完再看一次。

## App 隱私（隱私標示）

- 「不收集資料」（Data Not Collected）：App 不連網路、沒有分析、沒有廣告、沒有帳號。

## 供應地區

- 排除中國大陸與歐盟 27 國（**包含法國**），和日文教室一樣（日文教室的檔案沒寫原因；推測是中國大陸的 App 備案，與歐盟要求公開開發者聯絡資料）。
- 法國在歐盟裡，所以法國的 App Store 也上不了；要不要改，由 Willis 決定。

## 審查備註（英文）

> This app is a self-contained French course for Traditional-Chinese speakers. No account or login is required and the app does not connect to the internet: all lessons are bundled, and pronunciation uses the built-in iOS speech synthesis (a French voice can be downloaded in Settings → Accessibility → Spoken Content → Voices). Study records are stored only on the device; backups are exported through the iOS share sheet by the user. To review quickly: open the app, tap Lesson 1 ("Bonjour !"), play the dialogue and try the practice questions, then review the flashcards.

## 截圖（App 卡，模擬器）

照 Apple「Screenshot specifications」頁（送審前再看一次最新規定）：

- 必填：iPhone「Dynamic Island（中尺寸）」，也就是 6.3 吋那一級（1206×2622 或 1179×2556）；App 支援 iPad 時，iPad 13 吋（2064×2752 或 2048×2732）
- 選填：iPhone 6.9 吋那一級（1320×2868、1290×2796、1260×2736）；沒給的尺寸由 App Store Connect 從大的縮
- 建議 4 張：今天的學習 → 第 1 課會話 → 練習題（排列句子）→ 單字卡複習
- 狀態列時間固定 9:41：`xcrun simctl status_bar booted override --time 9:41`
- 用 a1-done 的狀態拍（有到期卡片、課都上完），中文介面、淺色模式各一套；深色模式可以多拍一張

## 還缺

- 1024×1024 的 App 圖示（不透明）：App 卡從 `public/favicon.svg` 畫（奶油色底、藍色外框、斜體「Fr」）
- 建置、截圖與 TestFlight（要 Willis 在 Xcode 和 App Store Connect 操作）
- 正式課文（內容卡）寫好之前，不建議送審
