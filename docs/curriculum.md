# 法文自學教室：12 課大綱

對象：零基礎、母語是繁體中文（台灣）的成人；以旅遊和日常生活為主，從發音入門到 CEFR A2。
每課約 20–30 分鐘：會話 → 文法 → 單字（15–20 個新字）→ 練習（選擇、排列、聽力、對話聽力）→ 作業。
課文格式照 `docs/content-format.md`；每課一張內容卡（C-01…C-12），寫完跑 `npm run verify`，再請 `french-reviewer` 審稿。

| 課 | 標題（暫定） | 情境 | 文法重點 | 發音重點 | 新字範例 |
|---|---|---|---|---|---|
| 1 | Bonjour ! | 打招呼、道謝、道別 | tu 和 vous 的分別；Ça va ? | 字尾子音不念；r | bonjour、salut、merci、au revoir、s'il vous plaît |
| 2 | Je m'appelle Willis | 自我介紹：名字、國籍、職業、住哪裡 | 主詞代名詞；être 現在式；國籍與職業的陰陽性（taïwanais／taïwanaise）；否定 ne… pas | é 和 è；字尾 -ais | s'appeler、habiter、Taïwan、ingénieur、étudiant |
| 3 | Au café | 點飲料和點心、問價錢、結帳 | 不定冠詞 un、une、des；Je voudrais…；部分冠詞 du、de la、de l' | 鼻音 an／on／in | café、thé、croissant、l'addition、combien |
| 4 | Ma famille | 介紹家人、年齡、看照片 | avoir 現在式；avoir… ans；所有格 mon、ma、mes（mon amie） | 連音 les‿enfants、ils‿ont | père、mère、frère、sœur、enfant |
| 5 | En ville | 問路、找車站和地鐵站 | Où est… ? Il y a…；à 和 le、les 縮合（au、aux）；aller 現在式；à droite、à gauche、tout droit | ou 和 u（rue、roue） | gare、métro、musée、pharmacie、loin、près |
| 6 | Quelle heure est-il ? | 時間、星期、日期、天氣 | 數字 21–100；Il est… heures；Il fait beau／froid；le lundi（每週一） | 數字的連音與不念（six、dix） | heure、lundi、aujourd'hui、demain、pleuvoir |
| 7 | Ma journée | 一天的作息、喜歡做什麼 | -er 動詞現在式；反身動詞 se lever、se coucher；aimer＋不定詞；頻率副詞 | 動詞字尾 -e、-es、-ent 都不念 | travailler、manger、se lever、souvent、toujours |
| 8 | Au marché | 市場買水果、麵包店、衣服尺寸 | 數量 un kilo de、beaucoup de；指示形容詞 ce、cet、cette、ces；形容詞的陰陽性與位置（une pomme rouge、un petit sac） | 開口和閉口的 o（pomme、gâteau） | pomme、kilo、boulangerie、taille、cher |
| 9 | Les transports | 買車票、搭火車和公車、問班次 | prendre 現在式；en train、à pied；最近的未來 aller＋不定詞 | 鼻音 en 和 in（vent、vin） | billet、train、quai、aller-retour、partir |
| 10 | À l'hôtel | 入住、房間有問題、請求協助 | pouvoir、vouloir 現在式；問句的三種說法（語調、est-ce que、倒裝）；直接受詞 le、la、les | 疑問句的語調 | chambre、clé、réservation、douche、marcher（運作） |
| 11 | Le week-end dernier | 說週末做了什麼、去了哪裡 | 複合過去式：avoir＋過去分詞、être＋過去分詞（aller、arriver、partir）；過去分詞的一致 | é 結尾的過去分詞 | hier、visiter、voir、rester、déjà |
| 12 | Mon prochain voyage | 計畫下一次旅行、表達喜好和建議 | 複習最近的未來；préférer；il faut＋不定詞；比較級 plus… que、moins… que | 綜合複習：連音、省略、鼻音 | vacances、plage、montagne、préférer、il faut |

## 之後的程式卡（配合課程）

- 動詞練習（#/verbs，對應義大利文教室規劃的動詞練習）：être、avoir、aller、faire、-er 動詞現在式，第 11 課後加複合過去式。答案由程式推導，不在內容檔裡逐一寫出變化表。
- 內容檢查加規則：第 4 課起檢查 avoir… ans（不用 être）；第 11 課起檢查 être 當助動詞的過去分詞一致（elle est allée）。
- 數字聽寫：第 3、6 課的數字放進聽寫題庫。

## 已定的做法（2026-12-09，Willis 說「請繼續開發實作」時先照這樣做，要改再說）

- 第 1 課改寫成正式課（不再是範例課）；格式範例另外留在 `content/samples/`。
- 會話人物：Willis（來巴黎讀書的台灣學生）、Léa（他的法國朋友）、Paul（語言交換認識的工程師），加上店員、櫃檯人員。
- 只用法國本土的說法；比利時、瑞士、魁北克的差別之後再考慮。
- 地名、稱呼（Paris、Taïwan、madame、monsieur）單字卡用 expression，不進冠詞練習。

## 進度

- 第 1–3 課：已寫（單字卡 a1-0001～a1-0049）
- 第 4–12 課：還沒寫
