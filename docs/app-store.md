# 法文教室：App Store Connect 上架資料（1.0）

照這份填 App Store Connect。**送不送審由 Willis 決定**；自動化不簽章上傳、不送審。
審查聯絡人的電話、電子郵件不寫在這裡（只填在 App Store Connect 的「App 審查資訊」）。

格式和設定照義大利文教室的上架資料（義大利文教室的 A-02 最後版本）：年齡分級、供應地區、價格、版權、內容版權、發布方式，
是 2026-12-08 英日文 App 上架的對話查過的日文教室在 App Store Connect 的實際設定（nihongo-classroom-ios 的 `ios/AppStore.md`）；
2026-12-08 Willis 對義大利文教室說「跟日文教室一样」（酒類用字不拿掉、照實填分級）。法文教室沿用同一套，要改的地方由 Willis 決定。

## 新增 App（我的 App →「＋」→ 新增 App）

| 欄位 | 填什麼 |
|---|---|
| 平台 | iOS |
| 名稱 | 法文自學教室（被用走時依序試：法文自學教室：旅遊與日常、法文自學教室－零基礎入門） |
| 主要語言 | 中文（繁體） |
| 套裝識別碼（Bundle ID） | io.github.willisxu.francais |
| SKU | francais-ios |
| 使用者存取權限 | 完整存取權 |

主畫面上的名字是「法文教室」（CFBundleDisplayName），和商店名稱相近（日文教室也是「日文自學教室」／「日文教室」）。

## App 資訊

- 副標題（30 字內）：零基礎旅遊法文：打招呼到點餐結帳
- 類別：主要「教育」；次要可不填（照日文教室）
- 內容版權：**含第三方內容，且有權使用**（照日文教室的規則：用到任何第三方資料或字型就照實選「含」，完全沒有才選「不含」）
  - 用到的第三方東西：打包進 App 的開源程式庫（React、React Router 等，MIT 等授權），授權全文在 App 裡
    （頁尾與設定頁「關於」的連結，`THIRD-PARTY-LICENSES.md`）；App 與網站圖示的「Fr」兩個字母用開源字型
    Liberation Serif 排成圖片，App 沒有附字型檔（`THIRD_PARTY_NOTICES.md` 有寫）
  - 沒有第三方的課文、例句、圖片、音檔：課程內容都是自己寫的；字型用系統內建，發音用 iOS 內建語音
  - 日文教室選「含」是因為打包了第三方的筆順資料（CC BY-SA 3.0），App 裡有標出處和授權全文
- 年齡分級：**13+**（日文教室的實際設定也是 13+：問卷「酒精、菸草或藥物的使用或提及」照實選「不頻繁」，因為有啤酒、清酒、香菸）。
  法文教室同一題選「不頻繁」，其餘全部「無／否」
  - 理由：冠詞練習的名詞有 bière（啤酒）、vin（葡萄酒），發音表的例字有 vin、champagne（香檳），聽寫的詞對有 rosé（粉紅酒），課文第 2 課有 vin、第 12 課有 une bouteille de vin；
    照實回答是「不頻繁」。日文教室同樣的回答，App Store Connect 算出來是 13+（越南、韓國 12+，巴西 A14）；填完以 App Store Connect 算出來的為準
  - 家長控制、年齡驗證：否；不受限制的網頁存取：否（外部連結交給 Safari）；使用者產生的內容、訊息與聊天、廣告：否；
    醫療或健康主題：否；其餘暴力、性、賭博、競賽等：無
  - 專為兒童設計（Kids 類別）：否
  - 之後課文再加酒類、菸草的字（例如點餐的 un verre de vin、un apéritif）回答不變；出現別的主題（例如藥物）時要回來看這一段
- 隱私權政策網址：https://willisxu.github.io/francais-classroom/privacy.html（網站已上線）
- 版權：2026 Willis Xu（照日文教室的寫法：年份＋名字，不加 ©）

## 價格與供應狀況

- App 記錄：還沒建（Willis 在 App Store Connect 建，bundle id 同上）
- 價格：免費
- Apple 晶片 Mac、Apple Vision Pro：維持預設「提供」（照日文教室）
- 供應國家或地區：全部，**排除中國大陸與歐盟 27 個成員國**（名單和日文教室、義大利文教室排除的一樣；講法語的法國、比利時、盧森堡都在裡面）
  - 原因（日文教室沒有留下決定的紀錄，當時和八字紫微排盤、股市看板一起排除）：開發者帳號的 DSA（歐盟數位服務法）
    交易者身分還沒設定；宣告為交易者，就要在 App Store 公開經 Apple 驗證的地址、電話、Email。義大利文教室照日文教室排除，法文教室沿用
  - **法國也在排除名單裡**。App Store 看的是 Apple 帳號的國家或地區，不是人在哪裡：台灣帳號的人到法國旅遊，照樣能下載、更新。
    要讓法國、比利時等地區的帳號也下載得到，就要先設定 DSA 交易者身分；要不要改，由 Willis 決定

## App 隱私權（App 隱私標示）

- 「你或你的第三方合作夥伴是否從此 App 收集資料？」→ **否，我們不從此 App 收集資料**（資料未收集）
- 依據：沒有帳號、伺服器、分析、廣告、當機回報；學習紀錄只在裝置上；App 本身不連網路（課程、頁面都打包在 App 裡，
  發音用 iOS 內建語音，字型用系統內建）；外部連結（GitHub 問題回報、Google 日曆提醒）交給 Safari。
- `ios/Francais/PrivacyInfo.xcprivacy`：不追蹤、不收集資料、沒用到要說明理由的 API。

## 1.0 版

- 宣傳文字（170 字內）：從打招呼到點餐結帳，12 課旅遊與日常生活的 A1 入門法文：發音表與對比練習、聽寫、冠詞練習、動詞練習、單字卡間隔複習。不用帳號，離線也能學。
- 關鍵字（100 字內，逗號分隔不空格）：法語,自學,發音,聽寫,冠詞,單字卡,背單字,文法,會話,A1,Français,French
  （47 個字元、88 個位元組：中文一個字算 3 個位元組、ç 算 2 個，用位元組算也在 100 以內。名稱和副標已經有的「法文」「零基礎」「旅遊」不重複放。
  Apple 說明寫每個關鍵字要超過兩個字元：App Store Connect 不收兩個字的詞時，改填 法語學習,法語發音,單字卡,背單字,法文文法,法文會話,Français,French，88 個位元組）
- 支援網址：https://willisxu.github.io/francais-classroom/support.html （有聯絡信箱：zhixuan.willis@gmail.com，Willis 2026-12-24 指定）
- 行銷網址：（不填）
- 描述（送審前照當時的課數、功能再看一次；只寫 App 裡真的有的功能）：

```
法文自學教室是給零基礎、母語是繁體中文的人的法文課程，以旅遊和日常生活為主。目前有 12 課（A1 入門）：打招呼、自我介紹、住飯店、咖啡館和餐廳點餐、結帳。

今天的任務
打開就知道今天要做什麼：上課、單字卡複習、發音、聽寫、冠詞、動詞練習，做完自動打勾。

課程
每課有會話、例句、單字、練習題和作業，法文例句都附中文，點一下就念給你聽。

發音表與聽寫
母音、鼻母音、R、不發音的字尾、連音，中文說明加國際音標，點例字就念；對比練習分辨 tu／tout、vent／vin／vont。聽寫：聽句子打出來，只差重音記號、標點的空格算「差一點」，a／à、ou／où 這種意思會變的算錯；輸入框旁有 é à ç œ 按鈕。

冠詞練習
le、la、l'、les、un、une、des、du、de la、au、aux……每題答完說明為什麼，也練看字尾猜陰陽性。

動詞練習
現在式、複合過去式、近未來、剛剛過去，看主詞選出寫對的，也用聽的分辨。

單字卡與錯題本
間隔複習：記得的越久才出現，忘記的很快再練，單字卡標出名詞的陰陽性；常忘的單字、聽錯的音、答錯的冠詞集中在錯題本。學習日曆、每週練習量，看得到自己的累積。

不用帳號，資料在你手上
打開就能用，不用註冊或登入，沒有廣告、沒有追蹤。學習紀錄只存在這台裝置上，可以匯出備份，換手機時再匯入。沒有網路也能學。

發音使用 iOS 內建的法文語音（可以在「設定 → 輔助使用 → 朗讀內容（或「閱讀與朗讀」）」下載更自然的版本）。iPhone、iPad 都能用。
```

- 版本：1.0（建置號碼由 `ios/tools/archive.sh` 用封存的日期時間填，每次上傳都不一樣）；發布方式：**自動**（審核通過後自動發布，和日文教室的實際設定一樣）
- 出口合規：Info.plist 已設 ITSAppUsesNonExemptEncryption = NO（上傳後不用再回答）

## 截圖（F-A3；每種最多 10 張，PNG／JPEG，不能有透明）

照 Apple「Screenshot specifications」頁（https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications ，2026-12-07 看的；送審前再看一次）：

| 尺寸 | 模擬器 | 像素（直向） |
|---|---|---|
| iPhone 6.3 吋（必填，Dynamic Island 中尺寸那一級） | iPhone 17 Pro | 1206 × 2622（也收 1179 × 2556） |
| iPhone 6.9 吋（選填；沒給由 App Store Connect 從大的縮） | iPhone 17 Pro Max | 1320 × 2868 |
| iPad 13 吋（必填，App 支援 iPad） | iPad Pro 13 吋（M5） | 2064 × 2752（也收 2048 × 2732） |

- 2027 年 4 月起，用 iOS 27.1 SDK 以後建置的 App 要另交 iPhone Duo 的截圖；送審前在 App Store Connect 的上傳畫面再確認一次
- 一次拍好三種尺寸、各 5 張（JPEG，沒有透明）：`bash ios/tools/store-shots.sh`，存到桌面的「AppStore截圖-法文教室」。
  臨時建新的模擬器、拍完刪掉，不碰正在用的；狀態列 9:41、淺色模式、a1-done 的學習紀錄（課都上完、有到期卡片）
- 5 張依序：今天的學習 → 第 9 課在咖啡館點早餐的會話 → 發音表 → 聽寫（少一個重音，判「差一點」）→ 冠詞練習（答對、有說明；避開酒類的題目）
- 截圖必須是這一版 App 的實際畫面：改了畫面要重拍；上傳前每張都看過

## App 審查資訊

- 需要登入：否
- 聯絡人：Willis Xu；電話、電子郵件只填在 App Store Connect（和日文教室同一組）
- 備註（英文）：

```
Français Classroom (法文教室) is a self-study French course for Traditional Chinese speakers, focused on travel and daily life (12 beginner lessons, A1). No account or login is needed. All lessons and pages are bundled in the app, so it works offline and makes no network requests of its own (external links open in Safari).

How to try it:
1. 今日 (Today): today's tasks (lesson, flashcard review, pronunciation, dictation, articles, verbs) and the next lesson.
2. 課程 (Lessons): dialogues and example sentences with Chinese translations, vocabulary, exercises and homework. Sentences are read aloud with the built-in iOS French voice.
3. Pronunciation (發音表, from Today or the top of Lessons): sound table and minimal pairs such as tu/tout and vent/vin/vont; dictation (聽寫) with accented-letter buttons (é à ç œ) next to the text field.
4. Articles (冠詞練習, from Today or Lessons): choose le, la, l', les, un, une, des, du, de la, au or aux; every answer is explained. Verbs (動詞練習): choose the right verb form, by reading or by listening.
5. 單字 (Vocabulary) and 錯題本 (Mistakes): flashcards with spaced repetition, showing the gender of each noun.
6. 設定 (Settings): choice of French voice, a daily reminder (opens Google Calendar in Safari), backup export (through the iOS share sheet) and import (from the Files picker), privacy policy and support.

If no French voice is installed, everything else still works; a voice can be downloaded in Settings > Accessibility > Read & Speak (Spoken Content on older iOS) > Voices > French.
Privacy: the app collects no data; study records stay on the device.
```

## 送審前要好的事

程式這邊（2026-12-24）：課程 12 課（A1）、網站上線、隱私權政策與支援網址打得開、iOS 外殼、截圖與封存腳本都好了。
1.0 的文案只說現在有的 12 課、A1；之後加課、到了 A2 再改。

Willis 在 Mac 與 App Store Connect 依序做：

1. `bash ios/tools/mac-check.sh`：App 在 iPhone、iPad 模擬器的自我測試（要 PASS）
2. `bash ios/tools/store-shots.sh`：商店截圖，每張看過
3. App Store Connect 新增 App（上面「新增 App」）。套裝識別碼的選單裡沒有時，先到 developer.apple.com →
   Certificates, Identifiers & Profiles → Identifiers → ＋ → App IDs，登記明確的 io.github.willisxu.francais（不用勾任何功能）
4. `bash ios/tools/archive.sh`：封存，完成後在 Organizer 按 Distribute App → App Store Connect
5. TestFlight 裝到自己的 iPhone、iPad，照 `docs/device-checklist.md` 走語音、備份、飛航模式
   （第 10 課的 de l' 念成 de l'eau；聽得到法國口音的法文）
6. 填上面的資料、App 隱私權、年齡分級，選這個建置，再決定要不要按「提交以供審查」
