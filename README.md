# 法文自學教室

給零基礎、母語是繁體中文的人用的法文自學網站：以旅遊和日常生活為主，從發音入門一路到 CEFR A2（之後延伸 B1）。
做法沿用 [日文自學教室](https://github.com/willisXu/nihongo-classroom)與 [義大利文自學教室](https://github.com/willisXu/italiano-classroom)：課程、單字間隔複習、錯題本、學習紀錄、可以離線使用、加到主畫面。

**線上版：<https://willisxu.github.io/francais-classroom/>**（第一階段上線後才有；推送到 `main` 後約 1 分鐘自動更新）

> 目前課程只有第 1 課；第 2–12 課與動詞練習由之後的任務卡加上。

- **今天的任務**：首頁依進度列出今天該做的事（上課、發音、冠詞、單字卡），做完自動打勾，全部完成會蓋一個「Bravo !」章。
- **課程**：一課一個 JSON 檔（`content/lessons/NNN.json`），有會話、例句、單字、作業（附參考答案與自我檢查）。
- **單字卡**：間隔複習排程（SM-2 變形）；每天新卡、每天最多複習的張數可以設定；也可以只練某一課的單字。
- **錯題本**：複習時按過「忘記了」的單字集中在一頁；記住了或變成熟卡就自動拿掉。
- **學習紀錄**：學習日曆、每週練習量、學過的單字曲線、複習時記得的比例。
- **發音表與聽寫**：發音規則表（中文近似音、可打開國際音標）、對比練習（tu／tout、vin／vent）、聽句子打出來（只差重音記號或軟音符算「差一點」）；畫面上有 é è ê à â ù û î ï ô ç œ 按鈕。
- **冠詞練習**：定冠詞（le、la、l'、les）、不定冠詞（un、une、des）、名詞複數、形容詞、à／de 和冠詞的縮合（au、du…），每題答完說明為什麼。
- **語音**：用裝置內建的法文語音（Web Speech API），網站本身不放音檔。
- **離線使用、加到主畫面**：開過一次之後，沒有網路也能上課、練習與複習（見下面「加到主畫面、離線使用」）。

所有學習紀錄都存在瀏覽器的 localStorage（鍵一律 `fra.` 開頭），不需要帳號或伺服器。學習紀錄只存在這台裝置的瀏覽器，換裝置用「設定 → 匯出備份／匯入備份」。

---

## 加到主畫面、離線使用

開過一次線上版之後，網站會把課文、練習和程式存在裝置上（service worker），沒有網路也能用。

- **iPhone、iPad**：用 Safari 打開線上版 → 分享按鈕 → 「加入主畫面」。之後從主畫面的「法文教室」打開，畫面沒有網址列。
- **Android、電腦的 Chrome／Edge**：網址列或「設定 → 安裝成 App」。
- **紀錄分開**：iPhone、iPad 上，主畫面 App 和 Safari 分頁的學習紀錄是**兩份**。要搬過去：在原本那邊「設定 → 匯出備份」（iPhone 會跳出分享選單，可以存到「檔案」），再到另一邊「匯入備份」。
- **太久沒開**：Safari 分頁的網站資料，很久沒打開時可能被系統清掉；主畫面 App 比較不會。重要的紀錄請定期匯出備份。
- **法文語音**：發音、聽寫用的是裝置內建的語音。iPhone、iPad：設定 → 輔助使用 → 朗讀內容 → 聲音 → 法文，下載一個（「增強」或「進階」版比較自然）；Mac：系統設定 → 輔助使用 → 朗讀內容。網站的「設定」可以選要用哪一個。沒有法文語音時，其他功能照常可以用。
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

網站固定開在 `http://localhost:5488`（日文教室用 5288、義大利文教室用 5388，學習紀錄各自分開）。

```bash
npm start          # 需要時自動安裝套件，建置後開啟 http://localhost:5488
npm run dev        # 開發模式
npm run build      # 型別檢查＋建置到 dist/
npm test           # 單元測試與內容檢查
npm run verify     # 唯一的驗證入口（見下面）
```

## 開發方式與護欄

每張任務卡都照「現象／需求 → Done means → Keep → show me the evidence」，由沒寫程式的 agent 獨立驗收，推送、合併、部署由 Willis 核准（總舖師的任務卡）。

| 東西 | 做什麼 |
|---|---|
| `npm run verify` | Node 版本 → 型別 → 單元測試 → 規則檢查 → 內容檢查 → 建置 → UI 稽核 → 腳本 lint；結束碼 0 通過、1 失敗、78 驗不了 |
| `npm run fra -- …` | 操作 CLI：routes、doctor、serve、shot、do、audit（44pt 觸控、320 寬不撐版、axe）、offline（離線打開每一頁） |
| `docs/feature-map.md` | 功能地圖：每一頁的 id、網址、怎麼到、由什麼檢查；和路由不一致時測試失敗 |
| `tools/lint-rules.mjs` | 日文教室反覆出現的錯直接報錯：計時器放焦點、頁面直接取時間、繞過 store、儲存名稱不是 fra 開頭 |
| `tools/check-fr.mjs` | 內容檢查：格式、重音與省略號、冠詞、所有格、簡體字、選項重複、舊 id 不能改、新詞要有單字卡（格式說明 `docs/content-format.md`） |
| `tools/prove-checks.mjs` | 證明每條規則（程式與內容）在做錯的例子上會報錯 |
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
  lib/               間隔複習、日期、今天的任務、進度、錯題本、語音、離線、提醒、焦點
  state/             localStorage 狀態（設定、進度、紀錄、備份）
  components/        共用元件
  pages/             各頁面
scripts/             啟動程式、離線快取（fra-pwa）、課文摘要（fra-content）、授權（fra-licenses）
tools/               fra CLI、verify、lint-rules、check-fr（內容檢查）、prove-checks、second-opinion
ios/                 iOS App 外殼：Xcode 專案、Swift、圖示、Mac 上的檢查腳本（ios/README.md）
docs/                功能地圖、信任等級、糾正紀錄、已知問題
tests/               Vitest
```

## 部署到 GitHub Pages

`.github/workflows/deploy.yml`：推送到 `main` 時跑測試、規則檢查、建置並發布到 GitHub Pages（Settings → Pages 的來源要選 GitHub Actions）。網站使用 hash 路由和相對路徑。

## 授權

- 程式碼與教材：MIT（見 [`LICENSE`](LICENSE)）。課文、例句、練習與中文解說都是這個課程自己寫的。
- 網站圖示是這個專案自己畫的（法國三色與「fr」字樣）。
- 打包進網站的 npm 套件（React、React Router）的授權全文，建置時自動產生成 `dist/THIRD-PARTY-LICENSES.md`。
- 之後若收錄外部資料（例如 CC BY-SA 的發音錄音），放在獨立檔案、照原授權標示，並列在 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)。
