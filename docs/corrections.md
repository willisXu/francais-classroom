# 糾正紀錄

同一個錯出現第二次，就把它變成會報錯的檢查（lint、hook、測試），不要再往 CLAUDE.md 加字。
總舖師的廚房稽查會數這張表：次數 2 以上、狀態還是「待處理」的列，會列成缺口。

1～19 條繼承自義大利文教室（2228dae），法文教室從 20 開始編號。繼承的列照原樣保留；「由什麼強制」寫的是法文教室現在由什麼擋（F-01 改名或拿掉的地方也寫在那一欄）。

| # | 糾正（什麼錯） | 次數 | 由什麼強制 | 在哪個壞版本證明 | 狀態 |
|---|---|---|---|---|---|
| 1 | 用計時器放焦點，焦點掉到頁首 | 4 | `tools/lint-rules.mjs` focus-timer | `tests/fixtures/lint/focus-timer.tsx.txt`（日文教室 r1～r4） | 已下沉 |
| 2 | 頁面各自取現在的時間，換日與手機時間錯亂 | 4 | `tools/lint-rules.mjs` direct-time | `tests/fixtures/lint/direct-time.tsx.txt`（日文教室 2a07ace 等） | 已下沉 |
| 3 | 繞過 store 寫 localStorage，兩個分頁互蓋 | 4 | `tools/lint-rules.mjs` local-storage | `tests/fixtures/lint/local-storage.ts.txt`（日文教室 05ea030 等） | 已下沉 |
| 4 | 和日文教室同源，鍵或快取名稱撞名、互刪 | 1 | `tools/lint-rules.mjs` storage-prefix（法文教室要求 fra 開頭；fixture 另外加了範本的 ita 前綴，日文教室、義大利文教室兩邊都擋）、`tests/storage-prefix.test.ts` | `tests/fixtures/lint/storage-prefix.ts.txt`（規劃審查發現） | 已下沉 |
| 5 | 觸控目標小於 44pt | 6 | `npm run fra -- audit` touch（F-01 改名；沙盒沒有瀏覽器時 inconclusive，要在 Mac 補跑；錯題本「聽錯的音」用 seed sound-misses 量）；`tests/layout-rules.test.ts` 擋 `.link-list a` 的 min-width、`.snd-ex .say-inline` 的 44×44 | 日文教室 35464ad、e356bfc；I-01 88ad03c 頁首站名連結 204×40（12/3 Mac 驗收）、播放整段會話鈕約 133×32 與兩個字的文字鈕（5a48088 獨立複驗）；I-04 1ff619f 首頁「聽寫」連結 32.6×44（12/7 Mac 驗收 A-0035，`tests/layout-rules.test.ts` 擋 min-width）；F-04 07ef0d8 發音表與錯題本的例字鍵 tu 約 31×47（第一輪獨立審查） | 已下沉 |
| 6 | 腳本 `$VAR` 緊接全形字，macOS bash 3.2 中途停掉 | 2 | `npm run verify` 的腳本 lint（總舖師 lint-scripts） | 日文教室 iOS 自我測試腳本 f1fa94e 之前 | 已下沉 |
| 7 | 用錯 Node 版本跑驗證 | 2 | `npm run verify` 第一步（版本不對就是 INCONCLUSIVE，不會算通過） | 日文教室 pilot 11/28 的 verify 紀錄（Node 20.20）；I-01／I-02 12/3 Mac 驗收（Node 20.20.2） | 已下沉 |
| 8 | 搬過來的文案和樣式留著日文教室才有的功能（設定頁的清除確認列著這裡沒有的項目；app.css 409 個 class 沒人用） | 1 | `tests/residue.test.ts`（F-01 加上範本的殘留：ita 前綴、範本 repo 名字、語言名稱）、`tests/css-usage.test.ts` | I-01 第一次獨立驗收（6a253e2） | 已下沉 |
| 9 | 頁面在畫的時候出錯，畫面只剩「載入中…」，冒煙測試照樣通過 | 1 | `tests/render-smoke.test.ts`（收 onError、檢查每頁的 h1） | I-01 第一次獨立驗收：設定頁在沒有 location 時出錯（6a253e2） | 已下沉 |
| 10 | 審批線換個寫法就擋不到（xargs rm、讀 .env、sed -i 改設定、gh pr merge），commit 訊息有 push 卻被擋 | 1 | `tests/guard.test.ts` | I-01 第一次獨立驗收（6a253e2 的 guard.mjs） | 已下沉 |
| 11 | lint 規則換個寫法就抓不到（setTimeout(go)、queueMicrotask、Date()、caches.open、常數名稱） | 1 | `node tools/prove-checks.mjs`（fixture 每個標記處都要報錯） | `tests/fixtures/lint/*-variants.*.txt`（I-01 第一次獨立驗收） | 已下沉 |
| 12 | 改寫審批線時，原本擋得到的寫法變成放行（git subtree push、bash -lc、npx -y wrangler、prod.env） | 1 | `tests/guard.test.ts`（每次驗收發現的寫法都留著，分擋下、要核准、照常三組） | I-01 複驗（7cf23bb 的 guard.mjs） | 已下沉 |
| 13 | 畫面的時候直接讀瀏覽器才有的全域變數（navigator），沒有它的環境（Node 20、伺服器端）整頁出錯 | 1 | `tests/render-smoke.test.ts`（每一頁都拿掉 navigator 再畫一次） | I-01 88ad03c 的 `src/lib/pwa.ts`（12/3 Mac 驗收：設定頁） | 已下沉 |
| 14 | 驗證失敗時只印最後幾行：Mac 驗收只看得到最後一頁的 UI 問題、測試只看得到當掉的堆疊 | 1 | `tools/report-lines.mjs`、`tests/report-lines.test.ts`（UI 稽核依元素整理、印失敗的測試名稱） | I-01 88ad03c 的 `tools/verify.mjs`（12/3 Mac 驗收） | 已下沉 |
| 15 | 「全部重做」「再來一輪」時把「記過學習紀錄」也清掉，同一題重複記 | 2 | `tools/lint-rules.mjs` log-once（`tests/fixtures/lint/log-once.tsx.txt`；F-01 改成 review、lesson 以外的種類都算練習，之後新加的種類也擋）＋`tests/drill.test.ts`、`tests/once.test.ts`（聽寫頁在 F-01 拿掉，onceEach 搬到 `src/lib/once.ts`；F-04 加回的發音表、聽寫照樣用 onceEach，`tests/dictation.test.ts` 檢查） | I-02 第一次獨立驗收（11cb3ac 的 Drill.tsx）；I-04 獨立驗收（22d1c39 的 Dictation.tsx、Sounds.tsx） | 已下沉 |
| 16 | 接詞塊時把截短的 po'、va' 也當省略黏到下一個字 | 1 | 已拿掉：法文沒有 po'、va' 這類撇號後面要空格的截短，`src/lib/text.mjs` 的 joinTiles 把撇號結尾的詞塊一律接到下一個字（`tests/text.test.ts`、`tests/drill.test.ts`）；check-fr 用同一個函式 | I-02 第一次獨立驗收 | 已下沉 |
| 17 | 用字串包含比對大陸用語，正常的台灣中文也被擋（早上好冷、默認了、台語的土豆） | 1 | `tests/check-fr.test.ts`（這三句不能報）；詞表只收沒有別的意思的詞（`tools/check-fr-rules.mjs`） | I-02 複驗（6dae878 的 check-it-rules.mjs） | 已下沉 |
| 18 | 測試檔換掉的 window 留到下一個測試檔載入模組時，store 在載入時就出錯，後面的檔全部失敗（看檔案順序，偶發） | 1 | `tests/setup.ts`（每個檔結束時還原）＋`tests/test-isolation.test.ts`；`npm run verify` 的「單元測試（打亂檔案順序）」每次都用 `--sequence.shuffle.files --sequence.seed=6 --maxWorkers=1` 跑一次（F-01 加） | A-0022 第一次 Mac 驗收（f91bd8f 的 tests/jump-align.test.ts） | 已下沉 |
| 19 | 暫存複本裡指向 /tmp 的 node_modules 連結被 git add -A 收進 commit（.gitignore 的 node_modules/ 擋不住連結），合併後會讓別的複本的 node_modules 變成壞掉的連結 | 1 | `tests/repo-hygiene.test.ts`（git 裡不能有 node_modules；.gitignore 不加斜線） | P-01、A-01 的獨立驗收抓到 I-04 的 7cf672a（已隨 A-0037、A-0038 合併進 main，P-01 的第一個 commit 拿掉） | 已下沉 |
| 20 | 殘留檢查掃到沒進 git 的本機檔而誤報 | 1 | `tests/residue.test.ts`（只掃 git 追蹤的檔；暫存 git repo 證明沒進 git 的 .claude/settings.local.json、.claude/worktrees/ 不報，同樣的字進了 git 就報） | dc8c86d（F-01 第一次驗收） | 已下沉 |
| 21 | 拿掉功能後今天的任務是空的，首頁卻說課程沒有內容 | 1 | `tests/render-smoke.test.ts`「首頁『今天的任務』」（課都上完、卡片 5 天後才到期：要顯示今天的任務都完成了）、`tests/today.test.ts` 的 todayStatus | dc8c86d（F-01 第一次驗收） | 已下沉 |
| 22 | 法文的拼寫、省略、冠詞與陰陽性、標點前的空格只寫在格式說明與審稿清單（F-01 的過渡期），內容寫錯要等人看到 | 1 | `tools/check-fr-rules.mjs` 的 FRENCH_RULES（12 條）、`tools/prove-checks.mjs` 的法文 fixture（`tests/fixtures/content/fr-*.txt`）、`tests/check-fr-corpus.test.ts`（正確句 0 誤報） | F-02 實作時寫範例課的念法標記，把 thé‿et（母音結尾的字後面不能連音）寫進去也沒被擋：marks 規則補上「‿ 前面的字以母音結尾」 | 已下沉 |
| 23 | 法文規則的邊界與例外寫錯，規則表的例子沒抓到：否定後的 de（de la 吃到 de lait、un 比 une 先比、建議寫成 d' ami、強調與問句）、h＋y 當子音、名詞片語只用連字號切、h_aspire 套到陰性形、複數只會加 s、bel／nouvel 接動詞、a → à、大小寫的引語與街名；同一處兩條規則重複或矛盾（cet table、ma ami、à le hôtel）。複驗又一次：au／du＋大寫的地名建議 à l'États-Unis、à l'Italie（應為 aux、en），a demain matin、a midi 漏報 | 2 | `tests/check-fr.test.ts`「F-02 第一輪審查」「F-02 複驗」各組與「同一個位置最多一條規則」、`tests/french.test.ts`、`tests/check-fr-corpus.test.ts`（審稿點名的誤報、複驗的地名與時間說法）、`tests/fixtures/content/fr-*.txt` 加的標記行（`tools/prove-checks.mjs`） | 124c214（F-02 第一輪審查與法文審稿）；51fb715（F-02 複驗） | 已下沉 |
| 24 | 內容檢查只看一個檔也讀、查全部課文，單元測試每一句重讀全部內容：課多了逾時（44 課、1,471 張卡時兩個測試超過 5 秒）；命令列的測試寫死檔數 | 1 | `tests/check-fr.test.ts`「只檢查一個檔時不會讀其他檔」（checkContent、loadContent 各一項）；測試共用一次載入；檔數照現在的內容算 | 124c214（F-02 第一輪審查的 44 課假資料）；寫死檔數是 F-01 就有的 | 已下沉 |
| 25 | 畫面上的法文漏了 displayFr 或 lang="fr"（首頁問候、複習卡正面、錯題本、單字牌組、單字卡背面的冠詞） | 1 | `tests/fr-typography.test.ts`（src 不能直接寫 `<span lang="fr">{…}`；背面的冠詞在 lang="fr" 裡） | 124c214（F-02 第一輪審查） | 已下沉 |
| 26 | 審稿 agent、範例、說明和新格式脫節：french-reviewer.md 還寫 mf 與舊的 plural 規則、範例的陰性形做成兩張卡、說明提畫面看不到的 ‿ 與 { }。複驗又一次：範例單字的 note 寫 les‿yeux（檢查只看課文），範例的說明寫給作者看（「不用寫 plural」「number: "pl"」「lemmas 寫卡片 id」「加 say」）。F-04 第一輪審查又一次：french-reviewer.md 的 accept 說明寫「只擋 il／ils」，和規則（elle／elles、倒裝也擋）對不上 | 3 | `tests/docs.test.ts`（審稿 agent 跟著格式；F-04 起 accept 那一行要寫 il／elle、ils／elles、倒裝與 -er 以外的動詞）、`tests/content.test.ts`（說明不提念法標記、fem 一張卡；複驗起單字卡會顯示的欄位也查，單字卡連 {{ }}、[[ ]] 也不行，說明不寫格式欄位與卡片 id） | 124c214（F-02 第一輪審查）；51fb715（F-02 複驗）；07ef0d8（F-04 第一輪審查） | 已下沉 |
| 27 | 推導不了的複數（œil、ciel、monsieur…）卡上漏寫 plural 沒有東西擋，check-fr 回「沒有問題」，背面自己加 s（les œils） | 1 | `tools/content-schema.mjs`（`src/lib/french.mjs` 的 IRREGULAR_PLURALS 一定要寫，訊息寫出正確的複數）、`src/lib/french.mjs` 的 regularPlural 照清單；`tests/check-fr.test.ts`、`tests/french.test.ts`「F-02 複驗」；`tests/fixtures/content/irregular-plural.json`（`tools/prove-checks.mjs`） | 51fb715（F-02 複驗） | 已下沉 |
| 28 | 單字卡背面同一件事寫兩次（toilettes 的「只有複數」）、標示放的位置會誤導（un héros／une héroïne · h aspiré：像是 héroïne 也是 h aspiré） | 1 | `tests/french.test.ts`「F-02 複驗」（「只有複數」只出現一次；h aspiré 只標在原形旁：le héros（h aspiré…）／l'héroïne） | 51fb715（F-02 複驗） | 已下沉 |
| 29 | 測試寫死課數、卡數（today 的「9 張新卡」、backup 的「骨架只有第 1 課」、import-safety 的「a1-0300 以後沒有卡」、check-fr 的新卡 id a1-0099）：內容卡一加課就紅 | 2 | `node tools/scale-check.mjs`（匯出 HEAD、用第 1 課補到 44 課、跑全部測試；任務卡 T-0042 的 D4）、`tests/scale-check.test.ts`（補出來的假課本身過內容檢查） | 91422bf（F-05 的重現：44 課、396 張卡時 6 個測試失敗）；第一次是第 24 條的命令列檔數 | 已下沉 |
