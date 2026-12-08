/**
 * 內容檢查的規則表（tools/check-fr.mjs 用）：語言中立的排版規則（SPELLING_RULES）、法文規則（FRENCH_RULES）、簡體字、大陸用語、功能詞。
 * 法文規則（F-02）：省略、縮合、母音前的變形、冠詞與陰陽性、否定後的 de、重音與拼字、倒裝的 -t-、數字、大小寫、
 * 標點前的空格與 « »、念法標記、縮寫與符號要有 say；F-04 加聽寫題念法一樣的寫法要有 accept。
 * 冠詞、省略、連音的判斷和網站共用 src/lib/french.mjs；縮寫的清單和語音的念法共用 src/lib/say.mjs；
 * 聽寫出哪些句子、念法一樣的寫法和網站的聽寫共用 src/lib/dictation-source.mjs。
 * 審稿抓到的錯一律加進這裡：每條附做錯的例子（bad）和不能報錯的例子（good），tests/check-fr.test.ts 會跑；
 * 正確的句子放 tests/check-fr-corpus.test.ts（0 誤報），做錯的 fixture 放 tests/fixtures/content/fr-*.txt（tools/prove-checks.mjs）。
 */
import { OTHER_APOSTROPHES } from '../src/lib/text.mjs';
import { FEMININE_FORMS, VOWEL_FORMS, buildLexicon, contract, elisionBefore, erVerbForms, isHAspire, liaisonBefore, negativeDe, wordKey } from '../src/lib/french.mjs';
import { ABBREVIATION } from '../src/lib/say.mjs';
import { acceptCovers, dictationCandidate, sameSoundAlternative, sameSoundSpots } from '../src/lib/dictation-source.mjs';

export { ABBREVIATION };

/**
 * 文字規則：pattern 找到的地方用 fix 換掉就是對的寫法。只套用在法文欄位（fr、選項、[[ ]] 裡的字）。
 * bad：一定要報錯的寫法；good：不能報錯的寫法（審稿抓到誤報時加進來）。
 */
export const SPELLING_RULES = [
  {
    id: 'fullwidth-punct',
    title: '法文用半形標點',
    pattern: /[，。？！：；（）「」]/gu,
    fix: (m) => ({ '，': ',', '。': '.', '？': '?', '！': '!', '：': ':', '；': ';', '（': '(', '）': ')', '「': '"', '」': '"' })[m] ?? m,
    message: '法文的句子用半形標點（, . ? ! : ;）',
    bad: ['Bonjour，ça va？'],
    good: ['Bonjour, ça va ?'],
  },
  {
    id: 'punct-space',
    title: '標點後面空一格',
    pattern: /[,;:!?](?=\p{L})/gu,
    fix: (m) => `${m} `,
    message: '逗號、問號、驚嘆號、分號、冒號後面接字要空一格',
    bad: ['Bonjour !Ça va ?', 'Oui,merci.'],
    good: ['Bonjour ! Ça va ?', 'Oui, merci.', "Aujourd'hui"],
  },
  {
    // 撇號的寫法和詞塊接合、比對用的是同一組（src/lib/text.mjs 的 APOSTROPHES）：直的以外的四種都報錯
    id: 'apostrophe-typographic',
    title: '用直的撇號',
    pattern: new RegExp(`[${OTHER_APOSTROPHES}]`, 'gu'),
    fix: () => "'",
    message: "撇號一律用直的 '（彎的 ’ ‘、全形 ＇、ʼ 都改成直的：寫法一致，念讀、搜尋、作答比對才一樣）",
    bad: ['Je m’appelle Léa.', 'l’ami', 'l‘ami', 'J＇aime le café.', 'lʼami'],
    good: ["Je m'appelle Léa.", "l'ami", "Aujourd'hui"],
  },
  {
    id: 'spacing',
    title: '空白',
    pattern: /^\s+|\s+$| {2,}|\s+(?=[,.])/gu,
    fix: (m, ...rest) => {
      const at = rest[rest.length - 2];
      const all = rest[rest.length - 1];
      if (at === 0 || at + m.length === all.length) return '';
      return /^ {2,}$/.test(m) ? ' ' : '';
    },
    message: '前後不留空白、不連續兩個空白；逗號、句號前面不空格（? ! : ; 前面要空一格，由法文規則 punct-fr 檢查）',
    bad: ['Merci .', 'Bonjour  Léa.', ' Merci', 'Oui , merci.'],
    good: ['Merci.', 'Bonjour ! Et vous ?', 'Oui, merci.', 'Enchanté.'],
  },
];

/**
 * 只有簡體字才這樣寫的常用字（台灣不用）。只收這種字：台、里、后、干、只、余、云、几、于、斗、才、面、
 * 胜（胜肽）、丰（丰采）這類台灣也會寫的字不收，免得誤報。中文欄位出現這些字就要改成繁體。
 */
export const SIMPLIFIED_ONLY =
  '们这说时会东车门个为学习语话请谢见对还没过点钱买卖饭馆欢乐书长开关问间听读写认识让给从来两万与业丝丢严丧临丽举么义乌乔乡乱争亏亚产亲亿仅仓仪价众优伞伟传伤伦伪体侠侣侦侧侨俭债倾偿储儿兑党兰兴养兽冈军农冯冲决况冻净凉减凑凤凭凯击刘则刚创删别剂剑剧劝办务动励劲劳势区医华协单卢卫却厂厅历压厌厕厨县参双发变叙叠号叹吓吕吗启吴员呜响哑唤喷团园围国图圆圣场坏块坚坛坟坠垒墙壮声壳处备复头夹夺奋奖妆妇妈娱婴孙宁宝实宠审宪宽宾寻导寿将尔尘尝层届属岁岂岛岭峡币帅师帐带帮广庄庆库应庙废异弃张弹归当录彻径忆忧怀态怜总恋恶恳悬惊惨惯愿戏战执扩扫扬扰抢护报担拟拥择挤挥损换据摄摆摇携敌数断无旧显晓暂术机杀杂权条杨极构枪标树样桥档梦检楼欧毕气汇汉汤沟泪泽洁浅测济浓涛润涨渐湾湿满滚灭灯灵灾炉热爱爷牵犹独狮猪献环现电画畅疗疯盐监盖盘着矿码砖础确碍礼祸离种积称稳穷窃竞笔签简粮紧纠红约级纪纯纸线练组细织终绍经结绕绘络绝统继绩续维绿编缓缘网罗罚职联聪肠肤脑脚脸艺节苏苹药获营蓝虑虽虾补装观规视览觉计订讨训议讯记讲许论设访证评诉词译试诗诚询该详误课谁调谈谊贝负财责败货质购贵费贺资赏赛赢赵赶趋跃践转轮软轻载较辆输辞边达迁运进远违连迟选递遗邮邻郑酱释钟钢钥铁铃银铺链销锁锅错键镇镜闪闭闲闹闻阅队阳阴阵阶际陆陈险随隐难雾韩页顶项顺须顾顿预领频题颜额风飞饮饱饼马驶驾验骑鱼鲜鸟鸡鸭麦龙齐齿账饿辅虚缩浏贸赠贴贷赔赚踪轨辉辈驻骗骤鲁鹅龄龟灿烁烦烧烫狱猫琼痒皱盏矫硕窍竖笋筛筹粤纬纲纳纵纷纺绅绒绣绳绷绸缀缆缎缔缕缚缝缠缴罢翘耸胆胶脏舆舱艰芜苍茎荣荧莲莹萤萧蕴蝇蝉蜗衬袜袭裤讥讳讶讼诀诊诫诬诵诺谅谎谐谓谚谜谦谬谴贞贤贬贮贱贿赁赂赌赎赐赖赞赡跷踊轧轰轴轿辖辗辙辩迈迹逊逻遥邓酝酿鉴钉钓钙钞钦钩钮钳铜铝铭铲锈锋锐锡锣锤锦锯锻镀镑闯闷闸阁阐阔陕陨隶雏韦韧韵颁颂颅颇颈颊颖颗颠颤飘饪饲饶饺馅驯驰驱驳驴驼骂骄骆骏鸥鸦鸽鸿鹃鹊鹏鹤鹰黄柠篮尽弯壶樱铅葱炖烩萝';

/**
 * 大陸用語 → 台灣用語（中文欄位）。只收「台灣不這樣說、也沒有別的意思」的詞：
 * 「早上好」（今天早上好冷）、「默認」（默許）、「土豆」（台語的花生）、「信息」「網絡」這類台灣也會出現的詞不收，免得誤報。
 */
export const MAINLAND_TERMS = {
  視頻: '影片', 軟件: '軟體', 出租車: '計程車', 公交車: '公車', 酸奶: '優格', 西紅柿: '番茄',
  打車: '叫車', 短信: '簡訊', 博客: '部落格', 鼠標: '滑鼠', 激光: '雷射', 冰激凌: '冰淇淋',
};

/**
 * 功能詞：冠詞（含縮合冠詞 du、au、aux）、介系詞、人稱代名詞（含反身代名詞、y、en）、連接詞、否定詞。
 * 這些字不必做單字卡；其他的字（包括 être、avoir、bonjour、très）都要有單字卡才能出現在課文裡。
 * lemmas 寫原形：l' 寫 le、j' 寫 je、d' 寫 de、qu' 寫 que、n' 寫 ne（省略的寫法也收，免得寫成省略形就報錯）。
 * 內容卡改不到這個檔（tools/），要加字請開程式卡。
 */
export const FUNCTION_WORDS = new Set([
  'le', 'la', 'les', "l'", 'un', 'une', 'des', 'du', 'au', 'aux',
  'de', "d'", 'à', 'en', 'dans', 'sur', 'sous', 'avec', 'pour', 'par', 'chez', 'sans', 'entre', 'vers',
  'je', "j'", 'tu', 'il', 'elle', 'on', 'nous', 'vous', 'ils', 'elles',
  'me', "m'", 'te', "t'", 'se', "s'", 'lui', 'leur', 'y', 'moi', 'toi', 'soi', 'eux',
  'et', 'ou', 'mais', 'que', "qu'", 'ne', "n'", 'pas',
  // 指示形容詞與所有格（F-02：和冠詞一樣由 src/lib/french.mjs 推導；原形寫陽性單數 ce、mon，其他寫法也收）
  'ce', "c'", 'cet', 'cette', 'ces', 'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'son', 'sa', 'ses', 'notre', 'nos', 'votre', 'vos', 'leurs',
]);

/* ================= 法文規則（F-02） ================= */

const LETTER = '\\p{L}';
/** 字的開頭：前面不是字母、撇號、連字號（Prends-le、Puis-je 的 le、je 不算） */
const START = `(?<![${LETTER}'’\\-])`;
/** 下一個字（看開頭決定省略、冠詞）：放在前瞻裡，不吃掉，下一次比對還能從它開始 */
const NEXT = `(?= +([${LETTER}][${LETTER}'’\\-]*))`;
const rx = (src, flags = 'giu') => new RegExp(src, flags);

/** 建議的寫法照原本的大小寫：句首的 Le ami → L'ami、Ca va → Ça va、CAFE → CAFÉ */
export function matchCase(src, out) {
  if (src.length > 1 && src === src.toUpperCase() && src !== src.toLowerCase()) return out.toUpperCase();
  return /^\p{Lu}/u.test(src) ? out[0].toUpperCase() + out.slice(1) : out;
}
/** 字的第一段（撇號、連字號以前）：est-ce → est、hors-d'œuvre → hors */
const head = (w) => wordKey(w).split(/['\-]/)[0];
/** 大寫的 H 開頭（人名、地名：de Hugo、d'Hugo 都有人寫）：省略、母音前的變形不檢查 */
const capitalH = (w) => /^H/.test(w);
/** 下一個字要不要省略（加上單字卡標的 h aspiré） */
const vowelNext = (w, ctx) => !capitalH(w) && elisionBefore(w, { hAspire: ctx.hAspire });
/** 這個字在字典裡是哪個陰陽性的名詞（兩種都有、或不是名詞時 null） */
function nounGender(word, ctx) {
  const g = new Set((ctx.lexicon?.get(wordKey(word)) ?? []).filter((e) => e.pos === 'noun' && e.gender).map((e) => e.gender));
  return g.size === 1 ? [...g][0] : null;
}
/** 這個字在字典裡是名詞（單字卡的原形、複數、陰性形）：沒有字典時不知道，當作不是 */
const isNoun = (word, ctx) => (ctx.lexicon?.get(wordKey(word)) ?? []).some((e) => e.pos === 'noun');
/** 從 start 到下一個字 next 的結尾（中間的空格照原文）：「au aéroport」「de la viande」 */
const through = (text, start, next) => text.slice(start, text.indexOf(next, start) + next.length);

/* ---------- 省略 ---------- */
const ELIDED = { le: "l'", la: "l'", je: "j'", me: "m'", te: "t'", se: "s'", de: "d'", ne: "n'", que: "qu'", jusque: "jusqu'", lorsque: "lorsqu'", puisque: "puisqu'", ce: "c'", si: "s'" };
const UNELIDED = { l: 'le', j: 'je', m: 'me', t: 'te', s: 'se', d: 'de', n: 'ne', qu: 'que', jusqu: 'jusque', lorsqu: 'lorsque', puisqu: 'puisque' };
/** ce 只在 être（c'est、c'était）與 en（c'en est trop）前面省略；其他母音前是 cet（母音前的變形） */
const CE_ELIDES = new Set(['est', 'était', 'étaient', 'eût', 'eut', 'en']);

function elision(text, ctx) {
  const out = [];
  for (const m of text.matchAll(rx(`${START}(le|la|je|me|te|se|de|ne|que|jusque|lorsque|puisque|ce|si)${NEXT}`))) {
    const [, w, next] = m;
    const lw = w.toLowerCase();
    const h = head(next);
    let elide;
    if (lw === 'ce') elide = CE_ELIDES.has(h);
    else if (lw === 'si') elide = h === 'il' || h === 'ils';
    // l'un、l'une 是代名詞；le un、la une（數字一、報紙的頭版）照寫
    else if ((lw === 'le' || lw === 'la') && (h === 'un' || h === 'une')) elide = false;
    else elide = vowelNext(next, ctx);
    if (!elide) continue;
    const end = text.indexOf(next, m.index + w.length) + next.length;
    out.push({
      index: m.index,
      found: text.slice(m.index, end),
      fix: `${matchCase(w, ELIDED[lw])}${next}`,
      message: `${lw} 遇到母音或 h muet 開頭的字要省略成 ${ELIDED[lw]}，直接接下一個字（h aspiré 與 onze、oui、yaourt 這類例外不省略）`,
    });
  }
  // 撇號後面空格：Je m' appelle → Je m'appelle
  for (const m of text.matchAll(rx(`(?<![${LETTER}])(l|j|m|t|s|d|n|c|qu|jusqu|lorsqu|puisqu|quelqu|presqu)' +(?=[${LETTER}])`)))
    out.push({ index: m.index, found: m[0], fix: `${m[1]}'`, message: "省略的字直接接下一個字，撇號後面不空格（Je m'appelle、l'ami）" });
  // 省略了，下一個字卻是子音或 h aspiré：l'haricot → le haricot、l'onze → le onze
  for (const m of text.matchAll(rx(`(?<![${LETTER}])(l|j|m|t|s|d|n|qu|jusqu|lorsqu|puisqu)'(?=([${LETTER}][${LETTER}'’\\-]*))`))) {
    const next = m[2];
    if (capitalH(next) || elisionBefore(next, { hAspire: ctx.hAspire })) continue;
    const full = UNELIDED[m[1].toLowerCase()];
    const word = full === 'le' && nounGender(next, ctx) === 'f' ? 'la' : full;
    out.push({ index: m.index, found: `${m[0]}${next}`, fix: `${matchCase(m[1], word)} ${next}`, message: `${next} 是子音或 h aspiré 開頭（le héros、la honte、le onze）：前面不省略` });
  }
  return out;
}

/* ---------- 縮合 ---------- */
/** de le lui dire、à les y emmener：le、les 是代名詞 */
const PRONOUNS_AFTER = new Set(['lui', 'leur', 'y', 'en']);
/** au et à la、du un au deux（數字）：au、du 後面不是名詞，不檢查 */
const NOT_NOUN_NEXT = new Set(['et', 'ou', 'à', 'au', 'aux', 'en', 'avec', 'a', 'est', 'était', 'un', 'une']);
/** 地名前面的 à、de（au、du 接大寫開頭的地名時的訊息） */
const PLACE_AU = '地名前面：複數用 aux（aux États-Unis），陰性或母音開頭的國名用 en（en Italie、en Iran），城市用 à（à Amsterdam）';
const PLACE_DU = "地名前面：複數用 des（des États-Unis），母音開頭的國名、城市用 d'（Je viens d'Italie、d'Iran、d'Amsterdam；「…的」要冠詞時寫 de l'Italie）";
/** 複數的地名（母音開頭）：查不到單字卡時看這張表（Émirats arabes unis 只比得到第一個字） */
const PLURAL_PLACES = new Set(['émirats', 'antilles', 'açores', 'indes', 'îles']);
/**
 * 這個地名是不是複數：單字卡寫了 number: "pl"（États-Unis）、在 PLURAL_PLACES，或有連字號、頭尾都是 s 結尾（États-Unis）。
 * Aix-en-Provence、Athènes 這類城市不算（結尾的 s、x 不一定是複數）。
 */
function pluralPlace(name, nouns) {
  if (nouns.some((e) => e.number === 'pl')) return true;
  const parts = wordKey(name).split('-');
  return PLURAL_PLACES.has(parts[0]) || (parts.length > 1 && /s$/.test(parts[0]) && /s$/.test(parts[parts.length - 1]));
}
function contraction(text, ctx) {
  const out = [];
  for (const m of text.matchAll(rx(`${START}(à|de)( +)(le|les)${NEXT}`))) {
    const [, prep, sp, art, next] = m;
    const k = wordKey(next);
    if (PRONOUNS_AFTER.has(k)) continue;
    // à le hôtel、de le ami：le 先省略成 l'（à l'hôtel、de l'ami）就不縮合，由「省略」報，不同時建議 au、du
    if (art.toLowerCase() === 'le' && vowelNext(next, ctx)) continue;
    const entries = ctx.lexicon?.get(k) ?? [];
    // Je suis content de le voir：le、les 是受詞代名詞，後面是動詞原形（單字卡是動詞，或看起來是 -er、-ir、-re、-oir 的原形）
    if (entries.some((e) => e.pos === 'verb')) continue;
    const noun = entries.some((e) => e.pos === 'noun') || /^\p{Lu}/u.test(next);
    if (!noun && /(?:er|ir|re|oir)$/.test(k)) continue;
    out.push({
      index: m.index,
      found: `${prep}${sp}${art}`,
      fix: matchCase(prep, contract(prep, art)),
      message: 'à＋le → au、à＋les → aux、de＋le → du、de＋les → des（le、les 是代名詞、後面接動詞原形時不縮合：de le voir）',
    });
  }
  // au、du 接母音或 h muet：le 要先省略成 l'，就不能縮合（au aéroport → à l'aéroport、du argent → de l'argent）；
  // 大寫開頭的地名另外看：複數用 aux／des（aux États-Unis），陰性或母音開頭的國名用 en／d'（en Italie、d'Italie）
  for (const m of text.matchAll(rx(`${START}(au|du)${NEXT}`))) {
    const [, w, next] = m;
    if (NOT_NOUN_NEXT.has(head(next)) || !vowelNext(next, ctx)) continue;
    const lw = w.toLowerCase();
    const found = through(text, m.index, next);
    const nouns = (ctx.lexicon?.get(wordKey(next)) ?? []).filter((e) => e.pos === 'noun');
    // 大寫開頭、又不是單字卡上的普通名詞（opéra 的卡是小寫：au Opéra → à l'Opéra 照一般名詞）：當成地名
    if (/^\p{Lu}/u.test(next) && !nouns.some((e) => /^\p{Ll}/u.test(e.lemma))) {
      const rule = lw === 'au' ? PLACE_AU : PLACE_DU;
      if (pluralPlace(next, nouns)) {
        const right = lw === 'au' ? 'aux' : 'des';
        out.push({ index: m.index, found, fix: `${matchCase(w, right)} ${next}`, message: `${next} 是複數的地名：${lw} 要改成 ${right}（${right} ${next}）。${rule}` });
      } else {
        const right = lw === 'au' ? 'en ' : "d'";
        out.push({ index: m.index, found, fix: `${matchCase(w, right)}${next}`, message: `${next} 是母音開頭的地名，前面不用 ${lw}（${lw} 是 ${lw === 'au' ? 'à＋le' : 'de＋le'}）。${rule}` });
      }
      continue;
    }
    const right = lw === 'au' ? "à l'" : "de l'";
    out.push({
      index: m.index,
      found,
      fix: `${matchCase(w, right)}${next}`,
      message: `${lw} 是 ${lw === 'au' ? 'à le' : 'de le'} 縮合來的；${next} 是母音或 h muet 開頭，le 要先省略成 l'，就不縮合：${right}${next}（à l'aéroport、de l'argent）`,
    });
  }
  return out;
}

/* ---------- 母音前的變形 ---------- */
/** ce à quoi、ce en quoi、ce avec quoi、ce après quoi：ce 是代名詞（比整個字：ce après-midi 是名詞，要寫 cet après-midi） */
const CE_PRONOUN_NEXT = new Set(['à', 'au', 'aux', 'avec', 'en', 'entre', 'envers', 'auprès', 'où', 'après', 'avant', 'autour']);
const VOWEL_BACK = Object.fromEntries(Object.entries(VOWEL_FORMS).map(([k, v]) => [v, k]));
function vowelForm(text, ctx) {
  const out = [];
  // ma amie → mon amie（h aspiré 照樣 ma：ma honte）
  for (const m of text.matchAll(rx(`${START}(ma|ta|sa)${NEXT}`))) {
    const [, w, next] = m;
    if (!vowelNext(next, ctx)) continue;
    const right = { ma: 'mon', ta: 'ton', sa: 'son' }[w.toLowerCase()];
    out.push({ index: m.index, found: `${w} ${next}`, fix: `${matchCase(w, right)} ${next}`, message: `陰性名詞是母音或 h muet 開頭時，${w.toLowerCase()} 要改成 ${right}（mon amie、son école；h aspiré 照樣用 ma：ma honte）` });
  }
  // ce homme → cet homme、ce après-midi → cet après-midi（陰性的 ce amie 由「冠詞與陰陽性」報 cette）
  for (const m of text.matchAll(rx(`${START}(ce)${NEXT}`))) {
    const [, w, next] = m;
    if (CE_ELIDES.has(head(next)) || CE_PRONOUN_NEXT.has(wordKey(next)) || !vowelNext(next, ctx) || nounGender(next, ctx) === 'f') continue;
    out.push({ index: m.index, found: `${w} ${next}`, fix: `${matchCase(w, 'cet')} ${next}`, message: '陽性名詞（或形容詞）是母音或 h muet 開頭時，ce 要改成 cet（cet homme、cet ami；h aspiré 照樣用 ce：ce héros）' });
  }
  // un beau ami → un bel ami、le nouveau an → le nouvel an、un vieux homme → un vieil homme：後面要是陽性名詞（查得到單字卡）。
  // Le nouveau arrive.、Le vieux habite ici. 的 nouveau、vieux 本身當名詞用，後面是動詞：不換形
  for (const m of text.matchAll(rx(`${START}(?:un|le|ce|cet|mon|ton|son|notre|votre|leur|quel|chaque|aucun|du|au|tout) +(beau|nouveau|vieux|fou|mou)${NEXT}`))) {
    const [all, adj, next] = m;
    if (!isNoun(next, ctx) || nounGender(next, ctx) === 'f' || !vowelNext(next, ctx)) continue;
    const right = VOWEL_FORMS[adj.toLowerCase()];
    out.push({ index: m.index + all.length - adj.length, found: `${adj} ${next}`, fix: `${matchCase(adj, right)} ${next}`, message: `${adj.toLowerCase()} 放在母音或 h muet 開頭的陽性名詞前面要改成 ${right}（un bel ami、le nouvel an、un vieil homme）` });
  }
  // 反過來：cet garçon → ce garçon、un bel garçon → un beau garçon、cet héros → ce héros；
  // 陰性名詞前面：cet table 是陰陽性錯了，由「冠詞與陰陽性」報 cette；bel table → belle table
  for (const m of text.matchAll(rx(`${START}(cet|bel|nouvel|vieil|fol|mol)${NEXT}`))) {
    const [, w, next] = m;
    const lw = w.toLowerCase();
    if (capitalH(next) || elisionBefore(next, { hAspire: ctx.hAspire })) continue;
    const feminine = nounGender(next, ctx) === 'f';
    if (feminine && lw === 'cet') continue;
    const right = lw === 'cet' ? 'ce' : feminine ? FEMININE_FORMS[VOWEL_BACK[lw]] : VOWEL_BACK[lw];
    out.push({ index: m.index, found: `${w} ${next}`, fix: `${matchCase(w, right)} ${next}`, message: `${lw} 只用在母音或 h muet 開頭的字前面；${next} 前面用 ${right}` });
  }
  return out;
}

/* ---------- 冠詞與陰陽性 ---------- */
const ARTICLE_GENDER = { le: 'm', un: 'm', du: 'm', au: 'm', ce: 'm', cet: 'm', mon: 'm', ton: 'm', son: 'm', la: 'f', une: 'f', cette: 'f', ma: 'f', ta: 'f', sa: 'f' };
const OTHER_GENDER = { le: 'la', la: 'le', un: 'une', une: 'un', du: 'de la', au: 'à la', ce: 'cette', cet: 'cette', cette: 'ce', mon: 'ma', ma: 'mon', ton: 'ta', ta: 'ton', son: 'sa', sa: 'son' };
function articleGender(text, ctx) {
  const out = [];
  // 同形不同性的原形（livre 書／livre 磅）沒寫卡片 id：不知道是哪一張
  for (const a of ctx.ambiguous ?? [])
    out.push({
      index: -1,
      found: a.lemma,
      message: `「${a.lemma}」有陰陽性不同的卡（${a.cards.map((c) => `${c.id} ${c.gender}.${c.zh ? ` ${c.zh}` : ''}`).join('、')}）：lemmas 寫卡片 id，才知道是哪一個、冠詞對不對`,
    });
  for (const m of text.matchAll(rx(`${START}(le|la|un|une|du|au|ce|cet|cette|mon|ton|son|ma|ta|sa)${NEXT}`))) {
    const [, w, next] = m;
    const art = w.toLowerCase();
    // 沒有這一句的 lemmas 時，le、la 也可能是受詞代名詞（Je la porte）：不檢查
    if (!ctx.fromLemmas && (art === 'le' || art === 'la')) continue;
    const entries = (ctx.lexicon?.get(wordKey(next)) ?? []).filter((e) => e.pos === 'noun' && e.gender);
    if (!entries.length) continue;
    const vowel = vowelNext(next, ctx);
    // 母音前由別條規則報、或本來就對：le ami、la école（省略）；mon amie、son école（陰性母音前的 mon）；
    // ma ami（母音前的變形：mon ami）；du eau、au école（縮合：de l'eau、à l'école）
    if (['le', 'la', 'mon', 'ton', 'son', 'ma', 'ta', 'sa', 'du', 'au'].includes(art) && vowel) continue;
    if (entries.some((e) => e.gender === ARTICLE_GENDER[art])) continue;
    let right = OTHER_GENDER[art];
    if (right === 'ce' && vowel) right = 'cet';
    if ((right === 'ma' || right === 'ta' || right === 'sa') && vowel) continue;
    // du eau → de l'eau、au école → à l'école（陰性的 la 遇到母音也要省略）
    if (vowel && right.endsWith(' la')) right = `${right.slice(0, -2)}l'`;
    const e = entries[0];
    out.push({
      index: m.index,
      found: `${w} ${next}`,
      fix: `${matchCase(w, right)}${right.endsWith("'") ? '' : ' '}${next}`,
      message: `${next} 是${e.gender === 'f' ? '陰性' : '陽性'}（單字卡 ${e.id ?? e.lemma}）：冠詞要用 ${right}`,
    });
  }
  return out;
}

/* ---------- 否定後的 de ---------- */
/**
 * 直接受詞的動詞（avoir、manger、boire、prendre、vouloir、acheter、faire、commander）否定以後，un、une、des、du、de la、de l'
 * 變成 de／d'。être 不變（Ce n'est pas un livre、Ce n'est pas du pain）；venir de 的 du 是 de＋le（Je ne viens pas du Japon）。
 */
export const NEGATION_DE_VERBS = new Set(
  `ai as a avons avez ont avais avait avions aviez avaient aurai auras aura aurons aurez auront aurais aurait aurions auriez auraient avoir eu aie aies ait ayons ayez aient
   mange manges mangeons mangez mangent mangeais mangeait mangions mangiez mangeaient mangerai mangeras mangera mangerons mangerez mangeront mangerais mangerait manger mangé
   bois boit buvons buvez boivent buvais buvait buvions buviez buvaient boirai boiras boira boirons boirez boiront boirais boirait boire bu
   prends prend prenons prenez prennent prenais prenait prenions preniez prenaient prendrai prendras prendra prendrons prendrez prendront prendrais prendrait prendre pris
   veux veut voulons voulez veulent voulais voulait voulions vouliez voulaient voudrai voudras voudra voudrons voudrez voudront voudrais voudrait voudrions voudriez voudraient vouloir voulu
   achète achètes achetons achetez achètent achetais achetait achetions achetiez achetaient achèterai achèteras achètera achèterons achèterez achèteront achèterais achèterait acheter acheté
   fais fait faisons faites font faisais faisait faisions faisiez faisaient ferai feras fera ferons ferez feront ferais ferait faire
   commande commandes commandons commandez commandent commandais commandait commanderai commandera commanderons commanderez commanderont commanderais commanderait commander commandé`
    .split(/\s+/)
    .filter(Boolean),
);
const CLITICS = "(?:(?:me|te|se|nous|vous|le|la|les|lui|leur|y|en) +|(?:m|t|s|l)')*";
/** 否定後的冠詞：une 比 un 先比，後面要空一格才是下一個字（de lait 不是 de la＋it）；de l' 直接接下一個字 */
const NEG_ARTICLE = `(?:(une|un|des|du|de +la)(?= +([${LETTER}][${LETTER}'’\\-]*))|(de +l')(?=([${LETTER}][${LETTER}'’\\-]*)))`;
/**
 * pas un／une＋這些字是強調「一個也沒有」，un、une 照寫：pas un seul euro、pas une seule minute、Je n'ai pas une minute
 * （一分鐘也沒有）、pas un mot、pas un sou、Il n'y a pas un nuage
 */
const EMPHATIC_AFTER_UN = new Set(['seul', 'seule', 'minute', 'seconde', 'instant', 'moment', 'mot', 'sou', 'centime', 'euro', 'rond', 'goutte', 'bruit', 'nuage']);
/** Il n'y a pas un chat（一個人也沒有）、pas une âme：只有 il n'y a 後面是成語；Je n'ai pas un chat 照樣要改成 de chat */
const NOBODY_AFTER_IL_Y_A = new Set(['chat', 'âme']);
const IL_Y_A_PAS = /(?:^|[^\p{L}])n'y +(?:a|avait|aura|aurait) +pas +$/iu;
/** 這一句從哪裡開始（. ! ? … 後面） */
function sentenceStart(text, index) {
  let start = 0;
  for (const m of text.slice(0, index).matchAll(/[.!?…]+\s+/gu)) start = m.index + m[0].length;
  return start;
}
/** 客氣的否定問句（其實是請求）只放行這三種開頭：Vous n'avez pas une table pour deux ?、Tu n'as pas un stylo ?、Vous n'auriez pas une chambre ? */
const POLITE_QUESTION = /(?:^|[,;:] +)[«"“(—–\- ]*(?:vous +n'(?:avez|auriez)|tu +n'as) +pas +$/iu;
/** de／d' 接上下一個字：de chat、d'ami */
const joinDe = (de, word) => (de.endsWith("'") ? `${de}${word}` : `${de} ${word}`);
function negationDe(text) {
  const out = [];
  const re = rx(`${START}(?:ne +|n')${CLITICS}([${LETTER}]+) +(?:pas|plus|jamais|guère|point) +(?:([${LETTER}]+) +)?${NEG_ARTICLE}`);
  for (const m of text.matchAll(re)) {
    const [all, verb, verb2, art1, next1, art2, next2] = m;
    const art = art1 ?? art2;
    const next = next1 ?? next2;
    // 有第二個動詞（過去分詞、原形）時看它：Je n'ai pas mangé du pain、Je ne veux pas manger du pain
    const v = wordKey(verb2 ?? verb);
    if (!NEGATION_DE_VERBS.has(v)) continue;
    const a = wordKey(art).replace(/ +/g, ' ');
    const nk = wordKey(next);
    if (nk === 'tout') continue; // pas du tout
    // 強調（pas un seul euro、Il n'y a pas un chat）；pas un de mes amis 的 un 是代名詞
    const at = m.index + all.length - art.length;
    if ((a === 'un' || a === 'une') && (EMPHATIC_AFTER_UN.has(nk) || /^(?:seule?s|de|du|des|d'.*)$/.test(nk))) continue;
    if ((a === 'un' || a === 'une') && NOBODY_AFTER_IL_Y_A.has(nk) && IL_Y_A_PAS.test(text.slice(0, at))) continue;
    const rest = text.slice(at);
    const stop = /[.!?…]/.exec(rest);
    // 否定問句只放行客氣的請求（Vous n'avez pas une table pour deux ?）；Pourquoi tu ne manges pas de la viande ? 照樣報
    if (stop?.[0] === '?' && POLITE_QUESTION.test(text.slice(sentenceStart(text, at), at))) continue;
    if (/(?<![\p{L}])mais(?![\p{L}])/u.test(stop ? rest.slice(0, stop.index) : rest)) continue; // Je n'ai pas un chat, mais un chien.（對比）
    const right = negativeDe(next);
    out.push({
      index: at,
      found: through(text, at, next),
      fix: joinDe(right, next),
      message: `否定以後的 ${a} 要改成 ${right}（Je n'ai pas de chat、Je n'ai pas d'ami）；être 後面（Ce n'est pas un livre）、強調（pas un seul euro、Il n'y a pas un chat）、對比句（…, mais un chien）、Vous n'avez pas une table ? 這種客氣的請求照寫`,
    });
  }
  return out;
}

/* ---------- 重音與拼字 ---------- */
/** 漏了重音、ç、œ 的字（沒有重音時不是法文的字） */
const MISSING_ACCENT = {
  ca: 'ça', deja: 'déjà', voila: 'voilà', tres: 'très', apres: 'après', bientot: 'bientôt', plutot: 'plutôt', aussitot: 'aussitôt',
  francais: 'français', francaise: 'française', francaises: 'françaises', garcon: 'garçon', garcons: 'garçons',
  lecon: 'leçon', lecons: 'leçons', recu: 'reçu', recue: 'reçue', recus: 'reçus', recues: 'reçues',
  soeur: 'sœur', soeurs: 'sœurs', coeur: 'cœur', coeurs: 'cœurs', oeuf: 'œuf', oeufs: 'œufs', oeil: 'œil', boeuf: 'bœuf', voeu: 'vœu', voeux: 'vœux', oeuvre: 'œuvre', noeud: 'nœud',
  mangons: 'mangeons', nagons: 'nageons', voyagons: 'voyageons', changons: 'changeons', partagons: 'partageons', rangons: 'rangeons', mangait: 'mangeait', mangais: 'mangeais',
  commencons: 'commençons', lancons: 'lançons', placons: 'plaçons', avancons: 'avançons', prononcons: 'prononçons', commencait: 'commençait',
  etre: 'être', etes: 'êtes', ete: 'été', cafe: 'café', cafes: 'cafés', ecole: 'école', etudiant: 'étudiant', etudiante: 'étudiante',
  hotel: 'hôtel', hopital: 'hôpital', theatre: 'théâtre', fenetre: 'fenêtre', tete: 'tête', fete: 'fête', frere: 'frère', pere: 'père',
  premiere: 'première', deuxieme: 'deuxième', troisieme: 'troisième', cinema: 'cinéma', numero: 'numéro', musee: 'musée', eglise: 'église',
  reponse: 'réponse', probleme: 'problème', zero: 'zéro', noel: 'noël',
};
/**
 * 1990 年的新拼法拿掉 i、u 上的 ^（plait、connaitre、boite、gout、maitre）：新拼法也對，本站統一用傳統拼法（課本、字典、
 * 店家招牌多半還是這樣寫）。je／tu／il boite 是 boiter（跛腳）的變化，不是 boîte，不報。
 */
export const TRADITIONAL_SPELLING = {
  plait: 'plaît', connaitre: 'connaître', connait: 'connaît', reconnaitre: 'reconnaître', paraitre: 'paraître', parait: 'paraît',
  apparaitre: 'apparaître', disparaitre: 'disparaître', naitre: 'naître', nait: 'naît',
  boite: 'boîte', boites: 'boîtes', gout: 'goût', gouts: 'goûts', gouter: 'goûter', maitre: 'maître', maitres: 'maîtres', maitresse: 'maîtresse',
  chaine: 'chaîne', chaines: 'chaînes', diner: 'dîner', huitre: 'huître', huitres: 'huîtres', ile: 'île', iles: 'îles',
};
/** accent 規則要改成的寫法：漏了重音的字與傳統拼法 */
export const ACCENT_WORDS = { ...MISSING_ACCENT, ...TRADITIONAL_SPELLING };
const ACCENT_RE = rx(`(?<![${LETTER}])(${Object.keys(ACCENT_WORDS).join('|')})(?![${LETTER}])`);
/** 句首問地點的 Ou → Où（Tu veux du thé ou du café ? 的 ou 是「或」，不在句首） */
const OU_VERBS = 'est|sont|es|va|vas|vont|allez|allons|habite|habites|habitez|habitent|se|sommes|êtes|travaille|travailles|travaillez|trouve';
/** 句子的開頭：整段的開頭，或 . ! ? … 後面（中間可以有引號、破折號） */
const SENTENCE_START = '(?:^|(?<=[.!?…] ))[«"“(—–\\- ]*';
const A_TIME = "bientôt|bientot|demain|plus tard|tout à l'heure|tout de suite|ce soir|ce midi|midi|la prochaine|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche";
/** 時間說法後面再接一天裡的時段：à demain matin、à lundi soir、à demain midi、à demain après-midi */
const DAY_PART = 'matin|soir|midi|après-midi';
/** boite、boites 前面是主詞（或 ne、qui）時是動詞 boiter：Il boite、Tu boites、Elle ne boite plus、le chien qui boite */
const BOITER_SUBJECT = /(?:^|[^\p{L}'’])(?:je|tu|il|elle|on|ne|qui)\s+$/iu;
function accent(text) {
  const out = [];
  for (const m of text.matchAll(ACCENT_RE)) {
    const w = m[1].toLowerCase();
    if ((w === 'boite' || w === 'boites') && BOITER_SUBJECT.test(text.slice(0, m.index))) continue;
    const message =
      w in TRADITIONAL_SPELLING
        ? `本站統一用傳統拼法（新拼法也對）：${w} 寫成 ${ACCENT_WORDS[w]}（plaît、connaître、boîte、goût、maître）`
        : '漏了重音（或 ç、œ）：très、voilà、ça、garçon、sœur、mangeons';
    out.push({ index: m.index, found: m[1], fix: matchCase(m[1], ACCENT_WORDS[w]), message });
  }
  for (const m of text.matchAll(rx(`${SENTENCE_START}Ou(?= +(?:${OU_VERBS})(?![${LETTER}]))`, 'gu'))) {
    const estCe = /^ +est-ce(?![\p{L}])/u.test(text.slice(m.index + m[0].length));
    out.push({
      index: m.index + m[0].length - 2,
      found: 'Ou',
      fix: 'Où',
      message: estCe
        ? '問地點的「哪裡」是 où（有重音）：Où est-ce que tu habites ?；當「還是」用請寫 Ou bien est-ce que…'
        : '問地點的「哪裡」是 où（有重音）；沒有重音的 ou 是「或」',
    });
  }
  for (const m of text.matchAll(rx(`(?<![${LETTER}])([Dd])'ou(?![${LETTER}])`, 'gu'))) out.push({ index: m.index, found: m[0], fix: `${m[1]}'où`, message: "「從哪裡」是 d'où（有重音）" });
  // 句首的 A → À（A bientôt、A demain、A la gare）；逗號後面的 a bientôt、a demain 也是介系詞 à
  for (const m of text.matchAll(rx(`${SENTENCE_START}A(?= +(?!(?:comme|et|ou)(?![${LETTER}]))\\p{Ll})`, 'gu')))
    out.push({ index: m.index + m[0].length - 1, found: 'A', fix: 'À', message: '句首的介系詞 à 寫成 À（大寫也要加重音：À bientôt、À demain）' });
  // 逗號後面的 a＋時間說法（可以再接 matin、soir、midi）直接到句尾才是道別的 à（Merci, à demain matin !）；
  // Marie, ma sœur, a ce soir un rendez-vous.、Paul, mon frère, a demain matin un examen. 的 a 是動詞 avoir
  for (const m of text.matchAll(rx(`(?<=, )a(?= +(?:${A_TIME})(?: +(?:${DAY_PART}))? *(?:[.!?…]|$))`, 'gu')))
    out.push({ index: m.index, found: 'a', fix: 'à', message: '「à bientôt」「à demain matin」「à ce soir」的 à 是介系詞，有重音（a 是動詞 avoir）' });
  return out;
}

/* ---------- 倒裝的 -t- ---------- */
function inversion(text) {
  const out = [];
  for (const m of text.matchAll(rx(`(?<![${LETTER}'’\\-])([${LETTER}]*[ae])-(il|elle|on)(?![${LETTER}'’\\-])`)))
    out.push({ index: m.index, found: m[0], fix: `${m[1]}-t-${m[2]}`, message: '動詞以母音結尾時，倒裝的 il、elle、on 前面要加 -t-（Parle-t-il、A-t-elle、Va-t-on；Prend-il、Peut-il 不用）' });
  for (const m of text.matchAll(rx(`(?<![${LETTER}'’])([${LETTER}]+)-t['’](il|elle|on)(?![${LETTER}])`)))
    out.push({ index: m.index, found: m[0], fix: `${m[1]}-t-${m[2]}`, message: '-t- 前後都是連字號，不是撇號（A-t-il、Va-t-on）' });
  return out;
}

/* ---------- 數字 ---------- */
const NUMBER_WORDS = 'un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingt|trente|quarante|cinquante|soixante|mille';
/** page quatre-vingt、l'an deux cent、les années quatre-vingt：當序數用，不加 s */
const ORDINAL_BEFORE = /(?:^|[^\p{L}])(?:page|pages|chapitre|numéro|article|chambre|ligne|leçon|exercice|an|année|années|salle|porte|bus|place|siècle) +$/iu;
function numbers(text) {
  const out = [];
  const followedBy = (m, src) => rx(src, 'iu').test(text.slice(m.index + m[0].length));
  for (const m of text.matchAll(rx(`(?<![${LETTER}\\-])quatre-vingt(?![${LETTER}\\-])`))) {
    if (followedBy(m, `^ +mille(?![${LETTER}])`) || ORDINAL_BEFORE.test(text.slice(0, m.index))) continue;
    out.push({ index: m.index, found: m[0], fix: `${m[0]}s`, message: 'quatre-vingts 在數字的最後要加 s（quatre-vingts euros）；後面還有數字（quatre-vingt-un、quatre-vingt mille）或當序數（page quatre-vingt）時不加' });
  }
  for (const m of text.matchAll(rx(`(?<![${LETTER}\\-])(?:deux|trois|quatre|cinq|six|sept|huit|neuf)[ \\-]cent(?![${LETTER}\\-])`))) {
    if (followedBy(m, `^[ \\-]+(?:${NUMBER_WORDS})(?![${LETTER}])`) || ORDINAL_BEFORE.test(text.slice(0, m.index))) continue;
    out.push({ index: m.index, found: m[0], fix: `${m[0]}s`, message: '幾百（deux cents）在數字的最後要加 s；後面還有數字（deux cent un、deux cent mille）或當序數時不加' });
  }
  for (const m of text.matchAll(rx(`(?<![${LETTER}\\-])(?:deux|trois|quatre|cinq|six|sept|huit|neuf)[ \\-]cents(?=[ \\-]+(?:${NUMBER_WORDS})(?![${LETTER}]))`)))
    out.push({ index: m.index, found: m[0], fix: m[0].slice(0, -1), message: 'cents 後面還有數字時不加 s（deux cent un、deux cent mille）' });
  for (const m of text.matchAll(rx(`(?<![${LETTER}\\-])quatre-vingts(?=-)`)))
    out.push({ index: m.index, found: m[0], fix: m[0].slice(0, -1), message: 'quatre-vingt 後面還有數字時不加 s（quatre-vingt-un、quatre-vingt-dix）' });
  for (const m of text.matchAll(rx(`(?<![${LETTER}\\-])milles(?![${LETTER}\\-])`))) {
    if (followedBy(m, `^ +(?:marins|nautiques)(?![${LETTER}])`)) continue;
    out.push({ index: m.index, found: m[0], fix: m[0].slice(0, -1), message: '數字 mille 不加 s（deux mille）；milles 只有「海里」（trois milles marins）' });
  }
  return out;
}

/* ---------- 大小寫 ---------- */
const DAYS_MONTHS = 'Lundi|Mardi|Mercredi|Jeudi|Vendredi|Samedi|Dimanche|Janvier|Février|Mars|Avril|Mai|Juin|Juillet|Août|Septembre|Octobre|Novembre|Décembre';
/** 節日：le 14 Juillet、le 1er Mai、le 8 Mai、le 11 Novembre（Mardi gras、Vendredi saint 另外看） */
const HOLIDAYS = { Juillet: /(?:^|[^\d])14 +$/u, Mai: /(?:^|[^\d])(?:1er|8) +$/u, Novembre: /(?:^|[^\d])11 +$/u };
/** 語言名稱（parler、apprendre 後面小寫：il parle français） */
export const LANGUAGES = 'Français|Anglais|Chinois|Japonais|Coréen|Allemand|Espagnol|Italien|Portugais|Russe|Arabe|Néerlandais|Mandarin|Cantonais|Taïwanais|Vietnamien|Thaï|Grec|Suédois|Latin|Hindi';
const SPEAK_LEARN =
  'parle|parles|parlons|parlez|parlent|parlais|parlait|parlions|parliez|parlaient|parlé|parler|parlerai|parlera|parlerons|parlerez|parleront|parlerais|parlerait|apprends|apprend|apprenons|apprenez|apprennent|apprenais|apprenait|appris|apprendre';
/** 句子的開頭：整段的開頭、. ! ? … 後面，或引號（« " “）的後面（Il dit : « Lundi, je travaille. »） */
const atSentenceStart = (text, index) => /(?:^|[.!?…] +|[«"“] *)[«"“(—–\- ]*$/u.test(text.slice(0, index));
function capitals(text) {
  const out = [];
  for (const m of text.matchAll(rx(`(?<![${LETTER}])(?:${DAYS_MONTHS})(?![${LETTER}])`, 'gu'))) {
    const w = m[0];
    const before = text.slice(0, m.index);
    const after = text.slice(m.index + w.length);
    if (atSentenceStart(text, m.index) || HOLIDAYS[w]?.test(before)) continue;
    if (/-$/.test(before)) continue; // 街名、地名裡的日期：place du 14-Juillet、rue du 8-Mai-1945
    if ((w === 'Mardi' && /^ +gras(?![\p{L}])/u.test(after)) || (w === 'Vendredi' && /^ +saint(?![\p{L}])/u.test(after))) continue;
    if (w === 'Mars' && /(?:planète|sur) +$/iu.test(before)) continue; // la planète Mars
    out.push({ index: m.index, found: w, fix: w.toLowerCase(), message: '星期和月份在句中小寫（lundi、janvier）；句首和節日（le 14 Juillet、le 1er Mai）才大寫' });
  }
  const re = rx(`(?<![${LETTER}])(?:${SPEAK_LEARN}) +(?:(?:bien|très bien|mal|un peu|couramment|aussi|déjà|encore|le|un peu le) +)?(?:l')?(${LANGUAGES})(?![${LETTER}])`, 'gu');
  for (const m of text.matchAll(re))
    out.push({ index: m.index + m[0].length - m[1].length, found: m[1], fix: m[1].toLowerCase(), message: '語言名稱小寫（il parle français）；大寫的 les Français 是「法國人」' });
  return out;
}

/* ---------- 標點前的空格、« » ---------- */
const URL = /(?:https?:\/\/|www\.)\S+|[\w.+-]+@[\w-]+\.[\w.]+/giu;
function punctFr(text) {
  const out = [];
  const urls = [...text.matchAll(URL)].map((m) => [m.index, m.index + m[0].length]);
  const inUrl = (i) => urls.some(([a, b]) => i >= a && i < b);
  for (const m of text.matchAll(/[?!:;]/g)) {
    const i = m.index;
    if (i === 0 || inUrl(i)) continue;
    const prev = text[i - 1];
    if (/\s/u.test(prev)) continue;
    if ('?!'.includes(prev) && '?!'.includes(m[0])) continue; // ?! 連在一起：第一個前面空一格就好
    if (m[0] === ':' && /\d/.test(prev) && /\d/.test(text[i + 1] ?? '')) continue; // 14:30（要寫 say，由 say-needed 報）
    const word = /\S+$/u.exec(text.slice(0, i))?.[0] ?? '';
    out.push({ index: i - word.length, found: `${word}${m[0]}`, fix: `${word} ${m[0]}`, message: '? ! : ; 前面要空一格（Ça va ?、Bonjour !、Attention :）；畫面會自動換成不換行空格' });
  }
  for (const m of text.matchAll(/«(?=\S)/gu)) out.push({ index: m.index, found: text.slice(m.index, m.index + 2), fix: `« ${text[m.index + 1]}`, message: '« 後面空一格（« Bonjour »）' });
  for (const m of text.matchAll(/(?<=\S)»/gu)) out.push({ index: m.index - 1, found: text.slice(m.index - 1, m.index + 1), fix: `${text[m.index - 1]} »`, message: '» 前面空一格（« Bonjour »）' });
  for (const m of text.matchAll(/[    ]/gu))
    out.push({ index: m.index, found: `U+${m[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`, fix: ' ', message: '內容寫一般的空格：? ! : ; 前面的不換行空格由畫面自動換（src/lib/french.mjs 的 displayFr）' });
  return out;
}

/* ---------- 念法標記 ---------- */
/** 念法標記拿掉標記後的樣子：‿ 換回空格（‿ 取代兩個字中間的空格）、拿掉 { } */
export const unmark = (marks) => String(marks).replace(/‿/g, ' ').replace(/[{}]/g, '');
function marksRule(text, ctx) {
  if (typeof ctx.marks !== 'string') return [];
  const marks = ctx.marks;
  const out = [];
  const plain = unmark(marks);
  if (plain !== text) out.push({ index: 0, found: marks, message: `念法標記把 ‿ 換回空格、拿掉 { } 以後是「${plain}」，要和 fr「${text}」一字不差` });
  let open = -1;
  for (let i = 0; i < marks.length; i++) {
    if (marks[i] === '{') {
      if (open >= 0) out.push({ index: i, found: marks.slice(open, i + 1), message: '{ } 不能套在一起' });
      open = i;
    } else if (marks[i] === '}') {
      if (open < 0) out.push({ index: i, found: '}', message: '多了 }：不發音的字母用 { } 包起來（parl{ent}）' });
      else if (!/^\p{L}+$/u.test(marks.slice(open + 1, i))) out.push({ index: open, found: marks.slice(open, i + 1), message: '{ } 裡只放不發音的字母（parl{ent}、vou{s}）' });
      open = -1;
    }
  }
  if (open >= 0) out.push({ index: open, found: marks.slice(open), message: '少了 }：不發音的字母用 { } 包起來（parl{ent}）' });
  for (const m of marks.matchAll(/‿/g)) {
    const before = /([\p{L}{}'’-]+)$/u.exec(marks.slice(0, m.index))?.[1];
    const after = /^([\p{L}{}'’-]+)/u.exec(marks.slice(m.index + 1))?.[1];
    const found = `${before ?? ''}‿${after ?? ''}`;
    if (!before || !after) {
      out.push({ index: m.index, found, message: '‿ 寫在連音的兩個字中間，取代空格（Les‿amis）' });
      continue;
    }
    const prev = before.replace(/[{}]/g, '');
    const next = after.replace(/[{}]/g, '');
    if (wordKey(prev) === 'et') out.push({ index: m.index, found, message: 'et 後面永遠不連音（et un 中間不寫 ‿）' });
    else if (/[aeiouyàâäéèêëîïôöùûü]$/iu.test(prev)) out.push({ index: m.index, found, message: `${prev} 以母音結尾，沒有可以連音的子音（連音是把字尾不發音的子音念到下一個字：les‿amis、vous‿êtes）` });
    else if (isHAspire(next, ctx.hAspire)) out.push({ index: m.index, found, message: `${next} 是 h aspiré：前面不連音（les haricots）` });
    else if (!liaisonBefore(next, { hAspire: ctx.hAspire })) out.push({ index: m.index, found, message: `${next} 是子音開頭（或 onze、oui、yaourt 這類例外），不能連音；h muet 可以（les‿hôtels）` });
  }
  return out;
}

/* ---------- 縮寫與符號要有 say ---------- */
/*
 * 語音引擎念不好的縮寫與符號（M.、MM.、Mme、Mlle、Dr、1er、1re、2e、2nd、14 h 30、14:30、n°、€、$、£、%、°）：
 * 清單是 src/lib/say.mjs 的 ABBREVIATION，網站念的時候也照同一份換成念法（spokenFr）；內容照樣要寫 say（審稿看得到念法）。
 */
function sayNeeded(text, ctx) {
  if (!ctx.spoken) return [];
  const out = [];
  for (const m of text.matchAll(ABBREVIATION)) {
    if (ctx.isSay) out.push({ index: m.index, found: m[0], message: 'say 是給語音引擎念的：縮寫與符號寫成念的樣子（Monsieur、quatorze heures trente、euros）' });
    else if (ctx.say === undefined)
      out.push({
        index: m.index,
        found: m[0],
        message: ctx.saySlot
          ? '有縮寫或符號（M.、Mme、1er、2e、€、%、14 h 30）：加 say 寫成念的樣子（M. Dupont → Monsieur Dupont）'
          : '有縮寫或符號，這裡又沒有 say 可以寫：寫成全文（Monsieur、quatorze heures trente），或用 [[顯示|念法]]',
      });
  }
  return out;
}

/* ---------- 聽寫題念法一樣的寫法要有 accept ---------- */
/**
 * 會話與例句會出在聽寫（src/lib/dictation-source.mjs 的 dictationCandidate：不太長、沒有數字與縮寫）。
 * 主詞 il／elle、ils／elles 接念法一樣的 -er 動詞變化（Il parle／Ils parlent、倒裝的 parle-t-il／parlent-ils）時，
 * 聽的人分不出單數複數：accept 一定要附一句每一處都換成另一個數的寫法，聽寫才會兩種都算對
 * （主詞和動詞換了就算；後面要配合的字可以一起改：Elles semblent fatiguées）。
 * ils‿aiment、ils‿habitent（連音）、Ils‿ont、Ils sont（不是 -er 動詞）、il neige、主詞是 il 的 il gèle（天氣）念法不一樣或沒有複數，不報；
 * 非人稱的 il（Il reste des chambres）沒有複數的寫法：內容卡寫 "accept": [] 表示只收這一種，不報。
 * 動詞看這一句的 lemmas 對到的卡；lemmas 漏列動詞時退回用這段文字看得到的全部 -er 動詞卡（allErVerbs），不會因為少寫一個 lemma 就放過。
 * 沒有建議寫法（fix）：要改的是 accept，不是句子本身。
 */
function dictationAccept(text, ctx) {
  if (!ctx.dictation || !dictationCandidate(text)) return [];
  if (Array.isArray(ctx.accept) && ctx.accept.length === 0) return [];
  const verbs = [...new Set([...(ctx.erVerbs ?? []), ...(ctx.allErVerbs ?? [])])];
  const spots = sameSoundSpots(text, verbs);
  if (!spots.length || acceptCovers(text, ctx.accept, verbs)) return [];
  const alt = sameSoundAlternative(text, verbs);
  const pairs = spots.map((sp) => `${sp.found}／${sp.swap}`).join('、');
  return [
    {
      index: spots[0].index,
      found: spots[0].found,
      message: `聽寫會出這一句：${pairs} 念法一樣，聽的人分不出單數、複數。加 accept 寫另一種寫法：「${alt}」（主詞換了，後面要配合的字也一起改）；非人稱的 il（Il reste des chambres）沒有複數，寫 "accept": [] 表示只收這一種`,
    },
  ];
}

/* ---------- 句子的字典 ---------- */
/** 同一組單字卡（同一個陣列）只整理一次：id、原形 → 卡，和全部的卡做的字典（課很多時每一句都重做太慢） */
const INDEXES = new WeakMap();
function cardIndex(cards) {
  let idx = INDEXES.get(cards);
  if (idx) return idx;
  const usable = cards.filter((c) => c && typeof c.lemma === 'string');
  const byLemma = new Map();
  for (const c of usable) byLemma.set(wordKey(c.lemma), [...(byLemma.get(wordKey(c.lemma)) ?? []), c]);
  idx = { byId: new Map(usable.map((c) => [c.id, c])), byLemma, lexicon: buildLexicon(usable), erVerbs: erVerbsOf(usable) };
  INDEXES.set(cards, idx);
  return idx;
}
/**
 * 一句的 lemmas 對到的單字卡做成字典（冠詞與陰陽性、縮合用）。lemmas 的一項是卡片 id 時就是那一張；
 * 是原形時找原形一樣的卡，對到陰陽性不同的名詞（livre 書／livre 磅）時不放進字典，記在 ambiguous（要寫卡片 id）。
 * 沒有 lemmas 時（作業的參考答案、選項、[[ ]]）用 cards 全部做字典，fromLemmas 是 false。
 */
export function lemmaContext(lemmas, cards) {
  const idx = cardIndex(cards);
  if (!Array.isArray(lemmas)) return { lexicon: idx.lexicon, fromLemmas: false, ambiguous: [], erVerbs: idx.erVerbs, allErVerbs: idx.erVerbs };
  const picked = [];
  const ambiguous = [];
  for (const l of lemmas) {
    if (typeof l !== 'string') continue;
    if (idx.byId.has(l)) {
      picked.push(idx.byId.get(l));
      continue;
    }
    const same = idx.byLemma.get(wordKey(l)) ?? [];
    const nouns = same.filter((c) => c.pos === 'noun');
    if (new Set(nouns.map((c) => c.gender)).size > 1) ambiguous.push({ lemma: l, cards: nouns });
    else picked.push(...same);
  }
  return { lexicon: buildLexicon(picked), fromLemmas: true, ambiguous, erVerbs: erVerbsOf(picked), allErVerbs: idx.erVerbs };
}

/** 單字卡裡的 -er 動詞（verb.class 是 er）的不定詞：聽寫題念法一樣的寫法（dictation-accept）用 */
function erVerbsOf(cards) {
  return cards.filter((c) => c && c.pos === 'verb' && c.verb?.class === 'er' && typeof c.lemma === 'string').map((c) => c.lemma);
}

/** 單字卡標了 h_aspire 的字（小寫；複數、陰性由 src/lib/french.mjs 自動算進去；-er 動詞連變化形：je hue、ils huent） */
export function hAspireWords(cards) {
  const out = new Set();
  for (const c of cards) {
    if (!c || c.h_aspire !== true || typeof c.lemma !== 'string') continue;
    out.add(wordKey(c.lemma));
    if (c.pos === 'verb') for (const f of erVerbForms(c.lemma)) out.add(f);
  }
  return out;
}

/**
 * 法文規則。find(text, ctx) 回傳 [{ index, found, fix?, message }]（index 是 -1：問題在 lemmas，不在句子裡）。ctx：
 *   lexicon、fromLemmas、ambiguous  lemmaContext 做的字典（有 lemmas 時只放這一句的原形對到的卡）
 *   hAspire                          單字卡標了 h_aspire 的字（hAspireWords）
 *   spoken、say、saySlot、isSay      這段文字會不會念、say 寫了什麼、這裡能不能寫 say、是不是 say 本身
 *   marks                            這一句的念法標記
 *   dictation、accept、erVerbs       會出在聽寫的句子（會話、例句）、它的 accept、這一句的 -er 動詞（lemmaContext 給）
 *   allErVerbs                       看得到的全部 -er 動詞卡（lemmas 漏列動詞時 dictation-accept 退回用）
 * bad：一定要報這條規則的例子；good：任何一條法文規則都不能報的例子。
 * 例子是字串，或 { text, lemmas, cards, spoken, say, saySlot, isSay, marks, dictation, accept }（cards 是例子用的單字卡）。
 */
const LIVRES = [
  { id: 'x-livre-1', lemma: 'livre', pos: 'noun', gender: 'm', zh: '書' },
  { id: 'x-livre-2', lemma: 'livre', pos: 'noun', gender: 'f', zh: '磅' },
];
/** 例子用的動詞卡（聽寫題念法一樣的寫法：-er 動詞才算） */
const ER_VERBS = [
  { id: 'x-parler', lemma: 'parler', pos: 'verb', verb: { class: 'er', aux: 'avoir' } },
  { id: 'x-aimer', lemma: 'aimer', pos: 'verb', verb: { class: 'er', aux: 'avoir' } },
  { id: 'x-appeler', lemma: "s'appeler", pos: 'verb', verb: { class: 'er', aux: 'être', reflexive: true } },
  { id: 'x-neiger', lemma: 'neiger', pos: 'verb', verb: { class: 'er', aux: 'avoir' } },
  { id: 'x-geler', lemma: 'geler', pos: 'verb', verb: { class: 'er', aux: 'avoir' } },
  { id: 'x-sembler', lemma: 'sembler', pos: 'verb', verb: { class: 'er', aux: 'avoir' } },
  { id: 'x-rester', lemma: 'rester', pos: 'verb', verb: { class: 'er', aux: 'être' } },
  { id: 'x-avoir', lemma: 'avoir', pos: 'verb', verb: { class: 'irregular', aux: 'avoir', pp: 'eu' } },
  { id: 'x-etre', lemma: 'être', pos: 'verb', verb: { class: 'irregular', aux: 'avoir', pp: 'été' } },
  { id: 'x-the', lemma: 'thé', pos: 'noun', gender: 'm' },
  { id: 'x-livre', lemma: 'livre', pos: 'noun', gender: 'm' },
];
/** 例子用的名詞卡（bel／nouvel／vieil 只在查得到的名詞前面換形；cet table 要知道 table 是陰性） */
const NOUNS = [
  { id: 'x-ami', lemma: 'ami', pos: 'noun', gender: 'm', fem: 'amie' },
  { id: 'x-an', lemma: 'an', pos: 'noun', gender: 'm' },
  { id: 'x-homme', lemma: 'homme', pos: 'noun', gender: 'm' },
  { id: 'x-table', lemma: 'table', pos: 'noun', gender: 'f' },
  { id: 'x-eau', lemma: 'eau', pos: 'noun', gender: 'f' },
];
export const FRENCH_RULES = [
  {
    id: 'elision',
    title: '省略',
    find: elision,
    bad: [
      'Le ami de Léa.', 'Je ai faim.', 'Un verre de eau.', 'Je pense que il pleut.', 'Je viens si il fait beau.', 'Voilà la école.', 'Ce est bon.', 'Je ne aime pas le thé.', 'Je me appelle Léa.', "Je m' appelle Léa.",
      "C'est l'haricot.", 'Le hypermarché est grand.', "J'hume l'air.", "Il m'harcèle.", 'Je vais à le hôtel.',
    ],
    good: [
      "L'ami de Léa.", 'Je viens si elle vient.', 'Le héros arrive.', 'Le onze novembre.', 'Le yaourt est bon.', 'Quelle honte !', 'Les haricots.', "L'héroïne arrive.", 'Puis-je entrer ?', 'Prends-le avec toi.',
      "C'est le café de Hugo.", "L'hypermarché est grand.", "L'hygiène.", "Je hume l'air.", 'Je hisse la voile.', 'Je ne harcèle personne.', 'Le hachis est chaud.',
    ],
  },
  {
    id: 'contraction',
    title: '縮合（au、aux、du、des）',
    find: contraction,
    bad: [
      'Je vais à le cinéma.', 'Je parle à les enfants.', 'Le livre de le professeur.', 'La chambre de les enfants.', 'Je vais au aéroport.', 'Il a du argent.', 'Le prix du hôtel.',
      'Je vais au États-Unis.', 'Il vient du États-Unis.', 'Je vais au Italie.', 'Je viens du Italie.',
    ],
    good: [
      'Je suis content de le voir.', 'Il commence à le comprendre.', 'Je vais au cinéma.', 'Je parle aux enfants.', 'Le livre du professeur.', 'Je viens de la gare.', "Je bois de l'eau.",
      "Je vais à l'aéroport.", "Il a de l'argent.", 'Le prix du haricot.', 'Le menu du onze novembre.', 'Il est passé du un au deux.',
      'Je vais aux États-Unis.', 'Il vient des États-Unis.', 'Je vais en Italie.', "Je viens d'Italie.", 'Je vais au Havre.',
    ],
  },
  {
    id: 'vowel-form',
    title: '母音前的變形（mon、cet、bel）',
    find: vowelForm,
    bad: [
      'Voilà ma amie.', 'Ce homme est grand.', { text: 'Un beau ami.', cards: NOUNS }, { text: 'Le nouveau an.', cards: NOUNS }, { text: 'Un vieux homme.', cards: NOUNS }, 'Cet garçon.',
      'Ce après-midi, je travaille.', { text: 'Une bel table.', cards: NOUNS },
    ],
    good: [
      'Voilà mon amie.', 'Cet homme est grand.', 'Un bel ami.', 'Ma honte.', 'Ce héros.', 'Un beau garçon.', 'Le nouvel an.', "C'est ce à quoi je pense.", "Il fait beau aujourd'hui.",
      'Le nouveau arrive.', 'Le vieux habite ici.', { text: 'Le nouveau arrive.', cards: NOUNS }, 'Cet hypermarché est grand.', 'Cet après-midi, je travaille.', "C'est ce après quoi je cours.",
    ],
  },
  {
    id: 'article-gender',
    title: '冠詞與陰陽性',
    find: articleGender,
    bad: [
      { text: 'Je voudrais une café.', lemmas: ['je', 'vouloir', 'un', 'café'], cards: [{ id: 'x-cafe', lemma: 'café', pos: 'noun', gender: 'm' }, { id: 'x-vouloir', lemma: 'vouloir', pos: 'verb' }] },
      { text: 'Le table est petite.', lemmas: ['le', 'table'], cards: [{ id: 'x-table', lemma: 'table', pos: 'noun', gender: 'f' }] },
      { text: "J'achète la livre.", lemmas: ['je', 'x-livre-1'], cards: LIVRES },
      { text: "J'achète une livre de beurre.", lemmas: ['je', 'livre'], cards: LIVRES },
      { text: 'Cet table est petite.', cards: NOUNS },
    ],
    good: [
      { text: 'Je lis le livre.', lemmas: ['je', 'x-livre-1'], cards: LIVRES },
      { text: "J'achète une livre de beurre.", lemmas: ['je', 'x-livre-2'], cards: LIVRES },
      { text: 'Voilà mon amie.', lemmas: ['voilà', 'mon', 'ami'], cards: NOUNS },
      { text: 'Mon hygiène.', cards: [{ id: 'x-hygiene', lemma: 'hygiène', pos: 'noun', gender: 'f' }] },
      { text: 'Une étudiante et un étudiant.', lemmas: ['un', 'étudiant'], cards: [{ id: 'x-etudiant', lemma: 'étudiant', pos: 'noun', gender: 'm', fem: 'étudiante' }] },
      { text: 'Un élève et une élève.', lemmas: ['un', 'élève'], cards: [{ id: 'x-eleve', lemma: 'élève', pos: 'noun', gender: 'm', fem: 'élève' }] },
    ],
  },
  {
    id: 'negation-de',
    title: '否定後的 de',
    find: negationDe,
    bad: [
      "Je n'ai pas un chat.", 'Je ne mange pas du pain.', 'Il ne boit pas de la bière.', "Je ne bois pas de l'eau.", "Je n'ai pas mangé du pain.", 'Je ne veux pas des frites.',
      "Je n'ai pas une voiture.", "Je n'ai pas un ami.", 'Pourquoi tu ne manges pas de la viande ?', { text: 'Je ne bois pas du eau.', cards: NOUNS }, { text: "Je n'ai pas un amie.", cards: NOUNS },
    ],
    good: [
      "Ce n'est pas un livre.", "Ce n'est pas du pain.", 'Je ne viens pas du Japon.', 'Pas du tout.', "Je n'ai pas un chat, mais un chien.", "Je n'aime pas du tout le café.", "Vous n'avez pas une table pour deux ?",
      "Je n'ai pas un seul euro.", 'Je ne bois pas de lait.', "Il n'y a pas un chat.", "Je n'ai pas une minute.", "Je n'ai pas une seule minute.", "Tu n'as pas un stylo ?", "Vous n'auriez pas une chambre ?",
      "Excusez-moi, vous n'avez pas une table ?",
    ],
  },
  {
    id: 'accent',
    title: '重音與拼字',
    find: accent,
    bad: [
      'Ca va ?', 'Il est deja là.', 'Voila le café.', "C'est tres bon.", 'Je parle francais.', 'Un garcon.', 'La lecon.', "J'ai recu.", 'Ma soeur.', 'Le coeur.', 'Un oeuf.', 'Nous mangons.', 'Nous commencons.',
      'Merci, a bientot !', 'Ou est la gare ?', 'Ou sont les toilettes ?', "S'il vous plait.", 'Je veux connaitre Paris.', 'Une boite.', 'Le gout du café.', 'Le maitre.', 'A demain !', 'Merci, a demain !',
      'Ou est-ce que tu habites ?', 'Merci, a demain matin !', 'Merci, a midi !', 'Salut, a lundi soir !',
    ],
    good: [
      'Tu veux du thé ou du café ?', 'Ça va ?', 'Où est la gare ?', "S'il vous plaît.", 'À bientôt !', 'Il a bientôt dix-huit ans.', 'Voilà.', 'Ma sœur et mon cœur.',
      'Marie, ma sœur, a ce soir un rendez-vous.', 'Il boite un peu.', 'Tu boites ?', 'Elle ne boite plus.', 'Où est-ce que tu habites ?', 'Ou bien est-ce que tu viens ?',
      'Merci, à demain matin !', 'Paul, mon frère, a demain matin un examen.',
    ],
  },
  {
    id: 'inversion',
    title: '倒裝的 -t-',
    find: inversion,
    bad: ['Parle-il français ?', 'A-elle faim ?', 'Va-on au cinéma ?', "Y a-t'il un bus ?"],
    good: ['Parle-t-il français ?', 'A-t-elle faim ?', 'Va-t-on au cinéma ?', 'Prend-il le train ?', 'Peut-il venir ?', 'Comment allez-vous ?', 'Que dit-on ?'],
  },
  {
    id: 'number',
    title: '數字的寫法',
    find: numbers,
    bad: ['Ça coûte quatre-vingt euros.', 'Il y a deux cent personnes.', 'Deux milles euros.', 'Deux cents un.', 'Quatre-vingts-dix.'],
    good: ['Quatre-vingts euros.', 'Quatre-vingt-un.', 'Deux cent un.', 'Vingt et un.', 'Page quatre-vingt.', 'Deux cent mille.', 'Trois milles marins.', 'Deux cents euros.', 'Quatre-vingt mille.'],
  },
  {
    id: 'capital',
    title: '大小寫',
    find: capitals,
    bad: ['Je travaille Lundi.', 'Mon anniversaire est en Janvier.', 'Il parle Français.', "J'apprends l'Anglais.", "J'apprends le Français."],
    good: [
      'Lundi, je travaille.', 'Je travaille lundi.', 'Les Français aiment le pain.', 'Le 14 Juillet, il y a un défilé.', 'Il parle français.', 'Le 1er Mai.', 'La planète Mars.',
      "J'apprends l'anglais.", 'Il dit : « Lundi, je travaille. »', 'Rendez-vous place du 14-Juillet.', 'Il habite rue du 8-Mai-1945.',
    ],
  },
  {
    id: 'punct-fr',
    title: '法文標點的空格',
    find: punctFr,
    bad: ['Ça va?', 'Bonjour!', 'Attention: le train part.', 'Vraiment;', '«Bonjour»', 'Il dit « Bonjour».', 'Ça va ?'],
    good: ['Ça va ?', 'Quoi ?!', 'Le train part à 14 h 30.', 'Le site est https://example.com/fr.', 'Il dit « Bonjour ».', 'Attention : le train part.'],
  },
  {
    id: 'marks',
    title: '念法標記',
    find: marksRule,
    bad: [
      { text: 'Les amis parlent.', marks: 'Les‿amis parl{ent}' },
      { text: 'Un café et un thé.', marks: 'Un café et‿un thé.' },
      { text: 'Les haricots.', marks: 'Les‿haricots.' },
      { text: 'Les livres.', marks: 'Les‿livres.' },
      { text: 'Ils parlent.', marks: 'Ils parl{ent.' },
      { text: 'Un thé et un café.', marks: 'Un thé‿et un café.' },
    ],
    good: [
      { text: 'Les amis parlent.', marks: 'Les‿amis parl{ent}.' },
      { text: 'Vous êtes ici.', marks: 'Vous‿êtes ici.' },
      { text: 'Ils ont faim.', marks: 'Ils‿ont faim.' },
      { text: 'Les hôtels.', marks: 'Les‿hôtels.' },
      { text: 'Les yeux.', marks: 'Les‿yeux.' },
    ],
  },
  {
    id: 'say-needed',
    title: '縮寫與符號要有 say',
    find: sayNeeded,
    bad: [
      { text: 'Bonjour, M. Dupont.', spoken: true, saySlot: true },
      { text: 'Mme Martin arrive.', spoken: true, saySlot: true },
      { text: 'Le 1er mai.', spoken: true, saySlot: true },
      { text: 'Ça coûte 5 €.', spoken: true, saySlot: true },
      { text: 'Le train part à 14 h 30.', spoken: true, saySlot: true },
      { text: 'Bonjour, M. Dupont.', spoken: true, isSay: true },
      { text: 'M. et Mme Martin arrivent.', spoken: true, saySlot: true },
      { text: 'Le XXe siècle.', spoken: true, saySlot: true },
    ],
    good: [
      { text: 'Bonjour, M. Dupont.', spoken: true, saySlot: true, say: 'Bonjour, Monsieur Dupont.' },
      { text: "J'ai vingt ans.", spoken: true, saySlot: true },
      { text: "J'ai 20 ans.", spoken: true, saySlot: true },
      { text: 'Huit heures.', spoken: true, saySlot: true },
      { text: 'Mme Martin.', spoken: false },
      { text: 'Ce siècle, le siècle des voyages.', spoken: true, saySlot: true },
    ],
  },
  {
    id: 'dictation-accept',
    title: '聽寫題念法一樣的寫法要有 accept',
    find: dictationAccept,
    bad: [
      { text: 'Il parle avec Léa.', lemmas: ['il', 'parler', 'avec'], cards: ER_VERBS, dictation: true },
      { text: 'Elles parlent avec Léa.', lemmas: ['elle', 'parler', 'avec'], cards: ER_VERBS, dictation: true },
      { text: 'Il ne parle pas.', lemmas: ['il', 'ne', 'parler', 'pas'], cards: ER_VERBS, dictation: true },
      { text: "Elle s'appelle Léa.", lemmas: ['elle', "s'appeler"], cards: ER_VERBS, dictation: true },
      { text: "Il n'aime pas le thé.", lemmas: ['il', 'ne', 'aimer', 'pas', 'le', 'thé'], cards: ER_VERBS, dictation: true },
      { text: 'Il parle avec Léa.', lemmas: ['il', 'parler', 'avec'], cards: ER_VERBS, dictation: true, accept: ['Il parle avec Léa !'] },
      { text: "Comment s'appelle-t-il ?", lemmas: ['comment', "s'appeler", 'il'], cards: ER_VERBS, dictation: true },
      { text: 'Il parle avec Léa.', lemmas: ['il', 'avec'], cards: ER_VERBS, dictation: true },
      { text: 'Elle gèle.', lemmas: ['elle', 'geler'], cards: ER_VERBS, dictation: true },
      { text: 'Ils gèlent.', lemmas: ['il', 'geler'], cards: ER_VERBS, dictation: true },
    ],
    good: [
      { text: 'Il parle avec Léa.', lemmas: ['il', 'parler', 'avec'], cards: ER_VERBS, dictation: true, accept: ['Ils parlent avec Léa.'] },
      { text: 'Elle aime le thé.', lemmas: ['elle', 'aimer', 'le', 'thé'], cards: ER_VERBS, dictation: true },
      { text: 'Ils ont un livre.', lemmas: ['il', 'avoir', 'un', 'livre'], cards: ER_VERBS, dictation: true },
      { text: 'Ils sont ici.', lemmas: ['il', 'être', 'ici'], cards: ER_VERBS, dictation: true },
      { text: 'Il parle avec Léa.', lemmas: ['il', 'parler', 'avec'], cards: ER_VERBS },
      { text: 'Il neige.', lemmas: ['il', 'neiger'], cards: ER_VERBS, dictation: true },
      { text: 'Il parle à 8 h.', lemmas: ['il', 'parler', 'à', 'heure'], cards: ER_VERBS, dictation: true },
      { text: "Comment s'appelle-t-il ?", lemmas: ['comment', "s'appeler", 'il'], cards: ER_VERBS, dictation: true, accept: ["Comment s'appellent-ils ?"] },
      { text: 'Elle semble fatiguée.', lemmas: ['elle', 'sembler', 'fatigué'], cards: ER_VERBS, dictation: true, accept: ['Elles semblent fatiguées.'] },
      { text: 'Il reste des chambres ?', lemmas: ['il', 'rester', 'des', 'chambre'], cards: ER_VERBS, dictation: true, accept: [] },
      { text: 'Il gèle.', lemmas: ['il', 'geler'], cards: ER_VERBS, dictation: true },
      { text: 'Elle gèle.', lemmas: ['elle', 'geler'], cards: ER_VERBS, dictation: true, accept: ['Elles gèlent.'] },
    ],
  },
];

/**
 * 同一個位置兩條規則都報時只留一條：否定後的 de 優先（Je n'ai pas un amie → d'amie，不是 une amie；pas du eau → d'eau，不是 de l'eau）。
 * 其他會撞在一起的組合在規則裡就讓給別條（à le hôtel 由省略報、ma ami 由母音前的變形報、cet table 由冠詞與陰陽性報、du eau 由縮合報）。
 */
const SUPERSEDES = { 'negation-de': new Set(['article-gender', 'contraction']) };

/** 一段法文的法文規則問題：[{ rule, index, found, fix?, message }]，照位置排（lemmas 的問題 index 是 -1，排最前面） */
export function frenchProblems(text, ctx = {}) {
  if (typeof text !== 'string') return [];
  const out = [];
  for (const r of FRENCH_RULES) for (const f of r.find(text, ctx)) out.push({ rule: r.id, ...f });
  const kept = out.filter((f) => f.index < 0 || !out.some((g) => g.index === f.index && SUPERSEDES[g.rule]?.has(f.rule)));
  return kept.sort((a, b) => a.index - b.index);
}

/** 規則表的例子（字串或物件）→ [文字, ctx]（tests/check-fr.test.ts 用） */
export function exampleContext(ex) {
  if (typeof ex === 'string') return [ex, {}];
  const cards = ex.cards ?? [];
  const lc = ex.lemmas || cards.length ? lemmaContext(ex.lemmas, cards) : {};
  return [ex.text, { ...lc, hAspire: hAspireWords(cards), spoken: ex.spoken, say: ex.say, saySlot: ex.saySlot, isSay: ex.isSay, marks: ex.marks, dictation: ex.dictation, accept: ex.accept }];
}
