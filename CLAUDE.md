# 法文自學教室

零基礎法文自學網站（React＋Vite，HashRouter）：旅遊與日常生活、A1→A2。學習紀錄只存在瀏覽器的 localStorage（5488 埠，鍵一律 `fra.` 開頭）。用繁體中文（台灣用語）溝通。

## 下任務的格式

現象／需求、Done means（可執行的完成條件）、Keep（不能變的行為），最後一句「show me the evidence」。
修 bug：第一個 commit 是會失敗的重現（測試或 `npm run fra -- do …`），第二個才是修正。
驗不了的條件寫 inconclusive，說明卡在哪裡、Willis 可以怎麼自己驗。

## 指令

```bash
npm ci && npx playwright install chromium   # 第一次（沒有 Chromium 時 fra 會改用電腦上的 Google Chrome）
npm run verify                              # 唯一的驗證入口：Node 版本、型別、單元測試、規則檢查、內容檢查、建置、UI 稽核、腳本 lint
node tools/check-fr.mjs [檔案…]             # 內容檢查：格式、拼寫與重音、冠詞、所有格、簡體字、選項重複、舊 id、新詞
npm run fra -- --help                       # 操作 CLI：routes、shot、do、audit、doctor、serve
node tools/prove-checks.mjs                 # 證明每條規則在真實的舊錯上會報錯
node tools/second-opinion.mjs --base main   # 跨模型第二意見（預設 dry-run，送出要 Willis 同意）
bash ios/tools/mac-check.sh                 # 只在 Mac：iOS App 外殼的 Xcode 編譯＋iPhone、iPad 模擬器自我測試（ios/README.md）
```

結束碼對齊總舖師：0 通過、1 失敗、78 驗不了（並印出 INCONCLUSIVE 開頭的行）。

頁面叫什麼、怎麼走到、怎麼驗證：`docs/feature-map.md`（功能地圖）。課文與單字放在 `content/`（純 JSON，不能放程式），格式見 `docs/content-format.md`，範例在 `content/samples/`。

## 規則與強制方式

| 規則 | 由什麼強制 |
|---|---|
| 新增、改名、拿掉路由時更新功能地圖 | `tests/feature-map.test.ts`（npm test） |
| 觸控螢幕上每個按鈕、連結、下拉選單可按範圍至少 44×44 | `fra audit` touch（npm run verify） |
| 320 寬時整頁不能左右撐開 | `fra audit` overflow |
| axe 無障礙 0 項 | `fra audit` axe |
| 不准用計時器放焦點 | `tools/lint-rules.mjs` focus-timer（改用 `src/lib/focus.ts`） |
| 頁面和元件不准直接取時間 | `tools/lint-rules.mjs` direct-time（改用 `src/lib/date.ts` 的 `nowMs()`） |
| localStorage 只經過 `src/state/store.ts` | `tools/lint-rules.mjs` local-storage |
| 儲存的鍵、快取名稱以 fra 開頭（和日文教室同源） | `tools/lint-rules.mjs` storage-prefix、`tests/storage-prefix.test.ts` |
| 練習的學習紀錄每一題只記一次（全部重做、再來一輪不再記） | `tools/lint-rules.mjs` log-once（用 `drillSession()` 或 `onceEach()`） |
| 腳本變數一律 `${VAR}`（macOS bash 3.2） | `npm run verify` 的腳本 lint |
| 推送、合併、刪檔、改 baseline／.claude／CI 要 Willis 核准 | `.claude/hooks/guard.mjs`（`tests/guard.test.ts`）、`.claude/settings.json` |
| 已知問題只有 Willis 能加或延長 | `docs/features/audit-baseline.json` 有到期日；改它要核准 |
| 新檢查要先在真實的舊錯上報錯一次 | `tools/prove-checks.mjs`：新增規則或新寫法時加一筆 PROOFS 與 fixture，要報錯的行尾標「// ← 要報錯」 |
| iOS App 外殼：bundle id、注入的 `window.francaisNative` 和網頁對得上、隱私清單、不透明圖示、腳本寫法 | `tests/ios-shell.test.ts`；Mac 上 `bash ios/tools/mac-check.sh`（合併核准裡跑） |
| 每一頁畫得出來、畫的時候不出錯 | `tests/render-smoke.test.ts`（真的路由；每頁的大標題寫在 `docs/features/routes.json` 的 h1） |
| 內容（課文、單字卡）照格式寫，法文的重音、省略號、冠詞、所有格正確，中文用台灣繁體 | `tools/check-fr.mjs`（規則表 `tools/check-fr-rules.mjs`、冠詞 `src/lib/french.mjs`）；`npm run verify` 與 CI 都跑 |
| 單字卡 id 只增不改；課文裡的字都有單字卡 | `tools/check-fr.mjs` 的 locked-id（`tools/content-ids.json`）與 new-word（每句的 lemmas） |
| 拿掉功能時樣式、文案跟著拿掉 | `tests/css-usage.test.ts`（每個 class 都有人用）、`tests/residue.test.ts`（沒有日文教室才有的功能名稱） |
| 宣稱完成前要獨立驗收；內容另外語言審稿 | `.claude/agents/acceptance.md`、`.claude/agents/french-reviewer.md` |

只有文字、沒有東西強制的規則，同樣的錯出現第二次就改成檢查，記在 `docs/corrections.md`，不要再往這裡加字。
