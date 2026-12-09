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
 *   [[Salut]]           可點來發音的法文
 *   [文字](/路徑)       站內連結，例如 [複習單字](/review/all)
 */
export type Inline = string;
/** 法文句子（純文字；重音符號用組合好的字：é è ê à â ù û î ï ô ç） */
export type FrText = string;

/** 這句用到的字的原形（小寫；動詞寫不定詞、名詞寫單數）：內容檢查用來確認每個字都有單字卡 */
export type Lemmas = string[];

export interface Example {
  fr: FrText;
  zh: string;
  /** 語音要念的文字：和 fr 不同時才填 */
  say?: string;
  note?: Inline;
  lemmas: Lemmas;
}

export interface DialogLine {
  /** 說話的人 */
  who: string;
  fr: FrText;
  zh: string;
  say?: string;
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

/** 陰陽性：m 陽性、f 陰性、mf 兩性同形（例如 il／la turista） */
export type Gender = 'm' | 'f' | 'mf';

export interface VerbInfo {
  /** 變化類別：第一組 -er、第二組 -ir（nous finissons）、-re、不規則 */
  class: 'er' | 'ir' | 're' | 'irregular';
  /** 近過去式的助動詞 */
  aux: 'avoir' | 'être' | 'both';
  /** 過去分詞（不規則時填） */
  pp?: string;
  reflexive?: boolean;
}

export interface VocabItem {
  /** 全部牌組唯一，例如 a1-0001；只增不改（複習紀錄用 id 記） */
  id: string;
  /** 原形：名詞單數、形容詞陽性單數、動詞不定詞 */
  lemma: string;
  pos: Pos;
  gender?: Gender;
  plural?: string;
  /** 冠詞由程式推導（src/lib/french.mjs），例外才填：單數用 article、複數用 pluralArticle（gens → les gens） */
  article?: string;
  pluralArticle?: string;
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
