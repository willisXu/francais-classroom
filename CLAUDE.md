# 法文自學教室

零基礎法文自學網站（React＋Vite，HashRouter）：旅遊與日常生活、A1→A2。學習紀錄只存在瀏覽器的 localStorage（5488 埠，鍵一律 `fra.` 開頭）。用繁體中文（台灣用語）溝通。

## 下任務的格式

現象／需求、Done means（可執行的完成條件）、Keep（不能變的行為），最後一句「show me the evidence」。
修 bug：第一個 commit 是會失敗的重現（測試或 `npm run fra -- do …`），第二個才是修正。
驗不了的條件寫 inconclusive，說明卡在哪裡、Willis 可以怎麼自己驗。

## 指令

```bash
npm ci && npx playwright install chromium   # 第一次（沒有 Chromium 時 fra 會改用電腦上的 Google Chrome）
npm run verify                              # 唯一的驗證入口：Node 版本、型別、單元測試（含打亂檔案順序）、44 課假資料（scale-check）、規則檢查、內容檢查、建置、UI 稽核、腳本 lint
node tools/check-fr.mjs [檔案…]             # 內容檢查：格式、簡體字與大陸用語、選項重複、舊 id、新詞、排版、法文規則（省略、冠詞、重音、標點…）
npm run fra -- --help                       # 操作 CLI：routes、shot、do、audit、doctor、serve、offline、say
npm run fra -- say '<句子>'                 # 印出實際送給語音引擎的字串（縮寫、時間換成念法；課文裡有 say 就念 say）
node tools/prove-checks.mjs                 # 證明每條規則在真實的舊錯上會報錯
node tools/second-opinion.mjs --base main   # 跨模型第二意見（預設 dry-run，送出要 Willis 同意）
bash ios/tools/mac-check.sh                 # 只在 Mac：iOS App 外殼的 Xcode 編譯＋iPhone、iPad 模擬器自我測試（ios/README.md）
bash ios/tools/store-shots.sh               # 只在 Mac：App Store 截圖（臨時的模擬器）
bash ios/tools/archive.sh                   # 只在 Mac：封存上架用的版本，不上傳
```

結束碼對齊總舖師：0 通過、1 失敗、78 驗不了（並印出 INCONCLUSIVE 開頭的行）。

頁面叫什麼、怎麼走到、怎麼驗證：`docs/feature-map.md`（功能地圖）。課文與單字放在 `content/`（純 JSON，不能放程式），格式見 `docs/content-format.md`，範例在 `content/samples/`。審查重點與高風險路徑：`REVIEW.md`。

## 規則與強制方式

| 規則 | 由什麼強制 |
|---|---|
| 新增、改名、拿掉路由時更新功能地圖 | `tests/feature-map.test.ts`（npm test） |
| 觸控螢幕上每個按鈕、連結、下拉選單可按範圍至少 44×44 | `fra audit` touch（npm run verify；錯題本「聽錯的音」用 `tools/fra-seeds.mjs` 的 sound-misses 狀態量）；`tests/layout-rules.test.ts`（清單裡的連結、聽寫的重音按鈕、發音表與錯題本的例字鍵、練習題與冠詞練習的選項） |
| 320 寬時整頁不能左右撐開 | `fra audit` overflow |
| axe 無障礙 0 項 | `fra audit` axe |
| 不准用計時器放焦點 | `tools/lint-rules.mjs` focus-timer（改用 `src/lib/focus.ts`） |
| 頁面和元件不准直接取時間 | `tools/lint-rules.mjs` direct-time（改用 `src/lib/date.ts` 的 `nowMs()`） |
| localStorage 只經過 `src/state/store.ts` | `tools/lint-rules.mjs` local-storage |
| 儲存的鍵、快取名稱以 fra 開頭（和日文教室、義大利文教室同源） | `tools/lint-rules.mjs` storage-prefix、`tests/storage-prefix.test.ts` |
| 練習的學習紀錄每一題只記一次（全部重做、再來一輪不再記） | `tools/lint-rules.mjs` log-once（用 `drillSession()` 或 `src/lib/once.ts` 的 `onceEach()`） |
| 測試不寫死課數、卡數、檔數（照 content 算；內容卡加課時不會一加就紅） | npm run verify 的「44 課假資料（scale-check）」（`tools/scale-check.mjs`：工作區現在的檔案複製到暫存資料夾、用第 1 課補到 44 課、跑全部測試；失敗 verify 就失敗；中斷時也刪暫存資料夾，vitest 的快取不寫進真的 node_modules）、`tests/scale-check.test.ts`（補出來的假課過內容檢查、工作區的檔案、node_modules 與快取、verify 有這一步、Ctrl+C 與 kill） |
| 測試檔之間不外漏（換檔案順序也要過） | `tests/setup.ts`、`tests/test-isolation.test.ts`、`npm run verify` 的「單元測試（打亂檔案順序）」 |
| 腳本變數一律 `${VAR}`（macOS bash 3.2） | `npm run verify` 的腳本 lint、`tests/script-vars.test.ts`（沒加大括號的變數也擋） |
| 推送、合併、刪檔、改 baseline／.claude／CI 要 Willis 核准 | `.claude/hooks/guard.mjs`（`tests/guard.test.ts`）、`.claude/settings.json` |
| 已知問題只有 Willis 能加或延長 | `docs/features/audit-baseline.json` 有到期日；改它要核准 |
| 新檢查要先在真實的舊錯上報錯一次 | `tools/prove-checks.mjs`：新增規則或新寫法時加一筆 PROOFS 與 fixture，要報錯的行尾標「// ← 要報錯」 |
| iOS App 外殼：bundle id、注入的 `window.francaisNative` 和網頁對得上、隱私清單、不透明圖示、腳本寫法、沒有範本教室的殘留；自我測試比大標題時，法文標點前的不換行空格當成一般空格 | `tests/ios-shell.test.ts`；Mac 上 `bash ios/tools/mac-check.sh`（合併核准裡跑） |
| 每一頁畫得出來、畫的時候不出錯 | `tests/render-smoke.test.ts`（真的路由；每頁的大標題寫在 `docs/features/routes.json` 的 h1） |
| 內容（課文、單字卡）照格式寫，中文用台灣繁體與台灣用語，法文用直的撇號與半形標點 | `tools/check-fr.mjs`（規則表 `tools/check-fr-rules.mjs`、詞塊接合 `src/lib/text.mjs`）；`npm run verify` 與 CI 都跑 |
| 法文的省略、縮合、母音前的變形、冠詞與陰陽性、否定後的 de、重音與傳統拼法、倒裝的 -t-、數字、大小寫、標點的空格、念法標記、縮寫要有 say、聽寫題念法一樣的寫法（il parle／ils parlent）要有 accept；同一個位置只報一條規則 | `tools/check-fr-rules.mjs` 的 FRENCH_RULES（13 條）；每條在 `tests/fixtures/content/fr-*.txt` 證明會報錯（`tools/prove-checks.mjs`），`tests/check-fr-corpus.test.ts` 的正確句 0 誤報（審稿點名的誤報都加進去），`tests/check-fr.test.ts` 擋同一處兩條規則 |
| 語音：有 say 念 say；縮寫與符號念之前換成念法、只在標點切段（網站與 `npm run fra -- say` 同一個函式）；自動挑法國的法文，只剩 fr-CA 時發音表、聽寫頁提示口音不同；沒有法文語音時發音表的發音鍵換成說明卡、聽寫不出題、課文的聽力題看字作答，其他功能照常 | `src/lib/say.mjs`、`src/lib/speech.ts`、`src/components/NoVoiceHint.tsx`；`tests/speech.test.ts`（假的語音合成 `tests/fakeSpeech.ts`：fr-CA、沒有法文語音、線上語音失敗退回內建、念的地方先挑 say）、`tests/sounds.test.ts`、`tests/dictation.test.ts` |
| 聽寫判分三級：完全對＝對（撇號寫 ’ 也對、破折號不算；accept 的寫法也對；1990 新拼法只往一個方向：題目的 î、û 寫成 i、u（長音符只在陽性單數的 dû、mûr、sûr 保留：sûre 寫成 sure 對、sûr 寫成 sur 錯），-é-er 動詞未來式與條件式的 è）；只差重音、ç 的尾巴、撇號寫成 ` ´、標點前的空格、大小寫、標點、œ 寫成 oe、連字號、大寫字母漏了重音（A demain）＝差一點；詞對（a／à、ou／où、sale／salé…，複數形也算）、單字卡 -er 動詞字尾 e／é、省略少了撇號、peut-être 少了連字號、自己加長音符變成另一個字（dû）＝錯；答完寫出哪裡不同，錯的時候不說「也算對」 | `src/lib/dictation.ts`、`src/data/accent-pairs.json`（詞對、respell、hyphen）；`tests/dictation-grade.test.ts` |
| 冠詞推導：省略看緊接的下一個字（h＋y 是母音），名詞片語看第一個字，h aspiré（含 -er 動詞的變化形）與不省略清單放資料檔，h_aspire 只算原形，同形不同性看卡片 id；複數照法文規則推導 | `src/lib/french.mjs`（網站與 check-fr 共用）、`src/data/french-elision.json`；`tests/french.test.ts` |
| 冠詞練習（`#/articles`）的答案一律由 `src/lib/french.mjs` 推導（定冠詞、不定冠詞、部分冠詞、否定後的 de、à／de 的縮合、看字尾猜陰陽性），選項只有一個對，答完說明為什麼；名詞表照單字卡的格式（陰陽性、h_aspire、plural、number、count），另外標部分冠詞、否定題的句子與中文量詞（可數的都要寫：一本書、一張票）；單字卡的專有名詞（proper：國名、城市、語言名）不出，不可數（count: mass）不出 un／une／des、複數與猜陰陽性，沒有量詞的提示寫單數、複數；答錯進錯題本（`article:題目的 id`，備份格式不變） | `src/lib/articleDrill.ts`、`src/data/article-nouns.json`；`tests/articles.test.ts`（每一題和推導一致、完整的寫法過 check-fr 的法文規則、容易錯的字寫出正確的法文）、`tests/article-drill.test.ts`（名詞表、一輪 12 題、說明、每題只記一次、錯題本） |
| 動詞變化一律由 `src/lib/verbs.mjs` 推導（網站、check-fr、holdout 共用）；不認得的動詞、還沒做的時態丟錯，不照規則硬推。動詞練習（`#/verbs`）錯的選項是常見的錯，不含同一個動詞其他人稱的寫法、不含在別的時態是對的寫法；「聽」的選項念起來都不一樣；沒有法文語音時全部出「寫」 | `src/lib/verbDrill.ts`；`tests/verbs.test.ts`（公開題 `tests/fixtures/verbs-public.json` 每題寫出處） |
| lemmas 可以寫變化形（suis、ai mangé）：內容檢查還原成原形，原形要有卡、而且這一句裡看得出是動詞（la porte 不會因為有 porter 的卡就放過）；看不出來就照樣報新詞 | `tools/check-fr.mjs`、`src/lib/verbs.mjs` 的 lemmaInSentence；`tests/lemmatize.test.ts`、`tests/check-fr.test.ts` |
| 今天的任務：有課就有發音、聽寫、冠詞、動詞（練到每天的題數自動打勾）；沒有法文語音時發音、聽寫改成「先下載法文語音」的說明、不擋完成；空任務時的完成狀態照舊（課程有內容就是完成，一課都沒有才說課程還沒有內容）；種子 a1-done 的首頁有上課、單字複習、發音、聽寫、冠詞、動詞 | `src/lib/today.ts`、`tools/fra-seeds.mjs`；`tests/today.test.ts`、`tests/render-smoke.test.ts`「首頁『今天的任務』」 |
| 單字卡：plural 只寫推導不了的（不規則、名詞片語、有連字號的複合名詞）；不規則清單（`src/lib/french.mjs` 的 IRREGULAR_PLURALS：œil、ciel、monsieur…）的字一定要寫，推導也照清單、不自己加 s；只有複數的字寫 `number: "pl"`，人的陰性形寫在陽性卡的 fem（一個字一張卡）；大寫開頭的名詞（國名、城市）與語言名一定要寫 `proper: true`，不可數寫 `count: "mass"`（只能寫 mass） | `tools/content-schema.mjs`（`tools/prove-checks.mjs` 的 irregular-plural、proper-noun fixture）；`tests/check-fr.test.ts`、`tests/french.test.ts`、`tests/content.test.ts`、`tests/article-drill.test.ts`（proper、count） |
| 畫面上的說明寫給學習者：單字卡與課文會顯示的欄位不提 ‿、{ }（單字卡沒有迷你標記），不寫格式說明（plural、number、lemmas、卡片 id、say…）；作者說明寫在 `docs/content-format.md` | `tests/content.test.ts` |
| 法文標點在畫面上用不換行空格（只改顯示：比對、判分、語音、check-fr 讀原文）；畫面上的法文一律經過 `Fr`，不直接寫 `<span lang="fr">` | `src/components/Fr.tsx`、`src/lib/french.mjs` 的 displayFr；`tests/fr-typography.test.ts` |
| 只檢查幾個檔時不讀、不查別課（課多了照樣快） | `tools/check-fr.mjs` 的 loadContent／checkContent 的 only；`tests/check-fr.test.ts`「只檢查一個檔時不會讀其他檔」 |
| 單字卡 id 只增不改；課文裡的字都有單字卡 | `tools/check-fr.mjs` 的 locked-id（`tools/content-ids.json`）與 new-word（每句的 lemmas） |
| 拿掉功能時樣式、文案跟著拿掉；範本的名字與舊前綴不能留 | `tests/css-usage.test.ts`（每個 class 都有人用）、`tests/residue.test.ts`（日文教室的功能名稱、範本的殘留字樣；只掃 git 追蹤的檔） |
| 宣稱完成前要獨立驗收；內容另外語言審稿（審稿清單跟著內容格式） | `.claude/agents/acceptance.md`、`.claude/agents/french-reviewer.md`；`tests/docs.test.ts` |
| 審查照 `REVIEW.md`（高風險路徑、驗證指令、合併關卡） | `tests/review-md.test.ts` |

只有文字、沒有東西強制的規則，同樣的錯出現第二次就改成檢查，記在 `docs/corrections.md`，不要再往這裡加字。
