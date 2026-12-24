# 法文教室 iOS App（原生殼）

`npm run build` 產生的 `dist/` 原封不動打包進 App（離線也能開），由 WKWebView 用 `francais://app/` 顯示；
學習紀錄（localStorage）存在 App 裡，關掉再開還在。iPhone 與 iPad 通用，iOS 17 以上。
網頁看到 `window.francaisNative` 就知道在 App 裡（`src/lib/pwa.ts` 的 `isNativeApp()`）：不註冊 service worker、
設定頁不教「加入主畫面」、說明文字說「這台裝置」。App 本身不連網路；外部連結（GitHub、Google 日曆）交給 Safari。

| 檔案 | 做什麼 |
|---|---|
| `Francais.xcodeproj` | Xcode 專案：bundle id `io.github.willisxu.francais`、主畫面名稱「法文教室」、1.0（建置 1）、開發團隊 AH6JQ2CLG9（可以在 Xcode 改） |
| `Francais/FrancaisApp.swift` | App 進入點：發音用 playback（靜音開關打開也聽得到）、網頁畫出來前的底色和網站的紙張顏色一樣 |
| `Francais/WebContainer.swift` | WKWebView：注入 `window.francaisNative`；外部連結交給 Safari；App 自己的頁面（授權全文）開在可以按「完成」的頁面；下載的備份交給分享選單；alert／confirm 用原生對話框；網頁被系統收掉就重新載入 |
| `Francais/BundleSchemeHandler.swift` | `francais://app/<路徑>` 對到 App 裡的 `dist/<路徑>`（`../` 跑不出去） |
| `Francais/PrivacyInfo.xcprivacy` | 隱私清單：不追蹤、不收集資料、沒用到要說明理由的 API（`Francais` 資料夾是同步群組，放進去就會加入 App） |
| `Francais/Assets.xcassets` | 1024×1024 圖示（不透明；網站的 `public/icons/maskable-512.png` 放大成兩倍，字樣和位置一樣；想換直接換那張 PNG） |
| `tools/mac-check.sh` | Mac 上一次做完的檢查（下面） |
| `tools/store-shots.sh`、`tools/store-shots.mjs`、`tools/store-shots.js` | App Store 截圖：iPhone 6.9／6.3 吋、iPad 13 吋各 5 張，用臨時的模擬器 |
| `tools/archive.sh` | 封存上架用的版本（Release），完成後打開 Organizer；不上傳 |
| `tools/selftest.js`、`tools/run-selftest.sh`、`tools/mac-check.mjs` | App 裡的自我測試（Debug 版才有）、在模擬器跑、判斷結果 |

## 在 Mac 上一次檢查（合併核准裡也是跑這個）

```bash
bash ios/tools/mac-check.sh        # 證據放 .fra-evidence/ios-日期時間/（截圖、自我測試結果、編譯紀錄）
```

建置網頁 → Xcode 編譯模擬器版（Debug、不簽章）→ 挑 iPhone（Dynamic Island 中尺寸那一級的 Pro）和 iPad 13 吋的模擬器 →
重新安裝 App、跑自我測試 → 截圖。自我測試看：功能地圖（`docs/features/routes.json`）的每一頁大標題都對、網頁知道自己在 App 裡、
沒有註冊 service worker、紀錄寫得進去、隱私權政策／支援頁／授權全文打得開、設定頁說「這是 App 版」、頁面沒有錯誤。
結束碼：0 通過、1 失敗、78 驗不了（沒有 Xcode 或模擬器）；中途按 Ctrl+C 是 130、關掉終端機視窗是 129。
挑到的模擬器可能是你正在用的：不改它的外觀和狀態列；開機前還關著的，測完就關掉（裝不了 App、按 Ctrl+C、關掉終端機視窗也一樣），開著的不動。
被 kill（SIGTERM）會馬上停、不收尾：這次開的模擬器要自己關（`xcrun simctl shutdown <udid>`，udid 在證據資料夾的 simulators.txt）。
重新安裝會清掉那台模擬器上法文教室 App 自己的紀錄。

## 用 Xcode 自己跑

1. 在專案根目錄 `npm run build`（**每次改了網頁都要先 build**，App 打包的是 `dist/`）。
2. 打開 `ios/Francais.xcodeproj`，上方選 iPhone 或 iPad 模擬器，按 ▶︎。
3. 裝到自己的 iPhone／iPad：接上裝置並在上方選它；第一次在 Signing & Capabilities 確認 Team。

單獨跑一次自我測試（App 要先裝在模擬器上）：
`bash ios/tools/run-selftest.sh <模擬器 udid> io.github.willisxu.francais <js 檔> <截圖.png>`，
js 檔用 `ios/tools/selftest.js`（只看首頁與設定頁），或 mac-check 產生的 `selftest-run.js`（每一頁）。

## TestFlight 與上架（只由 Willis 決定、自己操作）

上架資料（名稱、分級、地區、價格、描述、截圖尺寸）在 `docs/app-store.md`。這個 repo 的自動化不簽章上傳、不送審。

1. App Store Connect 建 App 記錄（bundle id 同上）。
2. `bash ios/tools/archive.sh`（在 main、沒有未提交的修改；會先建置網頁）→ Organizer 打開後按 Distribute App → App Store Connect（上傳）。
   截圖：`bash ios/tools/store-shots.sh`。
3. 上傳後可以先用 TestFlight 裝來試。**送審**是 App Store Connect 版本頁的「提交以供審查」，要 Willis 決定才按。

隱私權政策、支援頁的網址（`https://willisxu.github.io/francais-classroom/privacy.html`、`support.html`）已經上線；
App 裡打開的是打包在 App 裡的那一份。
