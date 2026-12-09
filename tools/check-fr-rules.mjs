/**
 * 內容檢查的規則表（tools/check-fr.mjs 用）：拼寫、重音、省略號、簡體字、功能詞。
 * 審稿抓到的錯一律加進這裡（每條附一個做錯的例子和不能報錯的例子，tests/check-fr.test.ts 會跑）。
 * 冠詞與所有格的規則在 src/lib/french.mjs（網站也用同一份）。
 */

/**
 * 拼寫規則：pattern 找到的地方用 fix 換掉就是對的寫法。
 * bad：一定要報錯的寫法；good：不能報錯的寫法（審稿抓到誤報時加進來）。
 */
const keepCase = (src, right) => (/^\p{Lu}/u.test(src) ? right[0].toUpperCase() + right.slice(1) : right);

/** 一定有重音記號或軟音符的常用字：沒有記號就不是法文 */
const MUST_ACCENT = {
  tres: 'très', deja: 'déjà', voila: 'voilà', apres: 'après', cafe: 'café', ecole: 'école', etudiant: 'étudiant', etudiante: 'étudiante',
  etudiants: 'étudiants', francais: 'français', francaise: 'française', garcon: 'garçon', lecon: 'leçon', bientot: 'bientôt', etre: 'être',
  meme: 'même', hotel: 'hôtel', ete: 'été', frere: 'frère', mere: 'mère', pere: 'père', tete: 'tête', fete: 'fête', numero: 'numéro',
  telephone: 'téléphone', metro: 'métro', theatre: 'théâtre', eglise: 'église', probleme: 'problème', reponse: 'réponse', biere: 'bière',
  cle: 'clé', gateau: 'gâteau', gateaux: 'gâteaux', fenetre: 'fenêtre', foret: 'forêt', velo: 'vélo', the: 'thé', desole: 'désolé',
  desolee: 'désolée', enchante: 'enchanté', enchantee: 'enchantée', premiere: 'première', derniere: 'dernière', deuxieme: 'deuxième',
  troisieme: 'troisième', musee: 'musée', idee: 'idée', fatiguee: 'fatiguée', ca: 'ça',
};
/** 重音方向錯（é 和 è）：常見的錯字 */
const WRONG_DIRECTION = {
  trés: 'très', aprés: 'après', prés: 'près', frére: 'frère', mére: 'mère', pére: 'père', probléme: 'problème', systéme: 'système',
  piéce: 'pièce', siécle: 'siècle', derniére: 'dernière', premiére: 'première', biére: 'bière', deuxiéme: 'deuxième', troisiéme: 'troisième',
  modéle: 'modèle', fidéle: 'fidèle', célébre: 'célèbre',
};

export const SPELLING_RULES = [
  {
    id: 'missing-accent',
    title: '漏打重音或軟音符',
    pattern: new RegExp(`(?<![\\p{L}'’])(${Object.keys(MUST_ACCENT).join('|')})(?![\\p{L}'’])`, 'giu'),
    fix: (m) => keepCase(m, MUST_ACCENT[m.toLowerCase()]),
    message: '這個字一定有重音記號或軟音符（très、déjà、café、français、garçon、ça）',
    bad: ['Merci tres bien.', 'Ca va ?', 'Je suis etudiant.', 'Un cafe, merci.', 'Le garcon mange.'],
    good: ['très', 'Ça va ?', 'étudiant', 'café', 'cave', 'car', 'thème', 'la tête', "c'est", 'ce café'],
  },
  {
    id: 'accent-direction',
    title: 'è 和 é 寫反',
    pattern: new RegExp(`(?<!\\p{L})(${Object.keys(WRONG_DIRECTION).join('|')})(?!\\p{L})|[áíóú]`, 'giu'),
    fix: (m) => {
      const w = WRONG_DIRECTION[m.toLowerCase()];
      if (w) return keepCase(m, w);
      return { á: 'à', í: 'î', ó: 'ô', ú: 'ù', Á: 'À', Í: 'Î', Ó: 'Ô', Ú: 'Ù' }[m] ?? m;
    },
    message: '字尾是「子音＋e」的音節前用 è（très、après、mère、problème）；法文沒有 á、í、ó、ú',
    bad: ['trés bien', 'aprés', 'ma mére', 'un probléme', 'á demain'],
    good: ['très', 'après', 'mère', 'problème', 'été', 'à demain', 'café'],
  },
  {
    id: 'a-grave',
    title: '介系詞 à 的重音',
    pattern: /(?<=^|[.!?…—]\s*)A(?=\s(?:bientôt|demain|plus tard|tout à l'heure|tout de suite|ce soir)(?!\p{L}))|(?<=,\s)a(?=\s(?:bientôt|demain|plus tard|tout à l'heure|ce soir)(?!\p{L}))/gu,
    fix: (m) => (m === 'A' ? 'À' : 'à'),
    message: '「À bientôt」「à demain」的 à 是介系詞，要有重音；沒有重音的 a 是動詞 avoir（il a）',
    bad: ['A bientôt !', 'Merci, a demain !', 'Au revoir. A plus tard !'],
    good: ['À bientôt !', 'Il a demain un examen.', 'Elle a bientôt fini.', 'à demain'],
  },
  {
    id: 'apostrophe-space',
    title: '省略號後面不空格',
    pattern: /(?<!\p{L})(l|d|j|m|t|s|n|c|qu|jusqu|lorsqu|puisqu)['’]\s+(?=\p{L})/giu,
    fix: (_m, w) => `${w}'`,
    message: "省略的字直接接下一個字：l'ami、d'eau、j'aime、qu'il",
    bad: ["l' ami", "qu' il", "J' aime le café."],
    good: ["l'ami", "aujourd'hui", "Qu'est-ce que c'est ?"],
  },
  {
    id: 'fullwidth-punct',
    title: '法文用半形標點',
    pattern: /[，。？！：；（）「」]/gu,
    fix: (m) => ({ '，': ',', '。': '.', '？': '?', '！': '!', '：': ':', '；': ';', '（': '(', '）': ')', '「': '"', '」': '"' })[m] ?? m,
    message: '法文的句子用半形標點（, . ? !）',
    bad: ['Salut，ça va？'],
    good: ['Salut, ça va ?'],
  },
  {
    id: 'punct-space',
    title: '標點後面空一格',
    pattern: /[,;:!?](?=\p{L})/gu,
    fix: (m) => `${m} `,
    message: '逗號、問號、驚嘆號後面接字要空一格',
    bad: ['Salut !Ça va ?', 'Oui,merci.'],
    good: ['Salut ! Ça va ?', 'Oui, merci.'],
  },
  {
    id: 'space-before',
    title: '? ! : ; 前面空一格',
    pattern: /(?<=[\p{L}.)»"'’])[?!:;]/gu,
    fix: (m) => ` ${m}`,
    message: '法文的 ? ! : ; 前面要空一格（Bonjour !、Ça va ?）；逗號、句號前面不空',
    bad: ['Bonjour!', 'Ça va?', 'Attention: le train arrive.'],
    good: ['Bonjour !', 'Ça va ?', 'Quoi ?!', 'Il est 10:30.', 'Oui, merci.'],
  },
  {
    id: 'apostrophe-typographic',
    title: '用直的省略號',
    pattern: /[’‘]/gu,
    fix: () => "'",
    message: "省略號一律用直的 '（彎的會讓搜尋、念讀、作答比對不一致）",
    bad: ['l’ami'],
    good: ["l'ami"],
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
    message: '前後不留空白、不連續兩個空白；逗號、句號前面不空格',
    bad: ['Merci , madame.', 'Ça  va ?', ' Salut'],
    good: ['Merci, madame.', 'Ça va ?', 'Merci ! — De rien.'],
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
 * 功能詞：冠詞、介系詞（含縮合的 au、du）、人稱代名詞、連接詞、否定詞。
 * 這些字不必做單字卡；其他的字（包括 être、avoir、comment、aussi）都要有單字卡才能出現在課文裡。
 * 原形一律寫完整的字（l' 寫 le、d' 寫 de、du 寫 de＋le）。內容卡改不到這個檔（tools/），要加字請開程式卡。
 */
export const FUNCTION_WORDS = new Set([
  'le', 'la', 'les', "l'", 'un', 'une', 'des', 'du', 'au', 'aux',
  'de', "d'", 'à', 'en', 'dans', 'sur', 'sous', 'avec', 'pour', 'par', 'sans', 'chez', 'entre', 'vers',
  'je', "j'", 'tu', 'il', 'elle', 'on', 'nous', 'vous', 'ils', 'elles', 'me', "m'", 'te', "t'", 'se', "s'", 'moi', 'toi', 'lui', 'eux',
  'y', 'ce', "c'", 'ça', 'cela',
  'et', 'ou', 'mais', 'que', "qu'", 'qui', 'ne', "n'", 'pas', 'si',
]);
