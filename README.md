# 法文自學教室

給零基礎、母語是繁體中文的人用的法文自學網站：以旅遊和日常生活為主，從打招呼開始一路到 CEFR A2（之後延伸 B1）。
做法沿用 [日文自學教室](https://github.com/willisXu/nihongo-classroom) 和義大利文自學教室：課程、單字間隔複習、錯題本、學習紀錄、可以離線使用、加到主畫面。

**線上版：<https://willisxu.github.io/francais-classroom/>**（第一階段上線後才有；推送到 `main` 後約 1 分鐘自動更新）

> 目前是骨架：課程只有範例的第 1 課（Bonjour !）。F-02 加了內容格式（念法標記、給語音的念法、陰陽性與 h aspiré）、冠詞推導（單字卡顯示 le café、l'eau、le héros）、法文的內容檢查與標點顯示；F-04 加了發音表與對比練習、聽寫、語音的念法（縮寫與時間）；F-05 加了冠詞練習、今天的發音、聽寫、冠詞任務；F-03 加了動詞引擎與動詞練習；正式的課文由之後的內容卡加上。

- **今天的任務**：首頁依進度列出今天該做的事（上課與單字複習，加上發音、聽寫、冠詞、動詞），做完自動打勾，全部完成會蓋一個「Bravo !」章；沒有法文語音時發音、聽寫改成「先下載法文語音」的說明，不會讓今天做不完。
- **課程**：一課一個 JSON 檔（`content/lessons/NNN.json`），有會話、例句、單字、練習題、作業（附參考答案與自我檢查）。
- **單字卡**：間隔複習排程（SM-2 變形）；卡片顯示原形與名詞的陰陽性（m.／f.；陰陽同形的 élève 是 m./f.、只有複數的 toilettes 加 pl.）；每天新卡、每天最多複習的張數可以設定；也可以只練某一課的單字。
- **錯題本**：複習時按過「忘記了」的單字、對比練習聽錯的音、冠詞練習答錯的題目集中在一頁；按「記住了」拿掉，單字變成熟卡也會自動拿掉。
- **發音表與對比練習**（`#/sounds`）：母音、鼻母音、R、不發音的字尾、ch／gn／ill…、連音（一定要連、可連可不連、不能連）、滑音、省略，中文說明加國際音標（IPA），點例字就念；對比練習聽 tu／tout、vent／vin／vont 這類音選答案。
- **聽寫**（`#/dictation`）：念一句學過的課文句子，打出來；判分分「對、差一點、錯」，答完說明哪裡不同（重音、撇號、標點的空格…）；輸入框旁有 é à ç œ 這類重音按鈕。
- **冠詞練習**（`#/articles`）：定冠詞（le、la、l'、les）、不定冠詞（un、une、des）、部分冠詞（du、de la、de l'）、否定後的 de、à／de 的縮合（au、aux、du、des），加上看字尾猜陰陽性（-tion、-té、-ment、-age 和例外）；答案由程式推導（看陰陽性、單複數和下一個字怎麼開頭），答完說明為什麼。
- **動詞練習**（`#/verbs`）：一輪 10 題，「寫」和「聽」各半；現在式、複合過去式（avoir／être ＋過去分詞）、近未來（aller ＋原形）、剛剛過去（venir de ＋原形）。變化由程式推導（`src/lib/verbs.mjs`），錯的選項是常見的錯（être／avoir 用反、prendu、mangons），答完說明為什麼；沒有法文語音時全部出「寫」。
- **學習紀錄**：學習日曆、每週練習量、學過的單字曲線、複習時記得的比例。
- **語音**：用裝置內建的法文語音（Web Speech API），網站本身不放音檔；自動挑法國的法文語音，縮寫與時間（M.、14 h 30）念成全文。沒有法文語音時其他功能照常（聽力題看字作答）。
- **離線使用、加到主畫面**：開過一次之後，沒有網路也能上課、練習與複習（見下面「加到主畫面、離線使用」）。

所有學習紀錄都存在瀏覽器的 localStorage（鍵一律 `fra.` 開頭），不需要帳號或伺服器。學習紀錄只存在這台裝置的瀏覽器，換裝置用「設定 → 匯出備份／匯入備份」。

**已知事項**：F-04 的版本把聽寫記在「發音」（sound），F-05 起記在「聽寫」（dictation）。升級當天，升級以前做的聽寫會算進首頁「發音」任務的題數（學習紀錄頁照樣算練習題，不掉資料），隔天起就分開了。

---

## 加到主畫面、離線使用

開過一次線上版之後，網站會把課文、練習和程式存在裝置上（service worker），沒有網路也能用。

- **iPhone、iPad**：用 Safari 打開線上版 → 分享按鈕 → 「加入主畫面」。之後從主畫面的「法文教室」打開，畫面沒有網址列。
- **Android、電腦的 Chrome／Edge**：網址列或「設定 → 安裝成 App」。
- **紀錄分開**：iPhone、iPad 上，主畫面 App 和 Safari 分頁的學習紀錄是**兩份**。要搬過去：在原本那邊「設定 → 匯出備份」（iPhone 會跳出分享選單，可以存到「檔案」），再到另一邊「匯入備份」。
- **太久沒開**：Safari 分頁的網站資料，很久沒打開時可能被系統清掉；主畫面 App 比較不會。重要的紀錄請定期匯出備份。
- **法文語音**：會話、例句、單字卡的發音用的是裝置內建的語音。iPhone、iPad：設定 → 輔助使用 → 朗讀內容（新版系統叫「閱讀與朗讀」）→ 聲音 → 法文，下載一個（「增強」或「進階」版比較自然）；Mac：系統設定 → 輔助使用 → 朗讀內容（新版系統叫「閱讀與朗讀」）。網站的「設定」可以選要用哪一個。沒有法文語音時，其他功能照常可以用。
- **更新**：有網路時打開會自動拿新版；新版要整包下載好才換上，不會只換一半。
- **檢查**：`npm run fra -- offline` 用真的瀏覽器開一次、切成離線，再打開每一頁；手機實機要照 `docs/device-checklist.md` 走一次（上線後）。

## iOS App

`ios/` 是 iPhone、iPad 通用的 App 外殼（SwiftUI＋WKWebView）：把 `npm run build` 的 `dist/` 整包放進 App，沒有網路也能用；學習紀錄存在 App 裡，和 Safari、主畫面捷徑是分開的（用匯出、匯入備份互搬）。

- Mac 上一次檢查：`bash ios/tools/mac-check.sh`（建置網頁 → Xcode 編譯 → iPhone、iPad 模擬器開 App 跑自我測試、截圖）
- 用 Xcode 跑、裝到自己的裝置、TestFlight：見 `ios/README.md`；上架資料見 `docs/app-store.md`
- 送不送審由 Willis 決定；這個 repo 的自動化不簽章上傳、不送審

## 快速開始

需要 [Node.js](https://nodejs.org/) **22.12 以上**。

- **macOS**：雙擊 `start-mac.command`（或在終端機執行 `./start-mac.command`）。
- **Windows**：雙擊 `start-windows.bat`。

網站固定開在 `http://localhost:5488`（日文教室用 5288、義大利文教室用 5388，各教室的學習紀錄分開）。

```bash
npm start          # 需要時自動安裝套件，建置後開啟 http://localhost:5488
npm run dev        # 開發模式
npm run build      # 型別檢查＋建置到 dist/
npm test           # 單元測試與內容檢查
npm run verify     # 唯一的驗證入口（見下面）
```

## 開發方式與護欄

每張任務卡都照「現象／需求 → Done means → Keep → show me the evidence」，由沒寫程式的 agent 獨立驗收，推送、合併、部署由 Willis 核准（總舖師的任務卡）。審查重點寫在根目錄的 `REVIEW.md`。

| 東西 | 做什麼 |
|---|---|
| `npm run verify` | Node 版本 → 型別 → 單元測試 → 單元測試（打亂檔案順序）→ 44 課假資料（scale-check）→ 規則檢查 → 內容檢查 → 建置 → UI 稽核 → 腳本 lint；結束碼 0 通過、1 失敗、78 驗不了。44 課假資料：工作區現在的檔案補到 44 課再跑一次全部測試，寫死課數、卡數的測試在這裡失敗 |
| `npm run fra -- …` | 操作 CLI：routes、doctor、serve、shot、do、audit（44pt 觸控、320 寬不撐版、axe）、offline（離線打開每一頁） |
| `docs/feature-map.md` | 功能地圖：每一頁的 id、網址、怎麼到、由什麼檢查；和路由不一致時測試失敗 |
| `tools/lint-rules.mjs` | 日文教室、義大利文教室反覆出現的錯直接報錯：計時器放焦點、頁面直接取時間、繞過 store、儲存名稱不是 fra 開頭、練習的紀錄重複記 |
| `tools/check-fr.mjs` | 內容檢查：格式、簡體字與大陸用語、選項重複、舊 id 不能改、新詞要有單字卡、排版（直的撇號、半形標點、空白），加上法文規則（省略、縮合、冠詞與陰陽性、否定後的 de、重音、倒裝、數字、大小寫、標點的空格、念法標記、縮寫要有 say；格式說明 `docs/content-format.md`） |
| `tools/holdout.mjs` | 拿一份題目檔考動詞引擎（`node tools/holdout.mjs tests/fixtures/verbs-public.json`）：每題印一行，全對是 HOLDOUT PASS |
| `tools/prove-checks.mjs` | 證明每條規則（程式與內容）在做錯的例子上會報錯 |
| `REVIEW.md` | 第三階段審查：這個專案的失敗長什麼樣、高風險路徑、驗證指令、合併關卡 |
| `.claude/` | 審批線 hook、權限、驗收 agent、法文審稿 agent |
| `docs/TRUST.md`、`docs/corrections.md` | 信任等級、糾正紀錄（同一個錯第二次就變成檢查） |

細節見 `CLAUDE.md`。

## 專案結構

```
content/
  lessons/NNN.json   一課一檔：meta（標題、目標、文法、單字卡 id）、sections（區塊）、homework
  vocab/NNN.json     那一課的單字卡
  samples/           格式範例（不進課程）
src/
  data/              資料型別（types.ts）、讀 content 的程式（content.ts）
  lib/               間隔複習、日期、今天的任務、進度、錯題本、語音、離線、提醒、焦點、文字工具（text.mjs）
  state/             localStorage 狀態（設定、進度、紀錄、備份）
  components/        共用元件
  pages/             各頁面
scripts/             啟動程式、離線快取（fra-pwa）、課文摘要（fra-content）、授權（fra-licenses）
tools/               fra CLI、verify、lint-rules、check-fr（內容檢查）、prove-checks、second-opinion
ios/                 iOS App 外殼：Xcode 專案、Swift、圖示、Mac 上的檢查腳本（ios/README.md）
docs/                功能地圖、信任等級、糾正紀錄、已知問題、上架草稿、實機清單
tests/               Vitest
```

## 部署到 GitHub Pages

`.github/workflows/deploy.yml`：推送到 `main` 時跑測試、規則檢查、內容檢查、建置並發布到 GitHub Pages（Settings → Pages 的來源要選 GitHub Actions）。網站使用 hash 路由和相對路徑。

## 授權

- 程式碼與教材：MIT（見 [`LICENSE`](LICENSE)）。課文、例句、練習與中文解說都是這個課程自己寫的。
- 網站與 App 的圖示是這個專案自己畫的（奶油色底、藍色外框、斜體的「Fr」字樣，沒有國旗或商標；App 圖示用沒有外框的那一版）。
- 打包進網站的 npm 套件（React、React Router）的授權全文，建置時自動產生成 `dist/THIRD-PARTY-LICENSES.md`。
- 之後若收錄外部資料（例如 CC BY-SA 的發音錄音），放在獨立檔案、照原授權標示，並列在 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)。
