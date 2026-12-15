# 內容格式（給內容卡看）

課文和單字卡都是 `content/` 底下的純 JSON，網站照這份格式讀。內容卡只改這兩個檔和 `NEEDS_HUMAN.md`：

- `content/lessons/NNN.json`：第 N 課（三位數，例如 `009.json`）
- `content/vocab/NNN.json`：第 N 課新教的單字卡

範例在 `content/samples/000-sample.json`（課文）與 `content/samples/000-vocab.json`（單字）。每種區塊、每種練習題都有一個例子，也通過全部檢查；它不會出現在課程列表。

交件前一定要跑：

```
node tools/check-fr.mjs content/lessons/009.json content/vocab/009.json
```

結果要是「沒有問題」。只給檔名時只讀、只檢查這幾個檔（單字檔全部照讀，當課文的背景），課很多時也很快。格式的機器版在 `tools/content-schema.mjs`，規則表在 `tools/check-fr-rules.mjs`；這份說明、這兩個檔、`src/data/types.ts` 三邊一起改。

> 內容檢查有語言中立的規則（格式、簡體字與大陸用語、選項重複、舊 id、新詞、直的撇號、半形標點、空白），加上 F-02 的法文規則（省略、縮合、母音前的變形、冠詞與陰陽性、否定後的 de、重音與拼字、倒裝、數字、大小寫、標點的空格、念法標記、縮寫要有 say）與 F-04 的聽寫題念法一樣的寫法要有 accept，見最後的「寫法規則」。規則抓不到的（自然度、文法、中文翻譯）照樣靠 `.claude/agents/french-reviewer.md` 審稿。

## 一課

```json
{
  "meta": { "id": 9, "unit": "A1-2", "title": "Au café", "headline": "在咖啡館點東西", "summary": "…", "minutes": 20,
            "goals": ["用 [[Je voudrais un café]] 點東西"], "grammar": ["-er 動詞現在式"], "words": ["a1-0101", "a1-0102"] },
  "sections": [ { "id": "dialogue", "title": "會話", "blocks": [ … ] } ],
  "homework": [ "把會話念三遍。", { "text": "用法文寫：「我想要一杯咖啡。」", "answers": ["Je voudrais un café."], "check": ["…"] } ]
}
```

- `meta.id` 和檔名一樣；`title` 是法文的短標題（例如 `Bonjour !`），`headline`、`summary` 是中文。`meta.sample: true` 只給範例課用。
- `meta.words`：這一課新教的單字卡 id（要在 `content/vocab/NNN.json` 裡，課次寫同一課）。
- `sections[].id` 用小寫英文、數字、連字號，會變成網址的段落。
- 中文欄位可以用迷你標記：`**粗體**`、`[[Bonjour]]`（可以點來聽的法文；`[[顯示|念法]]` 另外指定念法）、
  `{{un table}}`（說明常見的錯誤寫法：畫刪除線、念不出來、內容檢查不檢查）、`[文字](/review/all)`。
  `[[ ]]` 裡的法文也會做排版與拼寫檢查。

## 區塊

| type | 欄位 | 說明 |
|---|---|---|
| `p` | `text` | 一段說明 |
| `callout` | `label`、`items` | 提醒框；`label` 是印章上的字（例如「注意」「發音」） |
| `dialog` | `lines`、`title?`、`scene?` | 會話；`scene` 是情境（在哪裡、跟誰）。每一行 `{ who, fr, zh, lemmas, say?, marks?, accept? }` |
| `examples` | `items`、`title?` | 例句；每一句 `{ fr, zh, lemmas, note?, say?, marks?, accept? }` |
| `vocab` | `items`、`title?`、`note?` | 這一課的單字；每一個 `{ fr, zh, id?, note? }`，`id` 對到單字卡 |
| `table` | `head`、`rows` | 小表格；每一列和表頭一樣多欄 |
| `drill` | `items`、`title?`、`intro?` | 練習題（下一節）；第 4、8、12 課的單元小測驗也用它 |

`say`：給語音引擎念的文字，和畫面上的不一樣時才填。縮寫與符號（`M.`、`Mme`、`Mlle`、`1er`、`1re`、`2e`、`€`、`%`、`14 h 30`）語音引擎念不好，一定要填：
`{ "fr": "M. Martin prend un café.", "say": "Monsieur Martin prend un café." }`、`{ "fr": "Il est 8 h.", "say": "Il est huit heures." }`。
`say` 本身寫念的樣子，不能再有縮寫。會念、但沒有 `say` 可以寫的地方（單字區塊、排列題）不要用縮寫；中文欄位裡的 `[[M. Martin|monsieur Martin]]` 用 `|` 後面寫念法。
網站念的時候也會把這些縮寫換成念法（`src/lib/say.mjs`：M. → Monsieur、14 h 30 → quatorze heures trente、2,50 € → deux euros cinquante），但內容照樣要寫 `say`：審稿看得到念法，換不好的（人名、少見的縮寫）也由 `say` 決定。想知道一句實際念成什麼：`npm run fra -- say 'M. Dupont arrive à 14 h 30.'`（這一句在課文裡有 `say` 就印 `say`）。

`accept`（只有會話與例句）：聽寫時也算對的寫法，念法一樣、寫法不同的另一種寫法。會話與例句會出在聽寫（`#/dictation`：不超過 60 個字母、沒有數字與縮寫的句子），
聽的人只聽得到聲音，分不出 il parle 和 ils parlent、Enchanté 和 Enchantée。這種句子把另一種寫法寫在 `accept`：
`{ "fr": "Elle parle avec le serveur.", "accept": ["Elles parlent avec le serveur."] }`、`{ "fr": "Enchantée !", "accept": ["Enchanté !"] }`。
主詞 il／elle 或 ils／elles 接念法一樣的 -er 動詞變化（parle／parlent、aime／aiment、s'appelle／s'appellent；現在式、未完成過去式、條件式；倒裝的 s'appelle-t-il／s'appellent-ils 也算）時**一定要寫**一句每一處都換成另一個數的寫法（內容檢查的 dictation-accept 會擋，訊息寫出要加的那一句）。
主詞和動詞換了就算數，後面要配合的字一起改成對的法文：`{ "fr": "Elle semble fatiguée.", "accept": ["Elles semblent fatiguées."] }`。一句有兩處（Il parle et elle chante.）時寫全部都換的那一句，只換一處的寫法聽寫會自動算對。
主詞後面緊接母音或 h muet 開頭的字時 ils、elles 會連音（ils‿aiment、ils‿habitent），念法不一樣，不用寫；Ils‿ont、Ils sont 這種不是 -er 動詞的、il neige、il gèle 這種天氣的也不用（geler 只有主詞是 il 才當天氣：Elle gèle.「她冷得要命」、Ils gèlent. 照樣要寫）。
內容檢查看這一句 `lemmas` 對到的動詞卡；`lemmas` 漏寫動詞時，照樣用這一課看得到的全部 -er 動詞卡判斷（不會因為少寫一個 lemma 就放過）。
非人稱的 il（Il reste des places ?、Il manque un euro.）沒有複數的寫法：寫 `"accept": []`，表示聽寫只收這一種（內容檢查就不報）；不要拿它來躲真的念法一樣的句子。和 `fr` 一樣的寫法不要放進 `accept`。
-er 以外的動詞（il voit／ils voient）、陰陽性只差不發音的 e（Enchanté／Enchantée）念法也一樣，內容檢查不擋，要自己加 `accept`（審稿會看）。

`marks`（只有會話與例句）：念法標記。`‿` 標連音，寫在兩個字中間、取代空格；`{…}` 包不發音的字母。
`{ "fr": "Les amis parlent.", "marks": "Les‿amis parl{ent}." }`：把 `‿` 換回空格、拿掉 `{ }` 以後要和 `fr` 一字不差。
`‿` 只標真的連音（前一個字字尾不發音的子音念到下一個字：les‿amis、vous‿êtes、ils‿ont、les‿hôtels）：`et` 後面、h aspiré 前面（les haricots）、子音開頭的字前面、以母音結尾的字後面都不能寫 `‿`。`{…}` 只包真的不發音的字母（les harico{ts}：s、t 都不念）。
畫面上暫時不顯示 marks（之後的發音卡用），所以 `note` 這些說明**不要提 `‿`、`{ }`**，直接說念法：「monsieur 的 r 不念，mon 念 [mə]」「vous appelez 要連音，s 念成 z：[vuzaple]」。

## 練習題

畫面上的選項順序每次打亂，`answer` 照你寫的順序（從 0 開始）。課文的練習不存作答，每一題第一次作答記一次學習紀錄。

| kind | 欄位 | 說明 |
|---|---|---|
| `choice` | `options`、`answer`、`q?`、`fr?`、`zh?`、`say?`、`why?`、`optionsZh?`、`spellingOptions?`、`lemmas` | 選擇題。`fr` 是題目句，要填的地方寫 `___`；`q` 是中文的題目說明（兩個至少一個）。選項預設是法文；選項是中文時加 `"optionsZh": true`，這時沒有 `fr` 就不用 `lemmas`。考拼寫、選項裡故意有錯的寫法（例如少了重音的 Enchante）時加 `"spellingOptions": true`，選項就不做拼寫檢查 |
| `order` | `zh`、`tiles`、`lemmas`、`also?`、`why?` | 排列句子。`tiles` 照正確順序寫，逗號、句號黏在詞上（`"Merci,"`、`"Léa."`）；? ! 照法文的寫法連同前面的空格黏在詞上（`"Bonjour !"`）。以撇號結尾的詞塊（`"m'"`、`"J'"`）排好後直接接下一個字（`src/lib/text.mjs`）。`also` 是別的也自然的順序 |
| `listen` | `fr`、`options`、`answer`、`lemmas`、`q?`、`say?`、`why?`、`optionsFr?` | 聽力：念 `fr`（不顯示），選出意思。選項預設是中文；選法文的回答時加 `"optionsFr": true` |
| `talk` | `q`、`lines`、`options`、`answer`、`why?`、`optionsFr?` | 對話聽力：念兩三個人的對話（每一行 `{ who, fr, lemmas, say? }`），回答 `q` |

`why`：答完以後顯示的說明，寫為什麼對、容易錯在哪裡。

## lemmas（原形清單）

每一句法文（會話、例句、練習題）附上這句用到的字的原形，小寫（可以有撇號、空格、連字號：`s'appeler`、`au revoir`、`s'il vous plaît`、`week-end`）：動詞寫不定詞（`appelle` → `s'appeler`、`voudrais` → `vouloir`；現在式、複合過去式、近未來、剛剛過去也可以照句子寫變化形，見下面）、名詞寫單數（人的陰性形寫陽性的原形：`étudiante` → `étudiant`、`amie` → `ami`；只有複數的字照卡片寫 `toilettes`）、形容詞寫陽性單數（`enchantée` → `enchanté`）、冠詞寫 `le`／`un`（`l'` 也寫 `le`）、省略的代名詞寫原形（`j'` → `je`）、指示形容詞與所有格寫 `ce`、`mon`。
內容檢查會確認每個原形都在「到這一課為止的單字卡」或功能詞清單裡（冠詞、介系詞、人稱代名詞、`ce`、`mon` 這類限定詞、`et`、`ou`、`mais`、`que`、`ne`、`pas` 等，在 `tools/check-fr-rules.mjs`）。
內容檢查也用 lemmas 找到這一句的名詞是哪一張卡，檢查冠詞的陰陽性（`une café` 報錯）。**同形不同性的字**（`le livre` 書／`la livre` 磅）是兩張卡，lemmas 寫卡片 id 指明是哪一張：`"lemmas": ["je", "vouloir", "un", "a1-0123"]`；只寫 `livre` 會報「要寫卡片 id」。
動詞寫變化形時，內容檢查用 `src/lib/verbs.mjs` 還原：`suis` → `être`、`ai mangé` → `avoir`＋`manger`、`vais manger` → `aller`＋`manger`，還原出來的每一個原形都要有卡。和名詞、形容詞同形的（`porte`、`lit`、`ouvert`），這一句裡看不出是動詞就照樣報，改寫原形就好；其他時態（`voudrais`、`était`）一律寫原形。
沒有卡的字會報「新詞沒有單字卡」：在這一課的單字檔加卡片並列進 `meta.words`，或改用學過的字。人名不用列。

## 單字卡

```json
{ "id": "a1-0101", "lemma": "café", "pos": "noun", "gender": "m", "zh": "咖啡；咖啡館",
  "ex": { "fr": "Je voudrais un café.", "zh": "我想要一杯咖啡。" }, "level": "A1", "lesson": 9 }
{ "id": "a1-0102", "lemma": "eau", "pos": "noun", "gender": "f", "zh": "水", "level": "A1", "lesson": 9 }
{ "id": "a1-0103", "lemma": "étudiant", "pos": "noun", "gender": "m", "fem": "étudiante", "zh": "大學生", "level": "A1", "lesson": 9 }
{ "id": "a1-0104", "lemma": "héros", "pos": "noun", "gender": "m", "fem": "héroïne", "h_aspire": true, "zh": "英雄；主角", "level": "A1", "lesson": 9 }
{ "id": "a1-0105", "lemma": "œil", "pos": "noun", "gender": "m", "plural": "yeux", "zh": "眼睛", "level": "A1", "lesson": 9 }
{ "id": "a1-0106", "lemma": "toilettes", "pos": "noun", "gender": "f", "number": "pl", "zh": "廁所", "level": "A1", "lesson": 9 }
{ "id": "a1-0107", "lemma": "France", "pos": "noun", "gender": "f", "proper": true, "zh": "法國", "level": "A1", "lesson": 9 }
{ "id": "a1-0108", "lemma": "farine", "pos": "noun", "gender": "f", "count": "mass", "zh": "麵粉", "level": "A1", "lesson": 9 }
```

- 動詞的變化表等欄位由 F-03 加（現在只有下面的 `verb`）。
- `id`：接著最後一個號碼往下編（`a1-0101`、`a1-0102`…）。**舊卡的 id 和原形不能改、不能刪**：學習紀錄用 id 記，登記在 `tools/content-ids.json`。要換字就加一張新卡。
- `lemma`：原形。`pos`：`noun`、`verb`、`adjective`、`adverb`、`pronoun`、`preposition`、`conjunction`、`interjection`、`expression`、`number`。
- 名詞一定要寫 `gender`（`m` 或 `f`）。**冠詞不用寫**：單字卡背面與單字牌組由 `src/lib/french.mjs` 推導（le café、l'eau、la plage、le héros、l'hypermarché、le haricot vert），稱呼（monsieur、madame）與專有名詞（`proper`，見下面）不加冠詞。
- 名詞卡也會出現在冠詞練習（`#/articles`）：定冠詞、不定冠詞、à／de 的縮合、看字尾猜陰陽性的題目照卡上的 `gender`、`plural`、`number`、`h_aspire`、`proper`、`count` 推導，所以陰陽性寫錯，練習的答案也跟著錯。沒寫 `proper`、`count` 的名詞當成可數的普通名詞（出 un、une、des 與複數），下面兩種**一定要寫**，不然練習會出錯的題目：
  - `"proper": true`：專有名詞，國名、城市（France、Italie、Taïwan、Paris、les États-Unis）與當成語言名字用的語言名（le français、l'anglais：Je parle français 常不加冠詞，un français 是錯的，「一個法國人」是大寫的 un Français）。冠詞練習不出這些字（不會出 des États-Unis、à la France、à l'Italie、le Taïwan、un français；國名前面的冠詞與 en、au、aux 之後的課另外教），單字卡背面與單字牌組也不加推導的冠詞（Taïwan 沒有冠詞）。大寫開頭的名詞與語言名（français、anglais、chinois、japonais…：`src/lib/french.mjs` 的 LANGUAGE_NAMES）沒寫會報錯；只寫 `true`，不是專有名詞就不寫。
  - `"count": "mass"`：不可數的名詞（la farine、l'argent、la musique、la santé、l'eau）。冠詞練習只出定冠詞（la farine、la santé）與 à／de 的縮合（à la santé），不出 un、une、des、複數與看字尾猜陰陽性（不會出 une farine、les farines、une musique、une santé）。可數的名詞不寫；只寫 `"mass"`，只有複數的字（`number: "pl"`）、人（有 `fem` 的卡）、專有名詞也不寫。
  部分冠詞（de la farine）與否定後的 de（pas de farine）的題目要看意思（能不能說「一些」、用哪個句子：Il y a de la santé 不自然），只出程式卡維護的 `src/data/article-nouns.json` 標了 partitive、neg 的字；單字卡和名詞表是同一個字、同一個陰陽性時照名詞表出題（farine：la farine、de la farine、pas de farine）。不定冠詞題的中文量詞（一本書、一杯咖啡）也在名詞表；單字卡的名詞沒有量詞，提示寫「單數、複數」。
- `plural`：**推導不了的才寫**。程式照法文規則推導（`src/lib/french.mjs` 的 regularPlural）：
  - 結尾是 s、x、z 的不變（prix、choix、nez）；
  - -eau、-au、-eu、-œu 加 x（gâteaux、tuyaux、jeux、vœux），pneu、bleu、landau 加 s；
  - -al 變 -aux（journaux、chevaux），bal、carnaval、festival、chacal、récital、régal 加 s；
  - -ail 加 s（détails），travail、vitrail、corail、émail、bail、soupirail、vantail 變 -aux；
  - -ou 加 s（trous），bijou、caillou、chou、genou、hibou、joujou、pou 加 x；其他加 s（cafés）。

  推導得出來的寫了會報錯（「不用寫」）。推導不了的一定要寫：
  - 不規則的：清單在 `src/lib/french.mjs` 的 IRREGULAR_PLURALS（œil → yeux、ciel → cieux、aïeul → aïeux、bonhomme → bonshommes、gentilhomme → gentilshommes、monsieur → messieurs、madame → mesdames、mademoiselle → mesdemoiselles、monseigneur → messeigneurs）。沒寫、或寫的不是清單裡的複數（œils）會報錯，訊息寫出正確的複數；網站推導時也照這份清單，不會自己加 s。意思不同時另一個複數也收：ciel → ciels（畫裡的天空、天氣：des ciels gris）、aïeul → aïeuls（祖父母）。清單要加字開程式卡。
  - 上面例外清單以外的例外（narval → narvals）：內容檢查不知道，漏寫時網站照規則推成 narvaux，審稿要看。
  - 名詞片語（pomme de terre → pommes de terre）、有連字號的複合名詞（grand-mère → grands-mères、après-midi → après-midi）：沒寫會報錯。
- `number`：只有複數的字（les gens、les toilettes、les vacances、les lunettes、les États-Unis）寫 `"number": "pl"`，`lemma` 寫複數、不寫 `plural`；卡片顯示 les toilettes（不定冠詞是 des）。一般的名詞不寫 `number`。
- `fem`：人的陰性形，**寫在陽性的卡上，一個字一張卡**（étudiant → étudiante、serveur → serveuse、ami → amie），不要另外做一張陰性的卡；句子的 lemmas 也寫陽性的原形（`étudiante` → `étudiant`）。陰陽同形的人（un élève、une élève、un enfant、une enfant、touriste）寫 `"gender": "m"`、`fem` 寫同一個字，畫面顯示「m./f. 陰陽同形」。卡片背面顯示「un étudiant／une étudiante」。
- `h_aspire`：h 開頭、前面不省略也不連音的字寫 `true`（le héros、la honte、les haricots、je hurle）。`src/data/french-elision.json` 列過的字一定要寫（h aspiré 的 -er 動詞寫原形 hurler、humer 就好，je hume、ils hurlent 這些變化形由程式推導）；清單沒有的 h aspiré 字，寫在卡上也算（冠詞推導與內容檢查都看）。`h_aspire` 只算原形：陰性形自己判斷（héros 是 h aspiré，fem 的 héroïne 是 h muet：l'héroïne）。hôtel、heure、hygiène 這類 h muet 不寫。名詞片語看第一個字（haricot vert：le haricot vert）。
- 動詞加 `verb`：`{ "class": "er" | "ir" | "irregular", "aux": "avoir" | "être" | "both", "pp": "過去分詞（不規則才填）", "reflexive": true（代動詞） }`。`er` 是第一組（parler）、`ir` 是第二組（finir 這種，複數有 -iss-），其他（-re、-oir、aller、partir 這種 -ir）寫 `irregular`；代動詞的原形寫 `s'appeler`，助動詞一律 `être`。
- `lesson`：第幾課教的（必填，和檔名一樣；沒寫的話課文用到這個字會被當成沒有卡）；`level`：`A1`、`A2`、`B1`。
- 選填：`ex`（例句 `{ fr, zh, say? }`）、`note`（用法提醒，例如「女生說 enchantée」）、`topic`（主題，例如「打招呼」）、`say`（念法和原形不同時才填）。

### 畫面上的說明寫給學習者看

單字卡的 `lemma`、`zh`、`note`、`topic`、`plural`、`fem`、例句（`ex`），和課文的中文、說明（`note`、`why`、`q`、`text`…）都會照字面出現在畫面上：寫意思、用法、念法、常見的錯，**不寫給作者的格式說明**（「不用寫 plural」「number: "pl"」「lemmas 寫卡片 id」「加 say」「gender、fem」），也不提畫面看不到的 `‿`、`{ }`。單字卡沒有迷你標記：`{{ }}`、`[[ ]]`、`**` 都會原樣出現；課文只有說明類的欄位（`text`、`note`、`why`、`q`、提醒框、表格、作業）可以用迷你標記。`tests/content.test.ts` 會擋 `‿`、`{ }` 與這些欄位名稱。

範例單字（`content/samples/000-vocab.json`）在示範下面這些寫法；給作者看的說明寫在這裡，不寫在卡片上：
- `eau`：複數 eaux 由程式推導（-eau 加 x），卡上不寫 `plural`；不可數，寫 `"count": "mass"`（冠詞練習不出 une eau）。
- `France`：國名，寫 `"proper": true`（冠詞練習不出，背面不加推導的冠詞）。
- `œil`：複數 yeux 推導不出來（IRREGULAR_PLURALS），卡上一定要寫 `"plural": "yeux"`。
- `toilettes`：只有複數，寫 `"number": "pl"`，`lemma` 寫複數。
- `livre`：同形不同性，書（sample-0028）和磅（sample-0029）是兩張卡；句子的 `lemmas` 寫卡片 id。
- `héros`：h aspiré，寫 `"h_aspire": true`（héroïne 是 h muet，不算）。
- `serveur`、`ami`、`étudiant`：人的陰性形寫在同一張卡的 `fem`；`élève` 陰陽同形，`fem` 寫同一個字。
- `heure` 與範例課的 `M. Martin prend un café.`、`Il est 8 h.`：縮寫、時間要寫 `say`（Monsieur Martin…、Il est huit heures.）。

## 寫法規則

內容檢查會抓的（`tools/check-fr.mjs`；規則表 `tools/check-fr-rules.mjs`，冠詞與省略的判斷和網站共用 `src/lib/french.mjs`）：

| 規則 | 錯 | 對 |
|---|---|---|
| 直的撇號（彎的 ’ ‘、全形 ＇、ʼ 都報錯） | J’aime、l‘ami、J＇aime、lʼami | J'aime、l'ami |
| 法文用半形標點 | Bonjour，ça va？ | Bonjour, ça va ? |
| 標點後面空一格 | Bonjour !Ça va ? | Bonjour ! Ça va ? |
| 空白 | Merci .、Bonjour  Léa、 Merci | Merci.、Bonjour Léa、Merci |
| 中文用台灣繁體與台灣用語 | 我们、視頻、出租車 | 我們、影片、計程車 |
| 選擇題的選項不重複 | ["un", "une", "un"] | ["un", "une", "des"] |
| 省略（elision）：看緊接的下一個字，母音或 h muet 開頭就省略（h＋y 也是） | le ami、je ai、de eau、que il、si il、ce est、Je m' appelle、l'haricot、le hypermarché、j'hume、à le hôtel | l'ami、j'ai、d'eau、qu'il、s'il、c'est、Je m'appelle、le haricot、l'hypermarché、je hume、à l'hôtel；le héros、le onze、le yaourt、la honte、l'héroïne |
| 縮合（contraction）：先省略再縮合；大寫開頭的地名複數用 aux／des，陰性或母音開頭的國名用 en／d' | à le cinéma、à les enfants、de le professeur、au aéroport、du argent、au États-Unis、au Italie、du Italie | au cinéma、aux enfants、du professeur、à l'aéroport、de l'argent、aux États-Unis、en Italie、d'Italie；Je suis content de le voir（le 是代名詞）、au Havre（h aspiré） |
| 母音前的變形（vowel-form）：bel、nouvel、vieil 只用在名詞前面 | ma amie、ce homme、un beau ami、cet garçon、ce après-midi、une bel table | mon amie、cet homme、un bel ami、ce garçon、cet après-midi、une belle table；ma honte、ce héros、Le nouveau arrive.（nouveau 是名詞） |
| 冠詞與陰陽性（article-gender）：看 lemmas 對到的卡 | une café、le table、la livre（書的卡）、cet table | un café、la table、la livre（磅的卡 id）、cette table |
| 否定後的 de（negation-de）：建議的寫法連下一個字一起給 | Je n'ai pas un chat、Je ne mange pas du pain、Je n'ai pas un ami、Pourquoi tu ne manges pas de la viande ? | Je n'ai pas de chat、pas de pain、pas d'ami；Ce n'est pas du pain、Je ne viens pas du Japon、Pas du tout、…, mais un chien、Je ne bois pas de lait；強調（pas un seul euro、Il n'y a pas un chat、Je n'ai pas une minute）；客氣的請求只放行 Vous n'avez pas／Tu n'as pas／Vous n'auriez pas 開頭的問句 |
| 重音與拼字（accent）；本站統一用傳統拼法（1990 新拼法也對） | ca va、tres、voila、garcon、soeur、mangons、a bientot、Merci, a demain !、Merci, a demain matin !、Ou est、plait、connaitre、boite、gout、maitre | ça va、très、voilà、garçon、sœur、mangeons、à bientôt、à demain、à demain matin、Où est、plaît、connaître、boîte、goût、maître；Il boite（boiter）、Marie, ma sœur, a ce soir un rendez-vous（a 是動詞）；「還是」寫 Ou bien est-ce que… |
| 倒裝的 -t-（inversion） | Parle-il、A-elle、Va-on、a-t'il | Parle-t-il、A-t-elle、Va-t-on；Prend-il、Peut-il |
| 數字（number） | quatre-vingt euros、deux cent personnes、deux milles | quatre-vingts euros、deux cents personnes、deux mille；quatre-vingt-un、deux cent un、page quatre-vingt、deux cent mille、trois milles marins |
| 大小寫（capital） | Je travaille Lundi、en Janvier、il parle Français、J'apprends l'Anglais | lundi、janvier、il parle français、l'anglais；句首的 Lundi、引語開頭（Il dit : « Lundi, … »）、les Français（人）、le 14 Juillet、街名（place du 14-Juillet） |
| 標點的空格（punct-fr） | Ça va?、Attention: …、«Bonjour» | Ça va ?、Attention : …、« Bonjour »；14 h 30、網址不報 |
| 念法標記（marks） | Les‿amis parl{ent}（少了句號）、et‿un、les‿haricots、les‿livres | Les‿amis parl{ent}.、vous‿êtes、ils‿ont、les‿hôtels |
| 縮寫與符號要有 say（say-needed） | M. Martin…（沒有 say） | M. Martin…＋ say: Monsieur Martin… |
| 聽寫題念法一樣的寫法要有 accept（dictation-accept）：會話與例句裡 il／elle、ils／elles 接念法一樣的 -er 動詞變化（倒裝也算） | Il parle avec le serveur.（沒有 accept，或 accept 寫成 Elles parlent…）、Comment s'appelle-t-il ? | ＋ accept: Ils parlent avec le serveur.、Comment s'appellent-ils ?；Elle aime le café、Ils ont un café、Ils sont ici、Il neige、Il gèle、Il est 8 h.（有數字，不出聽寫）不用寫；Elle gèle. 要寫；非人稱的 Il reste des places ? 寫 accept: [] |

`? ! : ;` 前面在內容裡寫一般的空格；網站顯示時會換成不換行空格（? ! ; 前是窄的 U+202F，: 前與 « » 內側是 U+00A0），比對、判分、語音照樣用原文。內容裡直接寫不換行空格反而會報錯。

重音一律用組合好的字（é è ê ë à â ç î ï ô û ù œ）。法文句子裡的引號用 « … »，不要用單引號 '…'（會被當成撇號）。
考拼寫、選項裡故意有錯的寫法時加 `"spellingOptions": true`；說明裡的錯誤寫法用 `{{ }}` 標起來，這兩種都不檢查。
內容檢查誤報時，先把那一句加進 `tests/check-fr-corpus.test.ts`（正確句語料）再開程式卡改規則；審稿抓到的新錯誤，也開程式卡加進規則表，不要只改內容。
