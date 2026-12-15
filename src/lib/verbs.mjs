/**
 * 法文動詞引擎（網站、tools/check-fr.mjs、tools/holdout.mjs 共用，所以寫成純 JS；型別在 verbs.d.mts）。
 *
 * conjugate(原形, 時態, 人稱, { gender })：回傳不含主詞的寫法（suis、ai mangé、est tombée、vais manger、viens de manger、me lève）。
 * - 現在式：規則 -er、-ir（finir 類）、-re（attendre 類），-er 的拼字變化（mangeons、commençons、achète、appelle、préfère、envoie），不規則照表。
 * - 複合過去式：助動詞 avoir／être 的現在式＋過去分詞；和 être 用的分詞照主詞的性別、單複數變。
 * - 近未來（aller＋原形）、剛剛過去（venir de＋原形）用組合。其他時態只留介面：丟 TenseNotReady。
 * 不認得的動詞丟 UnknownVerb，不照規則硬推：-ir、-re、-oir 的不規則動詞很多，猜錯學習者會照著背。
 */
import { elisionBefore, wordKey } from './french.mjs';

export const PERSONS = ['1s', '2s', '3s', '1p', '2p', '3p'];
const isPlural = (person) => person[1] === 'p';

export const TENSES = {
  present: { label: '現在式', ready: true },
  'passe-compose': { label: '複合過去式', ready: true },
  'futur-proche': { label: '近未來', ready: true },
  'passe-recent': { label: '剛剛過去', ready: true },
  imparfait: { label: '未完成過去式', ready: false },
  'futur-simple': { label: '簡單未來式', ready: false },
  conditionnel: { label: '條件式', ready: false },
  subjonctif: { label: '虛擬式', ready: false },
};

export class TenseNotReady extends Error {}
export class UnknownVerb extends Error {}

/** 不規則動詞：六個人稱的現在式（1s 2s 3s 1p 2p 3p）、過去分詞 */
const irr = (present, pp) => ({ present: present.split(' '), pp });
export const IRREGULAR = {
  être: irr('suis es est sommes êtes sont', 'été'),
  avoir: irr('ai as a avons avez ont', 'eu'),
  aller: irr('vais vas va allons allez vont', 'allé'),
  faire: irr('fais fais fait faisons faites font', 'fait'),
  dire: irr('dis dis dit disons dites disent', 'dit'),
  venir: irr('viens viens vient venons venez viennent', 'venu'),
  tenir: irr('tiens tiens tient tenons tenez tiennent', 'tenu'),
  prendre: irr('prends prends prend prenons prenez prennent', 'pris'),
  mettre: irr('mets mets met mettons mettez mettent', 'mis'),
  battre: irr('bats bats bat battons battez battent', 'battu'),
  pouvoir: irr('peux peux peut pouvons pouvez peuvent', 'pu'),
  vouloir: irr('veux veux veut voulons voulez veulent', 'voulu'),
  devoir: irr('dois dois doit devons devez doivent', 'dû'),
  savoir: irr('sais sais sait savons savez savent', 'su'),
  voir: irr('vois vois voit voyons voyez voient', 'vu'),
  croire: irr('crois crois croit croyons croyez croient', 'cru'),
  boire: irr('bois bois boit buvons buvez boivent', 'bu'),
  recevoir: irr('reçois reçois reçoit recevons recevez reçoivent', 'reçu'),
  connaître: irr('connais connais connaît connaissons connaissez connaissent', 'connu'),
  paraître: irr('parais parais paraît paraissons paraissez paraissent', 'paru'),
  naître: irr('nais nais naît naissons naissez naissent', 'né'),
  lire: irr('lis lis lit lisons lisez lisent', 'lu'),
  écrire: irr('écris écris écrit écrivons écrivez écrivent', 'écrit'),
  vivre: irr('vis vis vit vivons vivez vivent', 'vécu'),
  suivre: irr('suis suis suit suivons suivez suivent', 'suivi'),
  rire: irr('ris ris rit rions riez rient', 'ri'),
  plaire: irr('plais plais plaît plaisons plaisez plaisent', 'plu'),
  conduire: irr('conduis conduis conduit conduisons conduisez conduisent', 'conduit'),
  produire: irr('produis produis produit produisons produisez produisent', 'produit'),
  traduire: irr('traduis traduis traduit traduisons traduisez traduisent', 'traduit'),
  construire: irr('construis construis construit construisons construisez construisent', 'construit'),
  cuire: irr('cuis cuis cuit cuisons cuisez cuisent', 'cuit'),
  craindre: irr('crains crains craint craignons craignez craignent', 'craint'),
  peindre: irr('peins peins peint peignons peignez peignent', 'peint'),
  éteindre: irr('éteins éteins éteint éteignons éteignez éteignent', 'éteint'),
  joindre: irr('joins joins joint joignons joignez joignent', 'joint'),
  partir: irr('pars pars part partons partez partent', 'parti'),
  sortir: irr('sors sors sort sortons sortez sortent', 'sorti'),
  dormir: irr('dors dors dort dormons dormez dorment', 'dormi'),
  servir: irr('sers sers sert servons servez servent', 'servi'),
  sentir: irr('sens sens sent sentons sentez sentent', 'senti'),
  mentir: irr('mens mens ment mentons mentez mentent', 'menti'),
  courir: irr('cours cours court courons courez courent', 'couru'),
  mourir: irr('meurs meurs meurt mourons mourez meurent', 'mort'),
  ouvrir: irr('ouvre ouvres ouvre ouvrons ouvrez ouvrent', 'ouvert'),
  offrir: irr('offre offres offre offrons offrez offrent', 'offert'),
  asseoir: irr('assieds assieds assied asseyons asseyez asseyent', 'assis'),
};

/** 加字首的不規則動詞：變化和後面那個動詞一樣（comprendre 照 prendre） */
const DERIVED = {
  comprendre: 'prendre', apprendre: 'prendre', surprendre: 'prendre', reprendre: 'prendre', entreprendre: 'prendre',
  revenir: 'venir', devenir: 'venir', prévenir: 'venir', parvenir: 'venir',
  souvenir: 'venir', intervenir: 'venir', survenir: 'venir', convenir: 'venir',
  obtenir: 'tenir', contenir: 'tenir', appartenir: 'tenir', maintenir: 'tenir', retenir: 'tenir', soutenir: 'tenir',
  permettre: 'mettre', promettre: 'mettre', remettre: 'mettre', admettre: 'mettre', transmettre: 'mettre',
  combattre: 'battre', refaire: 'faire', satisfaire: 'faire', redire: 'dire', revoir: 'voir', relire: 'lire', élire: 'lire',
  décrire: 'écrire', inscrire: 'écrire', survivre: 'vivre', poursuivre: 'suivre', sourire: 'rire',
  reconnaître: 'connaître', disparaître: 'paraître', apparaître: 'paraître',
  repartir: 'partir', ressortir: 'sortir', endormir: 'dormir', ressentir: 'sentir', consentir: 'sentir', rejoindre: 'joindre',
  couvrir: 'ouvrir', découvrir: 'ouvrir', souffrir: 'offrir', parcourir: 'courir', apercevoir: 'recevoir', décevoir: 'recevoir',
};
/** 字首接法：原形尾巴一樣長的部分換掉（décrire 的 écrire 少了 é：dé＋cris） */
const derive = (inf, form) => {
  const base = DERIVED[inf];
  if (['décrire', 'inscrire'].includes(inf)) return inf.slice(0, -'crire'.length) + form.slice(1);
  if (inf === 'couvrir' || inf === 'découvrir') return inf.slice(0, -'ouvrir'.length) + form;
  if (inf === 'souffrir') return `sou${form.slice(1)}`;
  if (inf === 'apercevoir' || inf === 'décevoir') return inf.slice(0, -'cevoir'.length) + form.slice(2);
  return inf.slice(0, inf.length - base.length) + form;
};

/** 助動詞用 être 的動詞（反身動詞另外算，一律 être） */
export const ETRE_VERBS = new Set([
  'aller', 'venir', 'revenir', 'devenir', 'parvenir', 'arriver', 'partir', 'repartir', 'sortir', 'ressortir', 'entrer', 'rentrer', 'monter', 'remonter',
  'descendre', 'redescendre', 'tomber', 'rester', 'retourner', 'naître', 'mourir', 'décéder', 'passer', 'retomber', 'repasser', 'intervenir', 'survenir', 'apparaître', 'réapparaître',
]);
/** 有受詞時改用 avoir 的（J'ai sorti le chien.、J'ai passé deux jours ici.）：引擎給的是沒有受詞的 être */
export const BOTH_AUX = new Set(['sortir', 'ressortir', 'rentrer', 'monter', 'remonter', 'descendre', 'redescendre', 'retourner', 'passer', 'repasser', 'retomber', 'apparaître', 'disparaître']);
/** 反身時 se 是「對自己、互相」的間接受詞：分詞不跟著主詞變（elles se sont parlé、ils se sont plu） */
export const SE_INDIRECT = new Set(['parler', 'reparler', 'téléphoner', 'écrire', 'dire', 'demander', 'répondre', 'plaire', 'déplaire', 'sourire', 'rire', 'ressembler', 'succéder', 'mentir', 'nuire', 'suffire', 'convenir', 'promettre', 'survivre', 'rappeler', 'permettre', 'procurer', 'imaginer', 'acheter', 'offrir']);
/** 其中 se 也可能是直接受詞的（要看整句：elle s'est rappelé son nom／ils se sont rappelés「互相回電」）：練習不出複合過去式 */
export const SE_DEPENDS = new Set(['rappeler', 'permettre', 'imaginer', 'acheter', 'offrir']);

/** -ir 裡照 finir 變的（-iss-）。其他 -ir 不在表上就是不認得 */
const FINIR_LIKE = new Set([
  'finir', 'choisir', 'réussir', 'grandir', 'grossir', 'maigrir', 'remplir', 'réfléchir', 'obéir', 'désobéir', 'punir', 'rougir', 'vieillir', 'guérir', 'bâtir',
  'applaudir', 'atterrir', 'avertir', 'nourrir', 'définir', 'fournir', 'établir', 'saisir', 'ralentir', 'réunir', 'unir', 'agir', 'réagir', 'rajeunir', 'salir', 'investir', 'garantir', 'franchir', 'blanchir', 'jaunir', 'pâlir', 'ravir', 'subir', 'trahir', 'envahir', 'convertir', 'divertir', 'élargir', 'embellir', 'enrichir', 'accomplir', 'polir', 'démolir', 'aboutir', 'adoucir', 'noircir', 'raccourcir', 'rétrécir', 'surgir', 'bondir', 'rebondir', 'approfondir', 'refroidir', 'affaiblir', 'épanouir', 'évanouir', 'éclaircir', 'mûrir', 'périr', 'rôtir', 'vomir',
]);
/** -re 裡照 attendre 變的：-endre、-andre、-ondre、-erdre、-ordre（prendre 一家在不規則表；-soudre、-indre 不是） */
const ATTENDRE_LIKE = /(?:end|and|ond|erd|ord)re$/;
/** -eler、-eter 裡雙寫子音的（appelle、jette）；其他改成 è（achète、gèle） */
const DOUBLING = /(?:^|r)(?:appeler|jeter)$|^(?:rejeter|épeler|renouveler|projeter|étiqueter|empaqueter|feuilleter|ficeler)$/;
/** 看起來是 -er 但不規則的（envoyer 的現在式規則，未來式才不規則） */
const C = 'bcdfghjklmnpqrstvwxz';
const V = 'aeiouyàâäéèêëîïôöùûüœæ';

const REFLEXIVE = /^(?:se |s')/;

/** 動詞的資料：{ inf, reflexive, group: 'irr'|'er'|'ir'|'re', aux, pp, agrees（分詞要不要跟著主詞變） }；不認得丟 UnknownVerb */
export function verbInfo(verb) {
  const key = wordKey(verb);
  const reflexive = REFLEXIVE.test(key);
  const inf = key.replace(REFLEXIVE, '');
  const aux = reflexive || ETRE_VERBS.has(inf) ? 'être' : 'avoir';
  const base = { inf, reflexive, aux, agrees: aux === 'être' && !(reflexive && SE_INDIRECT.has(inf)) };
  if (Object.hasOwn(IRREGULAR, inf)) return { ...base, group: 'irr', pp: IRREGULAR[inf].pp };
  if (Object.hasOwn(DERIVED, inf)) return { ...base, group: 'irr', pp: derive(inf, IRREGULAR[DERIVED[inf]].pp) };
  const stem = inf.slice(0, -2);
  if (/^\p{L}+$/u.test(inf)) {
    if (inf.endsWith('er') && stem.length > 1) return { ...base, group: 'er', pp: `${stem}é` };
    if (FINIR_LIKE.has(inf)) return { ...base, group: 'ir', pp: `${stem}i` };
    if (ATTENDRE_LIKE.test(inf) && !inf.endsWith('prendre')) return { ...base, group: 're', pp: `${stem}u` };
  }
  throw new UnknownVerb(`不認得的動詞：${verb}（src/lib/verbs.mjs）`);
}

/** 引擎認得這個動詞嗎 */
export function knowsVerb(verb) {
  try {
    verbInfo(verb);
    return true;
  } catch {
    return false;
  }
}

/** -er 動詞的拼字變化：哪一種、現在式不發音字尾（je、tu、il、ils）用的字幹 */
export function erSpelling(inf) {
  const stem = inf.slice(0, -2);
  const nous = stem.endsWith('g') ? `${stem}e` : stem.endsWith('c') ? `${stem.slice(0, -1)}ç` : stem;
  let mute = stem;
  let kind = null;
  if (/[aou]y$/.test(stem)) [mute, kind] = [`${stem.slice(0, -1)}i`, 'y'];
  else if (new RegExp(`(?:(?<![${V}])|(?<=qu))e[${C}]$`).test(stem)) {
    if (DOUBLING.test(inf)) [mute, kind] = [stem + stem.slice(-1), 'double'];
    else [mute, kind] = [stem.replace(new RegExp(`e([${C}])$`), 'è$1'), 'grave'];
  } else if (/é[gq]u$|evr$/.test(stem)) [mute, kind] = [stem.replace(/[ée]([gq]u|vr)$/, 'è$1'), 'acute'];
  else if (new RegExp(`é[${C}]{1,2}$`).test(stem)) [mute, kind] = [stem.replace(new RegExp(`é([${C}]{1,2})$`), 'è$1'), 'acute'];
  return { stem, nous, mute, kind };
}

const ENDINGS = { er: ['e', 'es', 'e', 'ons', 'ez', 'ent'], ir: ['is', 'is', 'it', 'issons', 'issez', 'issent'], re: ['s', 's', '', 'ons', 'ez', 'ent'] };

function present(info, i) {
  const { inf, group } = info;
  if (group === 'irr') return Object.hasOwn(IRREGULAR, inf) ? IRREGULAR[inf].present[i] : derivedPresent(inf, i);
  if (group !== 'er') return inf.slice(0, -2) + ENDINGS[group][i];
  const s = erSpelling(inf);
  return (i === 3 ? s.nous : i === 4 ? s.stem : s.mute) + ENDINGS.er[i];
}
function derivedPresent(inf, i) {
  // vous satisfaites、vous refaites、vous redites 都和原來的一樣；contredire、interdire（-disez）不在表上
  return derive(inf, IRREGULAR[DERIVED[inf]].present[i]);
}

/** 分詞照性別、單複數變：allé、allée、allés、allées；pris 的陽性複數不再加 s；dû 加 e 時沒有長音符（due） */
export function agree(pp, gender = 'm', plural = false) {
  let w = gender === 'f' ? `${pp.replace(/û$/, 'u')}e` : pp;
  if (plural && !w.endsWith('s')) w += 's';
  return w;
}

const CLITICS = ['me', 'te', 'se', 'nous', 'vous', 'se'];
/** 前面的小字接下一個字：je、me、te、se、de 在母音、h muet 前省略（elle est 的 elle 不省略） */
export const attach = (small, next) => (/^(?:[jmts]|d)e$/.test(small) && elisionBefore(next) ? `${small.slice(0, -1)}'${next}` : `${small} ${next}`);

export function conjugate(verb, tense, person, opts = {}) {
  const t = Object.hasOwn(TENSES, tense) ? TENSES[tense] : null;
  if (!t) throw new Error(`沒有這個時態：${tense}`);
  const i = PERSONS.indexOf(person);
  if (i < 0) throw new Error(`沒有這個人稱：${person}`);
  if (!t.ready) throw new TenseNotReady(`${t.label}還沒做`);
  const info = verbInfo(verb);
  const own = (next) => (info.reflexive ? attach(CLITICS[i], next) : next);
  if (tense === 'present') return own(present(info, i));
  if (tense === 'passe-compose') {
    const pp = info.agrees ? agree(info.pp, opts.gender, isPlural(person)) : info.pp;
    return `${own(IRREGULAR[info.aux].present[i])} ${pp}`;
  }
  const inf = own(info.inf);
  if (tense === 'futur-proche') return `${IRREGULAR.aller.present[i]} ${inf}`;
  return `${IRREGULAR.venir.present[i]} ${attach('de', inf)}`;
}

const SUBJECTS = { '1s': ['je', 'je'], '2s': ['tu', 'tu'], '3s': ['il', 'elle'], '1p': ['nous', 'nous'], '2p': ['vous', 'vous'], '3p': ['ils', 'elles'] };
/** 加上主詞：j'ai mangé、elle est tombée、je me lève */
export const withSubject = (person, form, gender = 'm') => attach(SUBJECTS[person][gender === 'f' ? 1 : 0], form);

/* ---------------- 還原成原形 ---------------- */

/** 常見的規則動詞：內容檢查的訊息猜得出原形（判斷過不過只看單字卡，不看這裡） */
const COMMON = ['parler', 'manger', 'aimer', 'habiter', 'travailler', 'acheter', 'appeler', "s'appeler", 'commencer', 'préférer', 'regarder', 'écouter', 'chercher', 'donner', 'demander', 'payer', 'arriver', 'entrer', 'rentrer', 'rester', 'monter', 'tomber', 'finir', 'choisir', 'attendre', 'descendre', 'vendre', 'entendre', 'répondre', 'perdre'];

const indexes = new Map();
/** 動詞清單 → 變化形的索引（現在式、過去分詞） */
function indexOf(verbs) {
  const list = [...new Set([...Object.keys(IRREGULAR), ...Object.keys(DERIVED), ...COMMON, ...verbs.map(wordKey).filter(knowsVerb)])];
  const key = list.join('|');
  if (indexes.has(key)) return indexes.get(key);
  const finite = new Map();
  const participle = new Map();
  const put = (map, form, lemma) => map.set(form, [...new Set([...(map.get(form) ?? []), lemma])]);
  for (const lemma of list) {
    const info = verbInfo(lemma);
    for (let i = 0; i < 6; i++) {
      const form = present(info, i);
      put(finite, info.reflexive ? attach(CLITICS[i], form) : form, lemma);
      // payer：je paye、je paie 都對
      if (info.group === 'er' && /ay$/.test(erSpelling(info.inf).stem) && i !== 3 && i !== 4) put(finite, erSpelling(info.inf).stem + ENDINGS.er[i], lemma);
    }
    for (const [g, pl] of [['m', false], ['f', false], ['m', true], ['f', true]]) put(participle, agree(info.pp, g, pl), lemma);
  }
  const out = { finite, participle, list: new Set(list) };
  if (indexes.size > 200) indexes.clear();
  indexes.set(key, out);
  return out;
}

/**
 * 變化形 → 可能的原形（每一種是要一起有卡片的原形清單，第一種最常見）：
 * suis → [être]、[suivre]；ai mangé → [avoir, manger]；vais manger → [aller, manger]；viens de manger → [venir, manger]；
 * me suis levé → [être, se lever]…。participle: true 的是單獨一個過去分詞（mangé），要看句子裡有沒有助動詞。還原不了是空的。
 * verbs：另外認得的動詞（單字卡的動詞）。
 */
export function lemmatize(text, verbs = []) {
  const ix = indexOf(verbs);
  const words = wordKey(text).replace(/\s+/g, ' ').split(' ');
  const one = words.join(' ');
  const out = [];
  const add = (lemmas, participle = false) => {
    if (!out.some((o) => o.lemmas.join() === lemmas.join())) out.push({ lemmas, participle });
  };
  for (const l of ix.finite.get(one) ?? []) add([l]);
  // m'appelle 也可能是 appeler（Il m'appelle.）
  const clitic = /^(?:(me|te|se|nous|vous) |(m|t|s)')(.+)$/.exec(one);
  if (clitic && !clitic[3].includes(' ')) for (const l of ix.finite.get(clitic[3]) ?? []) add([l]);
  const body = clitic ? clitic[3].split(' ') : words;
  const head = ix.finite.get(body[0]) ?? [];
  const last = body.at(-1);
  const reflexiveOk = (l) => l.replace(REFLEXIVE, '');
  if (body.length === 2) {
    for (const aux of ['avoir', 'être'])
      if (head.includes(aux))
        for (const l of ix.participle.get(last) ?? []) {
          const { aux: want, reflexive } = verbInfo(l);
          // 有 me／te／se 時反身、不反身都可能（m'a regardé）；沒有時反身動詞不算。sortir 這類兩種助動詞都有
          if (reflexive ? clitic && aux === 'être' : aux === want || (aux === 'avoir' && BOTH_AUX.has(l)) || (clitic && aux === 'être')) add([aux, l]);
        }
    if (!clitic && head.includes('aller') && ix.list.has(last)) add(['aller', reflexiveOk(last)]);
  }
  if (!clitic && head.includes('venir')) {
    const m = /^\S+ (?:de |d')(\S+)$/.exec(one);
    if (m && ix.list.has(m[1])) add(['venir', m[1]]);
  }
  if (words.length === 1 && !clitic) for (const l of ix.participle.get(one) ?? []) if (!verbInfo(l).reflexive) add([l], true);
  return out;
}

/** 冠詞、所有格、指示形容詞、數量：後面的是名詞（la porte、deux entrées） */
const DETERMINERS = new Set(['un', 'une', 'des', 'du', 'de', 'd', 'au', 'aux', 'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'son', 'sa', 'ses', 'notre', 'nos', 'votre', 'vos', 'leur', 'leurs', 'ce', 'cet', 'cette', 'ces', 'quel', 'quelle', 'quels', 'quelles', 'le', 'la', 'les', 'l', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'plusieurs', 'quelques', 'chaque', 'à', 'sans', 'avec', 'pour', 'dans', 'sur', 'sous', 'par', 'chez']);
/** 句首的命令句後面接的受詞開頭（Ferme la porte.）；du、de 不算（Visite du musée「參觀」） */
const OBJECT_START = new Set(['un', 'une', 'le', 'la', 'les', 'l', 'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'son', 'sa', 'ses', 'notre', 'nos', 'votre', 'vos', 'leur', 'leurs', 'ce', 'cet', 'cette', 'ces']);
/** 動詞前面的主詞、代名詞、ne、疑問詞：後面一定是動詞 */
const BEFORE_VERB = new Set(['où', 'comment', 'quand', 'combien', 'je', 'j', 'tu', 'il', 'elle', 'on', 'nous', 'vous', 'ils', 'elles', 'ne', 'n', 'me', 'm', 'te', 't', 'se', 's', 'y', 'qui', 'ça', 'cela', 'c']);
/** 也是代名詞的（je la porte、je leur parle） */
const ARTICLE_OR_PRONOUN = new Set(['le', 'la', 'les', 'l', 'leur']);
/** 助動詞和過去分詞中間可以夾的字（je n'ai pas encore mangé、avez-vous bien dormi） */
const BETWEEN = new Set(['pas', 'jamais', 'déjà', 'bien', 'mal', 'beaucoup', 'trop', 'peu', 'encore', 'toujours', 'souvent', 'plus', 'rien', 'tout', 'vraiment', 'je', 'tu', 'il', 'elle', 'on', 'nous', 'vous', 'ils', 'elles', 't']);
/** 和名詞、形容詞同形的變化形（le lit「床」／il lit「讀」）。-er 動詞的單數（porte、marche、ferme）另外一律當成會同形 */
const HOMOGRAPHS = new Set(['bois', 'lit', 'lis', 'vis', 'sens', 'sort', 'cours', 'court', 'offre', 'offres', 'part', 'vois', 'tiens', 'dors', 'sers', 'sert', 'sors', 'savons', 'salons', 'rayons', 'jetons', 'coupons', 'talons', 'marrons', 'patient', 'résident', 'président', 'content', 'couvent', 'parent', 'excellent', 'fond', 'fonds', 'souffre', 'souffres', 'parcours', 'soutiens', 'combats', 'subit', 'mets', 'fait', 'dit', 'souris', 'produit', 'conduit', 'as', 'sommes', 'bats', 'finis', 'joint', 'peint', 'cuit', 'suit', 'ris', 'plais', 'craint', 'éteint', 'traduit', 'construit', 'écrit', 'décrit', 'inscrit']);

/** 主詞是名詞時也看得出是動詞的（Le train part.）。其他的不行：名詞後面常常是形容詞（une chambre double、un hôtel calme） */
const AFTER_NOUN = new Set(['part', 'arrive', 'ouvre', 'commence', 'finit', 'coûte', 'reste']);
/** 只會是動詞、不會是名詞或形容詞的 -er 單數（Paul habite à Paris.、Ma fille aime danser.）；沒列的照會同形處理 */
const VERB_ONLY = new Set('habite habites parle parles aime aimes mange manges travaille travailles regarde regardes écoute écoutes cherche cherches arrive arrives achète achètes étudie étudies donne donnes préfère préfères trouve trouves tourne tournes'.split(' '));
/** le 後面接時間、數字就不是受詞（Visite le samedi.、Fête le 14 juillet.） */
const TIME = new Set('lundi mardi mercredi jeudi vendredi samedi dimanche lundis mardis mercredis jeudis vendredis samedis dimanches week weekend après été jours matin soir midi jour mois semaine nuit janvier février mars avril mai juin juillet août septembre octobre novembre décembre premier'.split(' '));
/** 人稱代名詞前面有介系詞就不是主詞（Chez nous visite libre.） */
const PREPOSITIONS = new Set('à de chez pour avec sans sur par entre'.split(' '));
/** 句首的形容詞不是人名（Belle visite la semaine dernière.） */
const ADJECTIVES = new Set('bon bonne beau belle grand grande petit petite nouveau nouvelle premier première dernier dernière autre'.split(' '));
/** 和過去分詞同形的名詞（Vous avez permis ?「駕照」） */
const PP_NOUNS = new Set(['permis']);
/** 受詞代名詞：放在 avoir 前面時分詞可以跟著變（je l'ai prise） */
const OBJECT_BEFORE = new Set(['l', 'la', 'les', 'me', 'm', 'te', 't', 'nous', 'vous', 'que', 'qu']);

/**
 * lemmas 裡寫的變化形（entry）在這一句（sentence）裡確定是動詞、而且還原後的原形都在 known 裡，就回傳那組原形；不然 null。
 * 變化形常和名詞同形（la grande porte「門」／il porte「穿」），不能因為有 porter 的卡就放過沒有卡的「門」：
 * - 句子裡要真的有這個寫法；前面是冠詞、所有格、數字的不算。
 * - 會和名詞同形的（-er 動詞的單數、lit、part…），前面要是主詞、代名詞、疑問詞、句中的人名，或在句首（逗號、句號後面也算）
 *   而且後面接受詞的冠詞；前面是名詞卡（nouns）的只認 AFTER_NOUN 那幾個。
 * - 過去分詞要接在助動詞後面，而且助動詞對（est mort 是 mourir；est ouvert 是形容詞，不算 ouvrir）；avoir 後面的分詞沒有受詞代名詞在前面時不會變。
 * 判斷不了就當作還原不了：檢查照樣報錯，作者改寫原形就好。
 */
export function lemmaInSentence(entry, sentence, known, { verbs = [], nouns = new Set() } = {}) {
  const cut = (s) => String(s).normalize('NFC').split(/[^\p{L}]+/u).filter(Boolean);
  const raw = [];
  const starts = [];
  const inverted = [];
  const digits = [];
  const s = String(sentence).normalize('NFC');
  for (const m of s.matchAll(/\p{L}+/gu)) {
    const before = s.slice(0, m.index).replace(/[\s"«“]+$/u, '');
    starts.push(before === '' || /[,.;:!?…—–]$/u.test(before));
    digits.push(/\d\s*$/.test(s.slice(0, m.index)));
    raw.push(m[0]);
    // 倒裝（As-tu faim ?、Que fait-il ?）：一定是動詞
    inverted.push(/^-(?:t-)?(?:je|tu|ils?|elles?|on|nous|vous|ce)(?!\p{L})/iu.test(s.slice(m.index + m[0].length)));
  }
  const text = raw.map(wordKey);
  const want = cut(entry).map(wordKey);
  if (!want.length) return null;
  const at = text.flatMap((_, i) => (want.every((w, j) => text[i + j] === w) ? [i] : []));
  const isVerbAt = (i, strict) => {
    const prev = text[i - 1];
    // 介系詞＋代名詞（chez nous visite libre）、rendez-vous 的 vous 不是主詞
    const before = (j) => BEFORE_VERB.has(text[j]) && !(text[j] === 'vous' && text[j - 1] === 'rendez') && !(strict && ['elle', 'elles', 'nous', 'vous'].includes(text[j]) && PREPOSITIONS.has(text[j - 1]));
    // 句首的命令句（Ferme la porte.）：後面要接受詞的冠詞；Petite ferme、Porte 12 不算
    const object = OBJECT_START.has(text[i + 1]) && !starts[i + 1] && !TIME.has(text[i + 2]) && !digits[i + 2];
    if (inverted[i] && text[i] !== 'rendez') return true;
    // Le musée ferme à six heures.、Le magasin ferme le lundi.（un matelas ferme 不算）
    if (text[i] === 'ferme' && nouns.has(prev) && ((text[i + 1] === 'à' && text.slice(i + 2, i + 4).some((w) => ['h', 'heure', 'heures', 'midi', 'minuit'].includes(w))) || (text[i + 1] === 'le' && TIME.has(text[i + 2])))) return true;
    if (starts[i]) return !strict || object;
    if (/^quel/.test(prev) && (text[i] === 'est' || text[i] === 'sont')) return true;
    if (DETERMINERS.has(prev)) return ARTICLE_OR_PRONOUN.has(prev) && !starts[i - 1] && before(i - 2);
    if (!strict || before(i - 1) || (nouns.has(prev) && AFTER_NOUN.has(text[i]))) return true;
    // 人名（Avec Léa, Paul porte un manteau.）；大寫不一定是人名（De Paris visite à Versailles.），後面要接受詞的冠詞
    return /^\p{Lu}\p{Ll}/u.test(raw[i - 1]) && !known.has(prev) && !ADJECTIVES.has(prev) && object;
  };
  /** i 這個過去分詞的助動詞（中間只能夾副詞、倒裝的主詞）：avoir、être 或 null */
  const auxBefore = (i) => {
    for (let k = i - 1; k >= 0; k--) {
      if (IRREGULAR.avoir.present.includes(text[k])) return 'avoir';
      if (IRREGULAR.être.present.includes(text[k])) return 'être';
      if (!BETWEEN.has(text[k])) return null;
    }
    return null;
  };
  for (const { lemmas, participle } of lemmatize(entry, verbs)) {
    if (!lemmas.every((l) => known.has(l))) continue;
    const last = verbInfo(lemmas.at(-1));
    if (participle) {
      const fits = (i) => {
        const aux = auxBefore(i);
        if (!aux || (aux !== last.aux && !BOTH_AUX.has(last.inf))) return false;
        // c'est entrée libre「免費入場」：c'est 後面不是複合過去式
        if (aux === 'être') return !text.some((w, x) => x < i && x > i - 4 && ['c', 'ce'].includes(w) && IRREGULAR.être.present.includes(text[x + 1]));
        if (PP_NOUNS.has(text[i])) return BEFORE_VERB.has(text[i - 2]) && OBJECT_START.has(text[i + 1]);
        const k = text.findLastIndex((w, x) => x < i && IRREGULAR.avoir.present.includes(w));
        return text[i] === last.pp || OBJECT_BEFORE.has(text[k - 1]);
      };
      if (at.some(fits)) return lemmas;
      continue;
    }
    const strict = lemmas.length === 1 && want.length === 1 && !VERB_ONLY.has(want[0]) && (HOMOGRAPHS.has(want[0]) || (last.group === 'er' && !/(?:ez|ent)$/.test(want[0])) || (last.group !== 'irr' && /(?:[^s]ons|is)$/.test(want[0])));
    if (at.some((i) => isVerbAt(i, strict))) return lemmas;
    // ai mangé 中間夾了 pas、déjà：兩個字分開找
    if (lemmas.length === 2 && want.length === 2 && ['avoir', 'être'].includes(lemmas[0]) && text.some((w, i) => w === want[1] && text.slice(0, i).includes(want[0]) && auxBefore(i) === lemmas[0])) return lemmas;
  }
  return null;
}
