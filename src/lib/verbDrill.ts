/**
 * 動詞練習（#/verbs）的題目。答案一律由 src/lib/verbs.mjs 的 conjugate 推導，這裡只負責挑動詞、組題目、列出常見的錯與「為什麼」。
 * 「寫」：看主詞和原形，選出寫對的；「聽」：聽一句，選出聽到的是哪一個（parle、parles、parlent 念法一樣，所以寫和聽都要練）。
 * 錯的選項是學習者常犯的錯：être／avoir 用反、不規則分詞照規則變（prendu、faisé、ouvri）、eu／été 用反、分詞寫成原形（ai manger）、
 * 拼字變化漏掉（mangons、commencons、achete）、分詞沒有跟著主詞變。
 * 同一個動詞其他人稱的寫法不當錯的選項（聽起來常常一樣，也不是「錯字」）。「聽」的題目不先寫出是哪個動詞，拿掉和答案念法一樣的選項，
 * 再加上別的動詞同一個人稱的寫法（ils parlent／ils partent、ils ont／ils sont）。
 */
import { DECKS } from '../data/content';
import type { VocabItem } from '../data/types';
import { SE_DEPENDS, agree, attach, BOTH_AUX, conjugate, erSpelling, IRREGULAR, knowsVerb, PERSONS, TENSES, verbInfo, withSubject, type Person, type Tense } from './verbs.mjs';
import { wordKey } from './french.mjs';

export interface DrillVerb {
  lemma: string;
  zh: string;
}
export type Mode = 'write' | 'listen';
export type Gender = 'm' | 'f';

export interface VerbQuestion {
  /** 同一題的 key（學習紀錄每一題只記一次）：mode:時態:人稱:性別:原形 */
  id: string;
  mode: Mode;
  tense: Tense;
  person: Person;
  gender: Gender;
  verb: DrillVerb;
  /** 主詞（je、elle…；畫面上和原形分開寫，不用省略） */
  subject: string;
  /** 主詞的中文（分詞要看性別的，註明男生、女生） */
  subjectZh: string;
  options: string[];
  answer: string;
  /** 加上主詞的整句（j'ai mangé）：答完顯示，「聽」的題目念這一句 */
  full: string;
  why: string;
}

/** 內建的 A1 動詞（程式卡的資料，不進複習）：不規則三十個左右，加上規則的 -er、-ir、-re 與有拼字變化的 -er */
export const BUILTIN_VERBS: readonly DrillVerb[] = [
  ['être', '是；在'], ['avoir', '有'], ['aller', '去'], ['faire', '做'], ['venir', '來'], ['prendre', '拿；搭（車）；點（餐）'], ['pouvoir', '可以、能夠'],
  ['vouloir', '想要'], ['devoir', '必須'], ['savoir', '知道；會'], ['connaître', '認識'], ['mettre', '放；穿上'], ['dire', '說'], ['voir', '看見'],
  ['boire', '喝'], ['lire', '讀'], ['écrire', '寫'], ['sortir', '出去'], ['partir', '離開、出發'], ['dormir', '睡'], ['ouvrir', '打開'], ['offrir', '送（禮）'],
  ['comprendre', '懂'], ['apprendre', '學'], ['revenir', '回來'], ['devenir', '變成'], ['croire', '相信'], ['recevoir', '收到'], ['tenir', '拿著、握著'],
  ['courir', '跑'], ['servir', '端上、服務'], ['naître', '出生'],
  ['parler', '說話'], ['habiter', '住'], ['aimer', '喜歡'], ['arriver', '到達'], ['rester', '留下來'], ['tomber', '跌倒'], ['manger', '吃'], ['voyager', '旅行'],
  ['commencer', '開始'], ['acheter', '買'], ['appeler', '叫、打電話給'], ['préférer', '比較喜歡'], ['payer', '付錢'], ['envoyer', '寄、傳送'],
  ['se lever', '起床'], ["s'appeler", '名字叫'], ['finir', '結束、做完'], ['choisir', '選'], ['attendre', '等'], ['vendre', '賣'], ['perdre', '弄丟、輸'], ['descendre', '下去；下車'],
].map(([lemma, zh]) => ({ lemma, zh }));

/** 一輪的時態：現在式 5 題、複合過去式 3 題、近未來與剛剛過去各 1 題 */
export const ROUND_TENSES: readonly Tense[] = ['present', 'present', 'present', 'present', 'present', 'passe-compose', 'passe-compose', 'passe-compose', 'futur-proche', 'passe-recent'];

const SUBJECT: Record<Person, [string, string]> = { '1s': ['je', 'je'], '2s': ['tu', 'tu'], '3s': ['il', 'elle'], '1p': ['nous', 'nous'], '2p': ['vous', 'vous'], '3p': ['ils', 'elles'] };
const SUBJECT_ZH: Record<Person, [string, string]> = { '1s': ['我', '我'], '2s': ['你', '你'], '3s': ['他', '她'], '1p': ['我們', '我們'], '2p': ['你們', '你們'], '3p': ['他們', '她們'] };
const CLITIC: Record<Person, string> = { '1s': 'me', '2s': 'te', '3s': 'se', '1p': 'nous', '2p': 'vous', '3p': 'se' };
const GENDERS: readonly Gender[] = ['m', 'f'];

/** 分詞要跟著主詞變的題目（être 當助動詞的複合過去式） */
const agrees = (lemma: string, tense: Tense) => tense === 'passe-compose' && verbInfo(lemma).agrees;

/**
 * 大概的念法：只用來判斷「聽」的選項會不會和答案念起來一樣，寧可多當成一樣。
 * 字尾不發音的 -e、-es、-ent 與子音拿掉，é／er／ez／ai 當同一個音，不分重音符號、雙寫子音。
 */
export function soundKey(form: string): string {
  return wordKey(form)
    .split(/[\s']+/)
    .map((w) => {
      let s = w.replace(/oy(?=s?$|t$|es?$|ent$)/, 'oi').replace(/ç/g, 's').replace(/ge(?=[aou])/g, 'j').replace(/g(?=[eiyéèê])/g, 'j').replace(/c(?=[eiyéèê])/g, 's');
      if (s === 'est' || s === 'es' || s === 'et') return 'E';
      if (s === 'eu') return 'u';
      s = s.replace(/(?:ées?|és?|er|ez|ais?|a[iî]t|aies?|aient)$/, 'E');
      if (!s.endsWith('E')) {
        const mute = /[vt]ient$/.test(s) ? s : s.replace(/(?<=[aeiouyàâèêîôûéœ].*)(?:ent|es|e)$/, '');
        s = mute === s ? s.replace(/[sxtdp]+$/, '') : mute;
      }
      return s.normalize('NFD').replace(/\p{M}/gu, '').replace(/([b-df-hj-np-tv-z])\1+/g, '$1');
    })
    .join(' ');
}

const END = {
  er: ['e', 'es', 'e', 'ons', 'ez', 'ent'],
  ir: ['is', 'is', 'it', 'issons', 'issez', 'issent'],
  re: ['s', 's', 't', 'ons', 'ez', 'ent'],
} as const;

/** être、avoir、aller 的六個人稱太不規則：常見的錯直接列（être／avoir 用反、照規則硬變） */
const SPECIAL: Record<string, readonly (readonly string[])[]> = {
  être: [['ai', 'suit', 'ête'], ['as', 'ets', 'êtes'], ['a', 'et', 'ête'], ['avons', 'êtons', 'somme'], ['avez', 'êtez', 'ête'], ['ont', 'êtent', 'sons']],
  avoir: [['suis', 'ave', 'ais'], ['es', 'aves', 'at'], ['est', 'ave', 'at'], ['sommes', 'avont', 'aons'], ['êtes', 'avet', 'aez'], ['sont', 'avent', 'avont']],
  aller: [['alle', 'vai', 'suis'], ['alles', 'vass', 'vat'], ['alle', 'vat', 'vait'], ['vons', 'allont', 'vallons'], ['vez', 'vallez', 'allet'], ['allent', 'vant', 'allont']],
};

/**
 * 常見的錯（不含反身代名詞）：現在式。只列學習者會寫錯的樣子；在別的時態剛好是對的寫法（je vendis、nous finirons、il parla）不列，
 * 不然會把對的法文標成錯的。
 */
function presentMistakes(inf: string, i: number): string[] {
  const { group } = verbInfo(inf);
  const stem = inf.replace(/(?:oir|er|ir|re)$/, '');
  if (SPECIAL[inf]) return [...SPECIAL[inf][i]];
  const plural = i > 2;
  if (group === 'er') {
    const s = erSpelling(inf);
    const l = stem.slice(-1);
    // 先列拼字變化漏掉、用錯的（mangons、achete、appèle、nous appellons），再列 je parler、je parlé、nous parlont
    return [
      stem + END.er[i],
      ...(s.kind === 'double' ? [stem.slice(0, -2) + 'è' + l + END.er[i]] : []),
      ...(s.kind === 'grave' ? [...(/[lt]/.test(l) ? [stem + l + END.er[i]] : []), stem.slice(0, -2) + 'é' + l + END.er[i]] : []),
      ...(s.kind && (i === 3 || i === 4) ? [s.mute + END.er[i]] : []),
      ...(i === 4 && s.nous !== s.stem ? [s.nous + END.er[i]] : []),
      ...(i === 3 || i === 5 ? [`${s.nous}ont`, stem + END.ir[i]] : []),
      ...(i === 3 ? [] : [inf]),
      ...(i === 3 || i === 5 ? [] : [`${stem}é`]),
      ...(i === 4 ? [stem + END.ir[i]] : []),
      ...(plural ? [] : [stem + (i === 2 ? 't' : 's')]),
    ];
  }
  if (group === 'ir') return [stem + END.er[i], plural ? `${stem}i${END.er[i]}` : stem + (i === 2 ? 't' : 's'), plural ? (i === 4 ? `${stem}é` : `${stem}ont`) : `${stem}i`];
  if (group === 're') {
    const short = stem.slice(0, -1);
    return plural
      ? [stem + END.ir[i], short + short.slice(-1) + END.er[i], i === 4 ? `${stem}é` : `${stem}ont`]
      : [stem + END.er[i], short + (i === 2 ? 't' : 's'), i === 2 ? `${stem}t` : inf];
  }
  // 不規則：照規則變的寫法、把「我們」的字幹用在別的人稱
  const nous = conjugate(inf, 'present', '1p').slice(0, -3);
  const je = conjugate(inf, 'present', '1s').replace(/[sx]$/, '');
  return [
    ...(inf === 'faire' || inf === 'dire' ? [nous + END.er[i]] : []),
    stem + END.er[i],
    ...(plural ? [nous + END.er[i], je + END.er[i], stem + END.ir[i], i === 4 ? `${nous}é` : `${nous}ont`] : [nous + END.re[i], je + END.er[i], nous + END.er[i], ...(inf.endsWith('ir') ? [`${stem}i`] : [])]),
    // 湊不滿時：漏了字尾的 s（nous faison）、寫成 -er、寫成原形
    ...(i === 3 ? [`${nous}on`] : i === 4 ? [`${nous}er`] : []),
    inf,
  ];
}
/** 虛擬式的正確寫法（que je parte、que tu dises）：「他們」的字幹加 -e、-es、-ent，不當錯的選項（-er 動詞的和現在式一樣） */
function isSubjunctive(inf: string, w: string): boolean {
  const stem = conjugate(inf, 'present', '3p').slice(0, -3);
  return verbInfo(inf).group !== 'er' && (w === `${stem}e` || w === `${stem}es` || /ions$|iez$/.test(w));
}
/** 不像字的寫法（diissent、connaisss、ouvree、ve）不拿來當選項 */
const plausible = (w: string) => !/ii|(\p{L})\1\1|ee|ssst?$/u.test(w) && w.length > 2;

/** 不規則分詞照規則變的寫法（prendu、faisé、ouvri）、分詞寫成原形 */
function participleMistakes(inf: string): string[] {
  const { group, pp } = verbInfo(inf);
  const stem = inf.replace(/(?:oir|er|ir|re)$/, '');
  if (inf === 'être') return ['eu', 'êtu', 'êtré'];
  if (inf === 'avoir') return ['été', 'avu', 'avoiré'];
  if (group === 'er') return [inf, `${stem}i`, `${stem}u`];
  if (group === 'ir') return [`${stem}u`, inf, `${stem}é`];
  if (group === 're') return [`${stem}i`, `${stem}é`, inf];
  const nous = conjugate(inf, 'present', '1p').slice(0, -3);
  return [`${stem}u`, `${nous}é`, `${stem}i`, inf].filter((w) => w !== pp && !/i[iu]$/.test(w));
}

/** 一題的錯誤選項（照重要的順序；已經拿掉正確答案、同一個動詞其他人稱的寫法） */
export function wrongForms(lemma: string, tense: Tense, person: Person, gender: Gender): string[] {
  const info = verbInfo(lemma);
  const i = PERSONS.indexOf(person);
  const plural = person.endsWith('p');
  const own = (w: string) => (info.reflexive ? attach(CLITIC[person], w) : w);
  const answer = conjugate(lemma, tense, person, { gender });
  const out: string[] = [];
  if (tense === 'present') {
    out.push(...presentMistakes(info.inf, i).filter((w) => SPECIAL[info.inf] || (plausible(w) && !isSubjunctive(info.inf, w))).map(own));
    if (info.reflexive) out.push(conjugate(info.inf, 'present', person));
  } else if (tense === 'passe-compose') {
    const aux = IRREGULAR[info.aux].present[i];
    const swapped = IRREGULAR[info.aux === 'être' ? 'avoir' : 'être'].present[i];
    const pp = info.agrees ? agree(info.pp, gender, plural) : info.pp;
    const bad = participleMistakes(info.inf);
    // sortir、descendre 這類有受詞時用 avoir（J'ai sorti le chien.）：助動詞用反的寫法不當錯的選項
    if (!BOTH_AUX.has(info.inf)) out.push(`${own(swapped)} ${info.aux === 'être' ? info.pp : pp}`);
    out.push(`${own(aux)} ${bad[0]}`);
    if (info.agrees) out.push(`${own(aux)} ${agree(info.pp, gender, !plural)}`, `${own(aux)} ${agree(info.pp, gender === 'f' ? 'm' : 'f', plural)}`);
    // elles se sont parlé：分詞不變，常見的錯是跟著主詞變
    else if (info.reflexive) out.push(...['f', 'm'].flatMap((g) => [agree(info.pp, g as Gender, true), agree(info.pp, g as Gender)]).filter((w) => w !== info.pp).map((w) => `${own(aux)} ${w}`));
    out.push(...bad.slice(1).map((w) => `${own(aux)} ${w}`));
  } else if (tense === 'futur-proche') {
    const go = IRREGULAR.aller.present[i];
    const inf = own(info.inf);
    out.push(`${go} ${own(info.pp)}`, `${go} à ${inf}`, `${IRREGULAR.être.present[i]} ${inf}`, `${go} de ${inf}`);
  } else {
    const come = IRREGULAR.venir.present[i];
    const inf = own(info.inf);
    out.push(`${come} ${inf}`, `${come} ${attach('de', own(info.pp))}`, `${IRREGULAR.être.present[i]} ${attach('de', inf)}`, `${come} à ${inf}`);
  }
  const others = new Set(PERSONS.filter((p) => p !== person).flatMap((p) => GENDERS.map((g) => conjugate(lemma, tense, p, { gender: g }))));
  // payer：je paye、je paie 兩種都對，不當錯的選項
  const alsoRight = new Set<string>();
  if (tense === 'present' && info.group === 'er' && /ayer$/.test(info.inf)) for (const e of END.er) alsoRight.add(own(info.inf.slice(0, -2) + e));
  return [...new Set(out)].filter((w) => w !== answer && !others.has(w) && !alsoRight.has(w));
}

function whyOf(lemma: string, tense: Tense, person: Person, gender: Gender): string {
  const info = verbInfo(lemma);
  const { inf, pp } = info;
  if (tense === 'futur-proche') return `近未來（馬上要、打算）＝ aller 的現在式＋原形：${lemma} 不變成分詞。`;
  if (tense === 'passe-recent') return `剛剛過去（剛剛才）＝ venir 的現在式＋ de ＋原形；母音前 de 寫成 d'。`;
  if (tense === 'present') {
    const row = PERSONS.map((p) => withSubject(p, conjugate(lemma, 'present', p))).join('、');
    const spell = info.group === 'er' ? erSpelling(inf) : null;
    const rule =
      info.group === 'irr'
        ? `${lemma} 是不規則動詞`
        : spell?.kind === 'double'
          ? `${lemma}：字尾不發音時（je、tu、il、ils）子音雙寫`
          : spell?.kind === 'y'
            ? `${lemma}：字尾不發音時（je、tu、il、ils）y 變成 i`
            : spell?.kind
              ? `${lemma}：字尾不發音時（je、tu、il、ils）前面的 e 或 é 變成 è`
              : spell && spell.nous !== spell.stem
                ? inf.endsWith('ger')
                  ? `${lemma}：nous 的 g 後面加 e，才念得出原來的音`
                  : `${lemma}：nous 的 c 要寫 ç，才念得出原來的音`
                : `${lemma} 是規則的 -${info.group} 動詞${info.group === 'ir' ? '（複數有 -iss-）' : ''}`;
    return `${rule}：${row}。`;
  }
  const aux = info.reflexive ? `反身動詞的助動詞用 être` : info.aux === 'être' ? `${lemma} 的助動詞用 être` : `${lemma} 的助動詞用 avoir`;
  const plural = person.endsWith('p');
  const tail = info.aux === 'être' && !info.agrees ? '；se 是間接受詞（對自己、互相），分詞不跟著變' : info.aux === 'être' ? `；分詞跟著主詞變，${gender === 'f' ? '陰性加 e' : plural ? '' : '陽性單數不加'}${plural ? `${gender === 'f' ? '、' : ''}複數加 s` : ''}：${agree(pp, gender, plural)}` : '';
  return `${aux}；過去分詞是 ${pp}${info.group === 'irr' ? '（不規則，要背）' : ''}${tail}。`;
}

const shuffle = <T,>(list: readonly T[], rand: () => number): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** 最多幾個選項；錯的選項至少要有兩個，不然不出這一題 */
const MAX_OPTIONS = 4;

export function verbQuestion(verb: DrillVerb, tense: Tense, person: Person, gender: Gender, mode: Mode, rand: () => number = Math.random): VerbQuestion | null {
  // connaître、savoir 的近未來、剛剛過去很少用；être、avoir 的剛剛過去也不自然：不出
  if (tense === 'passe-recent' && ['être', 'avoir', 'pouvoir', 'vouloir', 'devoir', 'savoir', 'connaître', 'aimer', 'préférer', 'croire', 'habiter', "s'appeler"].includes(verb.lemma)) return null;
  if (tense === 'futur-proche' && ['pouvoir', 'vouloir', 'devoir', 'savoir', 'aimer', 'préférer', 'croire', "s'appeler"].includes(verb.lemma)) return null;
  const { inf, reflexive } = verbInfo(verb.lemma);
  if (tense === 'passe-compose' && reflexive && SE_DEPENDS.has(inf)) return null;
  const marked = agrees(verb.lemma, tense);
  // 我、你、我們、你們看不出性別：分詞不用變的題目一律算 m
  const g: Gender = marked || person[0] === '3' ? gender : 'm';
  const answer = conjugate(verb.lemma, tense, person, { gender: g });
  let wrong = wrongForms(verb.lemma, tense, person, g);
  if (mode === 'listen') {
    const seen = new Set([soundKey(answer)]);
    const distinct = (w: string) => {
      const k = soundKey(w);
      return seen.has(k) ? false : (seen.add(k), true);
    };
    const own = wrong.filter(distinct).slice(0, 2);
    // 別的動詞同一個人稱、同一個時態；反身動詞只和反身動詞比（不然看 me、se 就猜得到）
    const alike = BUILTIN_VERBS.filter((v) => v.lemma !== verb.lemma && verbInfo(v.lemma).reflexive === verbInfo(verb.lemma).reflexive);
    const other = shuffle(alike, rand).map((v) => conjugate(v.lemma, tense, person, { gender: g })).filter(distinct);
    wrong = [...own, ...other.slice(0, MAX_OPTIONS - 1 - own.length)];
  }
  if (wrong.length < 2) return null;
  const n = g === 'f' ? 1 : 0;
  return {
    id: `${mode}:${tense}:${person}:${g}:${verb.lemma}`,
    mode,
    tense,
    person,
    gender: g,
    verb,
    subject: SUBJECT[person][n],
    subjectZh: SUBJECT_ZH[person][n] + (marked && person[0] !== '3' ? (g === 'f' ? '（女生）' : '（男生）') : ''),
    options: shuffle([answer, ...wrong.slice(0, MAX_OPTIONS - 1)], rand),
    answer,
    full: withSubject(person, answer, g),
    why: whyOf(verb.lemma, tense, person, g),
  };
}

/** 「聽」的題目換成「寫」（練到一半才知道沒有法文語音） */
export const asWrite = (q: VerbQuestion): VerbQuestion => (q.mode === 'write' ? q : (verbQuestion(q.verb, q.tense, q.person, q.gender, 'write') ?? q));

/** 一輪 10 題：寫、聽各半；沒有法文語音時全部是「寫」。同一輪盡量不重複同一個動詞 */
export function verbRound(verbs: readonly DrillVerb[], { voice = true, rand = Math.random }: { voice?: boolean; rand?: () => number } = {}): VerbQuestion[] {
  const pool = shuffle(verbs, rand);
  const used = new Set<string>();
  const out: VerbQuestion[] = [];
  shuffle(ROUND_TENSES, rand).forEach((tense, at) => {
    const mode: Mode = voice && at % 2 ? 'listen' : 'write';
    for (const v of [...pool.filter((x) => !used.has(x.lemma)), ...pool.filter((x) => used.has(x.lemma))]) {
      const q = shuffle(PERSONS, rand)
        .map((p) => verbQuestion(v, tense, p, rand() < 0.5 ? 'f' : 'm', mode, rand))
        .find((x) => x && !out.some((o) => o.id === x.id));
      if (!q) continue;
      used.add(v.lemma);
      out.push(q);
      break;
    }
  });
  return out;
}

/** 單字卡寫的助動詞、分詞和引擎一樣才出題（不一樣時不知道誰對，寧可不出） */
function agreesWithCard(v: VocabItem): boolean {
  const { aux, pp } = verbInfo(v.lemma);
  return !v.verb || ((v.verb.aux === 'both' ? BOTH_AUX.has(verbInfo(v.lemma).inf) : v.verb.aux === aux) && (!v.verb.pp || v.verb.pp === pp));
}

/** 題目用的動詞：內建的，加上課程單字卡裡引擎認得的動詞（同一個字內建的優先） */
export function drillVerbs(vocab: readonly VocabItem[] = []): DrillVerb[] {
  const out = new Map(BUILTIN_VERBS.map((v) => [wordKey(v.lemma), v]));
  for (const v of vocab) if (v.pos === 'verb' && !out.has(wordKey(v.lemma)) && knowsVerb(v.lemma) && agreesWithCard(v)) out.set(wordKey(v.lemma), { lemma: v.lemma, zh: v.zh });
  return [...out.values()];
}

let all: DrillVerb[] | null = null;
/** 網站用的動詞：內建的加上全部課程單字卡的 */
export const allDrillVerbs = (): DrillVerb[] => (all ??= drillVerbs(DECKS.flatMap((d) => d.items)));

export const TENSE_LABEL = (tense: Tense): string => TENSES[tense].label;
