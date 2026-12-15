// verbs.mjs 的型別宣告（網站、測試、tools/check-fr.mjs、tools/holdout.mjs 共用的動詞引擎）
export type Person = '1s' | '2s' | '3s' | '1p' | '2p' | '3p';
export type Tense = 'present' | 'passe-compose' | 'futur-proche' | 'passe-recent';
export type LaterTense = 'imparfait' | 'futur-simple' | 'conditionnel' | 'subjonctif';
export interface VerbInfo {
  /** 原形（反身動詞拿掉 se） */
  inf: string;
  reflexive: boolean;
  group: 'irr' | 'er' | 'ir' | 're';
  aux: 'avoir' | 'être';
  /** 過去分詞（陽性單數） */
  pp: string;
  /** 分詞要不要跟著主詞變（se parler 這類不變） */
  agrees: boolean;
}
export declare const PERSONS: readonly Person[];
export declare const TENSES: Record<Tense | LaterTense, { label: string; ready: boolean }>;
export declare class TenseNotReady extends Error {}
export declare class UnknownVerb extends Error {}
export declare const IRREGULAR: Record<string, { present: string[]; pp: string }>;
export declare const ETRE_VERBS: Set<string>;
export declare const SE_INDIRECT: Set<string>;
export declare const SE_DEPENDS: Set<string>;
export declare const BOTH_AUX: Set<string>;
export declare function verbInfo(verb: string): VerbInfo;
export declare function knowsVerb(verb: string): boolean;
export declare function erSpelling(inf: string): { stem: string; nous: string; mute: string; kind: 'y' | 'double' | 'grave' | 'acute' | null };
export declare function agree(pp: string, gender?: 'm' | 'f', plural?: boolean): string;
/** 不含主詞的變化形；還沒做的時態丟 TenseNotReady，不認得的動詞丟 UnknownVerb */
export declare function conjugate(verb: string, tense: Tense | LaterTense, person: Person, opts?: { gender?: 'm' | 'f' }): string;
/** je、me、te、se、de 接下一個字（母音前省略） */
export declare function attach(small: string, next: string): string;
export declare function withSubject(person: Person, form: string, gender?: 'm' | 'f'): string;
export declare function lemmatize(text: string, verbs?: readonly string[]): { lemmas: string[]; participle: boolean }[];
export declare function lemmaInSentence(entry: string, sentence: string, known: ReadonlySet<string>, opts?: { verbs?: readonly string[]; nouns?: ReadonlySet<string> }): string[] | null;
