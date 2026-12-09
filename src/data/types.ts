/**
 * 課文、單字的資料型別。內容本身放在 content/（純 JSON，不能放程式）：
 *   content/lessons/NNN.json  一課一檔：{ "meta": {...}, "sections": [...], "homework": [...] }
 *   content/vocab/NNN.json    那一課的單字卡：{ "items": [...] }
 *   content/samples/          格式範例（000-sample.json、000-vocab.json），不進課程
 * 格式說明在 docs/content-format.md；格式與內容檢查在 tools/content-schema.mjs、tools/check-fr.mjs（三邊一起改）。
 */

/**
 * 課文的迷你標記：
 *   **粗體**
 *   [[Bonjour]]        可點來發音的法文（[[顯示|念法]] 另外指定念法）
 *   [文字](/路徑)       站內連結，例如 [複習單字](/review/all)
 */
export type Inline = string;
/** 法文句子（純文字；重音符號用組合好的字：é è ê ë à â ç î ï ô û ù œ；撇號用直的 '） */
export type FrText = string;

/**
 * 這句用到的字的原形（小寫；動詞寫不定詞、名詞寫單數）：內容檢查用來確認每個字都有單字卡。
 * 同形不同性的字（le livre「書」／la livre「磅」）寫單字卡 id（a1-0123），內容檢查才知道是哪一張、冠詞對不對。
 */
export type Lemmas = string[];

/**
 * 念法標記：‿ 標連音（取代兩個字中間的空格：Les‿amis），{…} 包不發音的字母（parl{ent}）。
 * 把 ‿ 換回空格、拿掉 { } 以後要和 fr 一字不差（tools/check-fr.mjs 的 marks 規則檢查）。
 */
export type Marks = string;

/**
 * 聽寫時也算對的寫法：念法一樣、寫法不同的另一種寫法（Il parle avec Léa. → Ils parlent avec Léa.）。
 * 會話與例句會出在聽寫（#/dictation）；il／elle、ils／elles 接念法一樣的 -er 動詞變化時一定要寫（tools/check-fr-rules.mjs 的 dictation-accept）。
 */
export type Accept = FrText[];

export interface Example {
  fr: FrText;
  zh: string;
  /** 語音要念的文字：和 fr 不同時才填（縮寫與符號：M. Dupont → Monsieur Dupont、14 h 30 → quatorze heures trente） */
  say?: string;
  /** 念法標記（選填） */
  marks?: Marks;
  /** 聽寫時也算對的寫法（選填） */
  accept?: Accept;
  note?: Inline;
  lemmas: Lemmas;
}

export interface DialogLine {
  /** 說話的人 */
  who: string;
  fr: FrText;
  zh: string;
  say?: string;
  marks?: Marks;
  accept?: Accept;
  lemmas: Lemmas;
}

/**
 * 課文的練習題。答完馬上看對錯和說明；課文的練習不存作答，每一題第一次作答記一次學習紀錄。
 *   choice  選擇題：fr 是題目句（要填的地方寫 ___）、q 是中文的題目說明（至少要有一個）；選項預設是法文，
 *           optionsZh 時是中文；spellingOptions：考拼寫，選項裡故意有錯的寫法（內容檢查不檢查選項）。
 *           answer 是正確選項的編號（從 0 開始，畫面上的順序每次打亂）
 *   order   排列句子：tiles 照正確的順序寫；also 是別的也自然的順序
 *   listen  聽力：念 fr（不顯示），選出意思；選項預設是中文，optionsFr 時是法文（怎麼回答）
 *   talk    對話聽力（單元小測驗）：念兩三個人的對話，回答 q
 */
export type DrillItem =
  | { kind: 'choice'; q?: Inline; fr?: FrText; zh?: string; say?: string; options: string[]; optionsZh?: boolean; spellingOptions?: boolean; answer: number; why?: Inline; lemmas?: Lemmas }
  | { kind: 'order'; zh: string; tiles: FrText[]; also?: FrText[][]; why?: Inline; lemmas: Lemmas }
  | { kind: 'listen'; fr: FrText; say?: string; q?: Inline; options: string[]; optionsFr?: boolean; answer: number; why?: Inline; lemmas: Lemmas }
  | { kind: 'talk'; q: Inline; lines: { who: string; fr: FrText; say?: string; lemmas: Lemmas }[]; options: string[]; optionsFr?: boolean; answer: number; why?: Inline };

/** 課文裡的單字區塊（id 對到單字卡，課程頁可以直接用單字卡練這一課的字） */
export interface LessonWord {
  id?: string;
  fr: FrText;
  zh: string;
  note?: Inline;
}

export type LessonBlock =
  /** 一段說明文字 */
  | { type: 'p'; text: Inline }
  /** 提醒框：label 是印章文字，例如「注意」「發音」 */
  | { type: 'callout'; label: string; items: Inline[] }
  /** 會話：scene 是情境說明 */
  | { type: 'dialog'; title?: string; scene?: Inline; lines: DialogLine[] }
  /** 例句 */
  | { type: 'examples'; title?: string; items: Example[] }
  /** 這一課的單字 */
  | { type: 'vocab'; title?: string; items: LessonWord[]; note?: Inline }
  /** 小表格 */
  | { type: 'table'; head: string[]; rows: Inline[][] }
  /** 練習題（第 4、8、12 課的單元小測驗也用這種區塊） */
  | { type: 'drill'; title?: string; intro?: Inline; items: DrillItem[] };

export interface LessonSection {
  id: string;
  title: string;
  blocks: LessonBlock[];
}

/** 作業：一段說明；寫句子的作業可以附參考答案和自我檢查（寫完再打開對照） */
export type HomeworkItem = Inline | { text: Inline; answers?: FrText[]; check?: Inline[] };

/** 一課的摘要：列表頁、首頁只需要這些（content/lessons/NNN.json 的 meta） */
export interface LessonMeta {
  id: number;
  /** 單元代號，例如「入門」「A1-1」 */
  unit: string;
  /** 短標題，例如「Bonjour !」 */
  title: string;
  /** 頁面大標 */
  headline: string;
  /** 導言 */
  summary: string;
  minutes: number;
  /** 學完能做到的事 */
  goals: Inline[];
  /** 這一課的文法重點（短的名稱） */
  grammar: string[];
  /** 這一課的單字卡 id */
  words: string[];
  /** 範例課（骨架用；正式內容由內容卡取代） */
  sample?: boolean;
}

export interface Lesson extends LessonMeta {
  sections: LessonSection[];
  homework: HomeworkItem[];
}

/* ---------------- 單字 ---------------- */

export type Pos =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'pronoun'
  | 'preposition'
  | 'conjunction'
  | 'interjection'
  | 'expression'
  | 'number';

/** 名詞的陰陽性：m 陽性、f 陰性（陰陽同形的人寫 m，fem 寫同一個字：un élève、une élève） */
export type Gender = 'm' | 'f';

export interface VerbInfo {
  /** 變化類別：-er（第一組）、-ir（第二組，finir 那種）、不規則（第三組，含 -re、aller） */
  class: 'er' | 'ir' | 'irregular';
  /** 複合過去式（passé composé）的助動詞 */
  aux: 'avoir' | 'être' | 'both';
  /** 過去分詞（不規則時填） */
  pp?: string;
  /** 代動詞（s'appeler、se lever）：原形寫 s'appeler，助動詞一律 être */
  reflexive?: boolean;
}

export interface VocabItem {
  /** 全部牌組唯一，例如 a1-0001；只增不改（複習紀錄用 id 記） */
  id: string;
  /** 原形：名詞單數、形容詞陽性單數、動詞不定詞 */
  lemma: string;
  pos: Pos;
  /** 名詞一定要寫 */
  gender?: Gender;
  /**
   * 推導不了的複數才寫（œil → yeux、monsieur → messieurs）；照規則推導得出來的（café → cafés、gâteau → gâteaux、journal → journaux）
   * 由 src/lib/french.mjs 的 pluralOf 推導；名詞片語、有連字號的複合名詞、IRREGULAR_PLURALS 列的字一定要寫（grand-mère → grands-mères）
   */
  plural?: string;
  /** 只有複數的字（les gens、les toilettes、les vacances、les lunettes、les États-Unis）：原形寫複數，冠詞是 les、des */
  number?: 'pl';
  /** 人的陰性形（étudiant → étudiante；陰陽同形 élève → élève）：寫在陽性的卡上 */
  fem?: string;
  /** h aspiré：前面不省略、不連音（le héros、la honte）。src/data/french-elision.json 列過的字一定要寫 true */
  h_aspire?: boolean;
  /**
   * 專有名詞：國名、城市（France、Taïwan、Paris、États-Unis）與當成名字用的語言名（français、anglais）。
   * 冠詞練習不出、單字卡背面不加推導的冠詞（國名的冠詞與 en、au、aux 之後的課另外教）。大寫開頭的名詞、語言名一定要寫
   */
  proper?: true;
  /** 不可數的名詞（farine、argent、musique、santé）：冠詞練習只出定冠詞與 à／de 的縮合，不出 un、une、des、複數與看字尾猜陰陽性 */
  count?: 'mass';
  /** 動詞（變化表等欄位由 F-03 加） */
  verb?: VerbInfo;
  /** 繁體中文意思（台灣用語） */
  zh: string;
  ex?: { fr: FrText; zh: string; say?: string };
  note?: string;
  topic?: string;
  level?: 'A1' | 'A2' | 'B1';
  /** 第幾課教的 */
  lesson?: number;
  /** 語音要念的文字（很少用） */
  say?: string;
}

export interface DeckMeta {
  id: string;
  title: string;
  description: string;
  count: number;
}

export interface Deck extends DeckMeta {
  items: VocabItem[];
}
