# 內容格式（給內容卡看）

課文和單字卡都是 `content/` 底下的純 JSON，網站照這份格式讀。內容卡只改這兩個檔和 `NEEDS_HUMAN.md`：

- `content/lessons/NNN.json`：第 N 課（三位數，例如 `009.json`）
- `content/vocab/NNN.json`：第 N 課新教的單字卡

範例在 `content/samples/000-sample.json`（課文）與 `content/samples/000-vocab.json`（單字）。每種區塊、每種練習題都有一個例子，也通過全部檢查；它不會出現在課程列表。

交件前一定要跑：

```
node tools/check-fr.mjs content/lessons/009.json content/vocab/009.json
```

結果要是「沒有問題」。格式的機器版在 `tools/content-schema.mjs`，規則表在 `tools/check-fr-rules.mjs`；這份說明、這兩個檔、`src/data/types.ts` 三邊一起改。

> F-01 的內容檢查只有語言中立的規則（格式、簡體字與大陸用語、選項重複、舊 id、新詞、直的撇號、半形標點、空白）。法文的重音、冠詞、省略、? ! : ; 前面的空格由 F-02 加進規則表；在那之前，這些靠 `.claude/agents/french-reviewer.md` 審稿。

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
| `dialog` | `lines`、`title?`、`scene?` | 會話；`scene` 是情境（在哪裡、跟誰）。每一行 `{ who, fr, zh, lemmas, say? }` |
| `examples` | `items`、`title?` | 例句；每一句 `{ fr, zh, lemmas, note?, say? }` |
| `vocab` | `items`、`title?`、`note?` | 這一課的單字；每一個 `{ fr, zh, id?, note? }`，`id` 對到單字卡 |
| `table` | `head`、`rows` | 小表格；每一列和表頭一樣多欄 |
| `drill` | `items`、`title?`、`intro?` | 練習題（下一節）；第 4、8、12 課的單元小測驗也用它 |

`say`：語音要念的文字，和畫面上的不一樣時才填（很少用）。

## 練習題

畫面上的選項順序每次打亂，`answer` 照你寫的順序（從 0 開始）。課文的練習不存作答，每一題第一次作答記一次學習紀錄。

| kind | 欄位 | 說明 |
|---|---|---|
| `choice` | `options`、`answer`、`q?`、`fr?`、`zh?`、`say?`、`why?`、`optionsZh?`、`spellingOptions?`、`lemmas` | 選擇題。`fr` 是題目句，要填的地方寫 `___`；`q` 是中文的題目說明（兩個至少一個）。選項預設是法文；選項是中文時加 `"optionsZh": true`，這時沒有 `fr` 就不用 `lemmas`。考拼寫、選項裡故意有錯的寫法（例如少了重音的 Enchante）時加 `"spellingOptions": true`，選項就不做拼寫檢查 |
| `order` | `zh`、`tiles`、`lemmas`、`also?`、`why?` | 排列句子。`tiles` 照正確順序寫，逗號、句號黏在詞上（`"Merci,"`、`"Léa."`）；? ! 照法文的寫法連同前面的空格黏在詞上（`"Bonjour !"`）。以撇號結尾的詞塊（`"m'"`、`"J'"`）排好後直接接下一個字（`src/lib/text.mjs`）。`also` 是別的也自然的順序 |
| `listen` | `fr`、`options`、`answer`、`lemmas`、`q?`、`why?`、`optionsFr?` | 聽力：念 `fr`（不顯示），選出意思。選項預設是中文；選法文的回答時加 `"optionsFr": true` |
| `talk` | `q`、`lines`、`options`、`answer`、`why?`、`optionsFr?` | 對話聽力：念兩三個人的對話（每一行 `{ who, fr, lemmas, say? }`），回答 `q` |

`why`：答完以後顯示的說明，寫為什麼對、容易錯在哪裡。

## lemmas（原形清單）

每一句法文（會話、例句、練習題）附上這句用到的字的原形，小寫（可以有撇號、空格、連字號：`s'appeler`、`au revoir`、`s'il vous plaît`、`week-end`）：動詞寫不定詞（`appelle` → `s'appeler`、`voudrais` → `vouloir`）、名詞寫單數、形容詞寫陽性單數（`enchantée` → `enchanté`）、冠詞寫 `le`／`un`（`l'` 也寫 `le`）、省略的代名詞寫原形（`j'` → `je`）。
內容檢查會確認每個原形都在「到這一課為止的單字卡」或功能詞清單裡（冠詞、介系詞、人稱代名詞、`et`、`ou`、`mais`、`que`、`ne`、`pas` 等，在 `tools/check-fr-rules.mjs`）。
沒有卡的字會報「新詞沒有單字卡」：在這一課的單字檔加卡片並列進 `meta.words`，或改用學過的字。人名不用列。

## 單字卡

```json
{ "id": "a1-0101", "lemma": "café", "pos": "noun", "gender": "m", "plural": "cafés", "zh": "咖啡；咖啡館",
  "ex": { "fr": "Je voudrais un café.", "zh": "我想要一杯咖啡。" }, "level": "A1", "lesson": 9 }
```

- `id`：接著最後一個號碼往下編（`a1-0101`、`a1-0102`…）。**舊卡的 id 和原形不能改、不能刪**：學習紀錄用 id 記，登記在 `tools/content-ids.json`。要換字就加一張新卡。
- `lemma`：原形。`pos`：`noun`、`verb`、`adjective`、`adverb`、`pronoun`、`preposition`、`conjunction`、`interjection`、`expression`、`number`。
- 名詞一定要寫 `gender`（`m`、`f`、兩性同形 `mf`）和 `plural`（單複數同形就寫一樣的字，例如 `prix`）。卡片上顯示原形和陰陽性標記（m.／f.）；**冠詞不用寫**，法文的冠詞推導（le／la／l'、un／une）由 F-02 加。
- 動詞加 `verb`：`{ "class": "er" | "ir" | "irregular", "aux": "avoir" | "être" | "both", "pp": "過去分詞（不規則才填）", "reflexive": true（代動詞） }`。`er` 是第一組（parler）、`ir` 是第二組（finir 這種，複數有 -iss-），其他（-re、-oir、aller、partir 這種 -ir）寫 `irregular`；代動詞的原形寫 `s'appeler`，助動詞一律 `être`。
- `lesson`：第幾課教的（必填，和檔名一樣；沒寫的話課文用到這個字會被當成沒有卡）；`level`：`A1`、`A2`、`B1`。
- 選填：`ex`（例句 `{ fr, zh, say? }`）、`note`（用法提醒，例如「女生說 enchantée」）、`topic`（主題，例如「打招呼」）、`say`（念法和原形不同時才填）。

## 寫法規則

內容檢查會抓的（`tools/check-fr.mjs`）：

| 規則 | 錯 | 對 |
|---|---|---|
| 直的撇號（彎的 ’ ‘、全形 ＇、ʼ 都報錯） | J’aime、l‘ami、J＇aime、lʼami | J'aime、l'ami |
| 法文用半形標點 | Bonjour，ça va？ | Bonjour, ça va ? |
| 標點後面空一格 | Bonjour !Ça va ? | Bonjour ! Ça va ? |
| 空白 | Merci .、Bonjour  Léa、 Merci | Merci.、Bonjour Léa、Merci |
| 中文用台灣繁體與台灣用語 | 我们、視頻、出租車 | 我們、影片、計程車 |
| 選擇題的選項不重複 | ["un", "une", "un"] | ["un", "une", "des"] |

審稿會抓、F-02 再變成檢查的（現在要自己注意）：

| 規則 | 錯 | 對 |
|---|---|---|
| ? ! : ; 前面空一格，逗號、句號前面不空 | Bonjour! Et vous? | Bonjour ! Et vous ? |
| 省略的字直接接下一個字 | Je m' appelle、le ami | Je m'appelle、l'ami |
| 重音符號不能漏、方向不能錯 | Enchante、tres、voila | Enchanté、très、voilà |
| 說話的人是女生時形容詞跟著變 | （Léa 說）Enchanté ! | （Léa 說）Enchantée ! |

重音一律用組合好的字（é è ê ë à â ç î ï ô û ù œ）。法文句子裡的引號用 « … »，不要用單引號 '…'（會被當成撇號）。
審稿抓到的新錯誤，請開程式卡加進規則表，不要只改內容。
