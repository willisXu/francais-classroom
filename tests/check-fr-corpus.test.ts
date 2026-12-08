// 「正確句不能報錯」語料（D5）：每一句都是對的法文，內容檢查（整個流程，含 F-02 的法文規則與語言中立的規則）一項都不能報。
// 審稿或內容卡遇到誤報，先把那一句加進這裡（會失敗），再改規則（tools/check-fr-rules.mjs）。
// 沒有大括號的句子當作業的參考答案檢查（不會念、沒有 lemmas）；有大括號的是例句（有 lemmas、say、marks）或單字卡（格式見 tools/check-fr.mjs 的 checkLines）。
import { describe, expect, it } from 'vitest';
import { checkLines } from '../tools/check-fr.mjs';

/** 任務卡 T-0035 點名不能報錯的句子 */
const CARD = [
  // 省略
  "L'ami de Léa arrive.", 'Je viens si elle vient.', 'Le héros arrive.', 'Le onze, c\'est demain.', 'Le yaourt est bon.', 'La honte !', 'Les haricots sont bons.', "L'héroïne arrive.",
  // 縮合（le 是受詞代名詞）
  'Je suis content de le voir.',
  // 母音前的變形
  'Voilà mon amie.', 'Cet homme est grand.', "C'est un bel ami.", 'Ma honte est grande.', 'Ce héros est grand.', "C'est un beau garçon.",
  // 否定後的 de
  "Ce n'est pas un livre.", "Ce n'est pas du pain.", 'Je ne viens pas du Japon.', 'Pas du tout.', "Je n'ai pas un chat, mais un chien.",
  // 重音
  'Tu veux du thé ou du café ?',
  // 倒裝
  'Parle-t-il français ?', 'A-t-elle faim ?', 'Va-t-on au cinéma ?', 'Prend-il le train ?', 'Peut-il venir ?', 'Comment allez-vous ?',
  // 數字
  'Ça coûte quatre-vingts euros.', 'Il a quatre-vingt-un ans.', 'Deux cent un.', 'Vingt et un.', 'Lisez la page quatre-vingt.', 'Deux cent mille habitants.', 'Trois milles marins.',
  // 大小寫
  'Lundi, je travaille.', 'Les Français aiment le pain.', 'Le 14 Juillet, il y a un défilé.',
  // 標點（時間、網址）
  'Le train part à 14 h 30.', 'Le site est https://www.example.com/fr.',
];

/** 打招呼、咖啡館、問路、旅館：A1–A2 的日常句子 */
const DAILY = [
  'Bonjour, madame !', 'Bonsoir, monsieur.', 'Salut, ça va ?', 'Ça va bien, merci. Et toi ?', "Enchanté, je m'appelle Paul.", 'Comment vous appelez-vous ?',
  "Je m'appelle Léa, et vous ?", 'À bientôt !', 'À demain !', 'Bonne journée !', 'Au revoir et merci.', 'Excusez-moi, monsieur.', 'De rien.', 'Je vous en prie.',
  "S'il te plaît.", 'Merci beaucoup !', "Je voudrais un café, s'il vous plaît.", "Un thé et un croissant, s'il vous plaît.", "L'addition, s'il vous plaît.",
  'Je prends le menu du jour.', 'Vous avez une table pour deux ?', 'Je ne mange pas de viande.', "Je ne bois pas d'alcool.", "Il n'y a plus de pain.",
  "Je voudrais de l'eau, s'il vous plaît.", "Une carafe d'eau, s'il vous plaît.", "C'est combien ?", 'Ça fait douze euros.', 'Je paie par carte.',
  'La soupe est froide.', "J'aime le chocolat.", "Je n'aime pas le fromage.", 'Il aime beaucoup les fruits.', 'Où est la gare ?', 'Où sont les toilettes ?',
  'La gare est à droite.', 'Le musée est à gauche.', "C'est loin d'ici ?", "C'est tout près.", "Je cherche l'hôtel du Lac.", "Je vais à l'hôtel.",
  'Je vais au musée.', 'Je vais aux toilettes.', 'Il va à la plage.', 'Nous allons à Paris.', 'Le bus arrive dans dix minutes.', 'Un billet pour Lyon, s\'il vous plaît.',
  'Un aller-retour, s\'il vous plaît.', 'À quelle heure part le train ?', 'Le train est en retard.', "J'ai une réservation.", "J'ai réservé une chambre.",
  'La chambre est au troisième étage.', "L'ascenseur est en panne.", 'Je viens du Japon.', 'Il vient des États-Unis.', 'Elle vient de Taïwan.', 'Je suis de Taipei.',
];

/** h muet、h aspiré、母音開頭、y 開頭 */
const H_AND_VOWELS = [
  "L'hôtel est grand.", 'Cet hôtel est cher.', "L'homme est là.", 'Cet homme est mon père.', 'Il est huit heures.', 'Il est onze heures.', 'Le onzième jour.',
  'Les héros sont fatigués.', 'Le haut de la page.', 'La hauteur de la tour.', "J'ai honte.", "C'est un hasard.", "Le hall de l'hôtel.", 'Les haricots verts.',
  "Un hamburger, s'il vous plaît.", 'Le hockey est un sport.', "L'huile d'olive.", "L'hiver est froid.", "L'histoire de France.", 'Mon histoire.', 'Son école est loin.',
  'Mon amie Claire.', "Ton adresse, s'il te plaît.", "Notre hôtel est près de la gare.", 'Le yoga, c\'est bien.', 'Mais oui !', 'Le oui et le non.', "C'est l'amie de Hugo.",
  "C'est le livre d'Anne.", "Je pense qu'il vient.", "S'il pleut, je reste.", 'Si elle vient, je viens.', "Jusqu'à demain.", "Lorsqu'il arrive, on mange.",
  "Puisqu'il pleut, je reste.", "Quelqu'un est là ?", "Aujourd'hui, il fait beau.", "Il fait beau aujourd'hui.", "C'est ce à quoi je pense.", 'Prends-le avec toi.',
  'Donne-le à Paul.', 'Puis-je entrer ?', "J'y vais.", "Je n'y vais pas.", "Il n'en veut pas.", 'Les yeux bleus.', "L'Inde est grande.",
  "Le hip-hop, c'est super.", "J'habite à Lyon.", "C'est le livre d'Yves.", 'À partir de demain.',
];

/** 縮合、母音前的變形、否定、倒裝 */
const GRAMMAR = [
  'Il commence à le comprendre.', "C'est difficile de le dire.", 'Je suis prêt à les aider.', 'Je parle du film.', 'Le prix du billet.', 'La porte des toilettes.',
  'Il pense aux vacances.', 'Je viens de la gare.', "Je bois de l'eau.", 'Un bel homme.', 'Un nouvel ami.', 'Le nouvel an.', 'Un vieil ami.', 'Un vieux monsieur.',
  'Une belle amie.', 'Ce garçon est gentil.', 'Cette amie est gentille.', 'Ces amis sont gentils.', 'Il est bel et bien parti.', 'Je ne sais pas.', 'Je ne comprends pas.',
  "Je n'ai pas de voiture.", "Il n'a pas d'argent.", 'Je ne prends pas de sucre.', 'Je ne veux pas de dessert.', "Ce n'est pas un problème.", "Ce n'est pas une bonne idée.",
  "Ce n'est pas de l'eau.", 'Je ne suis pas un touriste.', 'Il ne vient pas de la gare.', 'Je ne parle pas du film.', "Je n'aime pas du tout le café.",
  'Elle ne mange que des légumes.', "Vous n'avez pas une table pour deux ?", "Je n'ai pas un seul euro.", 'Où habitez-vous ?', 'Que voulez-vous ?', 'Aime-t-il le café ?',
  'Y a-t-il un bus ?', 'Mange-t-elle ici ?', "Comment s'appelle-t-il ?", 'Quel âge a-t-elle ?', 'Où va-t-on ?', 'Que dit-on ?', 'Est-ce que tu viens ?',
  "Qu'est-ce que c'est ?", 'Qui est-ce ?', "Je n'ai pas besoin du livre.", "Je n'ai pas peur des chiens.", "Il n'y a pas de bus.", "Je n'ai jamais eu de chat.",
];

/** 數字、大小寫、重音、標點 */
const SPELLING = [
  'Quatre-vingt-dix.', 'Deux cents euros.', 'Deux cent cinquante euros.', 'Trois cents personnes.', 'Mille euros.', 'Deux mille vingt-six.', 'Soixante et onze.',
  'Cent euros.', 'Les années quatre-vingt.', 'Quatre-vingt mille.', 'Je travaille le lundi.', 'Le 14 Juillet, c\'est la fête nationale.', 'Mon anniversaire est en janvier.',
  'Nous sommes le 3 mars.', 'Il parle français et anglais.', "J'apprends le français.", 'Il parle aux Français.', 'Elle est française.', 'Paris est en France.',
  'Le 1er Mai, on ne travaille pas.', 'La planète Mars.', 'Ça va ?', 'Déjà ?', 'Voilà !', 'Très bien.', 'Je parle français.', 'Un garçon.', 'La leçon.', "J'ai reçu une lettre.",
  'Ma sœur.', 'Mon cœur.', 'Un œuf.', 'Nous mangeons.', 'Nous commençons.', "S'il vous plaît.", 'Je veux connaître Paris.', 'Une boîte.', 'Le goût.', 'Le maître.',
  'Il a bientôt dix-huit ans.', "D'où venez-vous ?", 'Il y a une île.', 'Le dîner est prêt.', 'Attention : la porte se ferme.', 'Il dit « Bonjour ».',
  '« Bonjour ! » dit Léa.', 'Quoi ?!', 'Vraiment ? Oui !', 'Écrivez à contact@example.com.', 'Ah bon ? Pourquoi ?', 'Le train de 8 h part.',
];

/** 有 lemmas 的例句：冠詞與陰陽性看卡片（le livre 書 sample-0028／la livre 磅 sample-0029）、念法標記、say */
const CARDS = [
  { id: 'sample-0901', lemma: 'voir', pos: 'verb', verb: { class: 'irregular', aux: 'avoir', pp: 'vu' } },
  { id: 'sample-0902', lemma: 'content', pos: 'adjective' },
  { id: 'sample-0903', lemma: 'hôtel', pos: 'noun', gender: 'm' },
  { id: 'sample-0904', lemma: 'avoir', pos: 'verb', verb: { class: 'irregular', aux: 'avoir', pp: 'eu' } },
  { id: 'sample-0905', lemma: 'haricot', pos: 'noun', gender: 'm', h_aspire: true },
  { id: 'sample-0906', lemma: 'honte', pos: 'noun', gender: 'f', h_aspire: true },
  { id: 'sample-0907', lemma: 'chat', pos: 'noun', gender: 'm' },
  { id: 'sample-0908', lemma: 'chien', pos: 'noun', gender: 'm' },
  { id: 'sample-0909', lemma: 'pain', pos: 'noun', gender: 'm' },
  { id: 'sample-0910', lemma: 'train', pos: 'noun', gender: 'm' },
  { id: 'sample-0911', lemma: 'partir', pos: 'verb', verb: { class: 'irregular', aux: 'être' } },
];
const EXAMPLES = [
  { fr: 'Je suis content de le voir.', lemmas: ['je', 'être', 'content', 'de', 'le', 'voir'] },
  { fr: 'Le livre est ici.', lemmas: ['le', 'sample-0028', 'être', 'ici'] },
  { fr: 'La livre de sucre est ici.', lemmas: ['le', 'sample-0029', 'de', 'sucre', 'être', 'ici'] },
  { fr: "Une livre de sucre, s'il vous plaît.", lemmas: ['un', 'sample-0029', 'de', 'sucre', "s'il vous plaît"] },
  { fr: "C'est une étudiante.", lemmas: ['ce', 'être', 'un', 'étudiant'] },
  { fr: "C'est un étudiant.", lemmas: ['ce', 'être', 'un', 'étudiant'] },
  { fr: 'Léa est étudiante.', lemmas: ['être', 'étudiant'] },
  { fr: 'Un élève et une élève.', lemmas: ['un', 'élève', 'et'] },
  { fr: 'Voilà mon amie.', lemmas: ['voilà', 'mon', 'ami'] },
  { fr: 'Cet hôtel est petit.', lemmas: ['ce', 'hôtel', 'être', 'petit'] },
  { fr: 'Voilà ma honte.', lemmas: ['voilà', 'mon', 'honte'] },
  { fr: 'Voilà le héros.', lemmas: ['voilà', 'le', 'héros'] },
  { fr: 'Voilà les haricots.', lemmas: ['voilà', 'le', 'haricot'] },
  { fr: "Voilà l'eau.", lemmas: ['voilà', 'le', 'eau'] },
  { fr: 'Voilà la plage.', lemmas: ['voilà', 'le', 'plage'] },
  { fr: "Je voudrais une bouteille d'eau.", lemmas: ['je', 'vouloir', 'un', 'bouteille', 'de', 'eau'] },
  { fr: 'Le café et le thé sont chauds.', lemmas: ['le', 'café', 'et', 'thé', 'être', 'chaud'] },
  { fr: "Je n'ai pas un chat, mais un chien.", lemmas: ['je', 'ne', 'avoir', 'pas', 'un', 'chat', 'mais', 'chien'] },
  { fr: "Ce n'est pas du pain.", lemmas: ['ce', 'ne', 'être', 'pas', 'du', 'pain'] },
  { fr: 'Les amis prennent un café.', lemmas: ['le', 'ami', 'prendre', 'un', 'café'], marks: 'Les‿amis prenn{ent} un café.' },
  { fr: 'Vous êtes ici.', lemmas: ['vous', 'être', 'ici'], marks: 'Vous‿êtes ici.' },
  { fr: 'Ils ont un café.', lemmas: ['il', 'avoir', 'un', 'café'], marks: 'Ils‿ont un café.' },
  { fr: 'Les hôtels sont petits.', lemmas: ['le', 'hôtel', 'être', 'petit'], marks: 'Les‿hôtels sont peti{ts}.' },
  { fr: 'Les haricots sont chauds.', lemmas: ['le', 'haricot', 'être', 'chaud'], marks: 'Les harico{ts} sont chau{ds}.' },
  { fr: 'M. Martin prend un café.', say: 'Monsieur Martin prend un café.', lemmas: ['prendre', 'un', 'café'] },
  { fr: 'Mme Martin prend un thé.', say: 'Madame Martin prend un thé.', lemmas: ['prendre', 'un', 'thé'] },
  { fr: 'Il est 8 h.', say: 'Il est huit heures.', lemmas: ['il', 'être', 'heure'] },
  { fr: 'Le café est à 2 €.', say: 'Le café est à deux euros.', lemmas: ['le', 'café', 'être', 'à'] },
  { fr: 'Le train part à 14 h 30.', say: 'Le train part à quatorze heures trente.', lemmas: ['le', 'train', 'partir', 'à', 'heure'] },
];

/** F-04：會出在聽寫的例句（會話、例句）。念法一樣的寫法有寫 accept；連音、不是 -er 動詞、只有非人稱、有數字（不出聽寫）的不用寫 */
const DICTATION_CARDS = [
  { id: 'sample-0921', lemma: 'parler', pos: 'verb', verb: { class: 'er', aux: 'avoir' } },
  { id: 'sample-0922', lemma: 'habiter', pos: 'verb', verb: { class: 'er', aux: 'avoir' } },
  { id: 'sample-0923', lemma: 'manger', pos: 'verb', verb: { class: 'er', aux: 'avoir' } },
  { id: 'sample-0924', lemma: 'regarder', pos: 'verb', verb: { class: 'er', aux: 'avoir' } },
  { id: 'sample-0925', lemma: 'aller', pos: 'verb', verb: { class: 'irregular', aux: 'être' } },
  { id: 'sample-0926', lemma: 'neiger', pos: 'verb', verb: { class: 'er', aux: 'avoir' } },
  { id: 'sample-0927', lemma: "s'appeler", pos: 'verb', verb: { class: 'er', aux: 'être', reflexive: true } },
  { id: 'sample-0929', lemma: 'rester', pos: 'verb', verb: { class: 'er', aux: 'être' } },
  { id: 'sample-0930', lemma: 'place', pos: 'noun', gender: 'f' },
];
/** 念法一樣的有 accept（倒裝的 Parle-t-il 也算）；非人稱的 il（Il reste des places ?）寫 accept: [] 明寫只收這一種 */
const DICTATION = [
  { fr: 'Il parle avec le serveur.', accept: ['Ils parlent avec le serveur.'], lemmas: ['il', 'parler', 'avec', 'le', 'serveur'] },
  { fr: "Elle s'appelle Léa.", accept: ["Elles s'appellent Léa."], lemmas: ['elle', "s'appeler"] },
  { fr: 'Ils ne mangent pas de pain.', accept: ['Il ne mange pas de pain.'], lemmas: ['il', 'ne', 'manger', 'pas', 'de', 'pain'] },
  { fr: 'Elle les regarde.', accept: ['Elles les regardent.'], lemmas: ['elle', 'le', 'regarder'] },
  { fr: 'Elle aime le café.', lemmas: ['elle', 'aimer', 'le', 'café'] },
  { fr: 'Ils habitent à Paris.', lemmas: ['il', 'habiter', 'à'], marks: 'Ils‿habit{ent} à Paris.' },
  { fr: 'Ils vont à Paris.', lemmas: ['il', 'aller', 'à'] },
  { fr: 'Il neige.', lemmas: ['il', 'neiger'] },
  { fr: 'Je les regarde.', lemmas: ['je', 'le', 'regarder'] },
  { fr: 'Parle-t-il avec le serveur ?', accept: ['Parlent-ils avec le serveur ?'], lemmas: ['parler', 'il', 'avec', 'le', 'serveur'] },
  { fr: 'Il reste des places ?', accept: [], lemmas: ['il', 'rester', 'un', 'place'] },
  { fr: 'Il regarde le train à 8 h.', say: 'Il regarde le train à huit heures.', lemmas: ['il', 'regarder', 'le', 'train', 'à', 'heure'] },
  { fr: 'Enchantée !', accept: ['Enchanté !'], lemmas: ['enchanté'] },
];

/** F-02 第一輪法文審稿點名的誤報（每一句都是對的法文） */
const REVIEW_R1 = [
  // 否定後的 de：de lait 不是 de la；強調；客氣的否定問句
  'Je ne bois pas de lait.', "Il n'y a pas un chat.", "Je n'ai pas une minute.", "Je n'ai pas une seule minute.", "Tu n'as pas un stylo ?", "Vous n'auriez pas une chambre ?",
  // h＋y 是母音開頭
  "L'hypermarché est grand.", 'Cet hypermarché est grand.', "L'hygiène est importante.", "C'est une hypothèse.", "L'hymne national.",
  // h aspiré 動詞的變化形
  "Je hume l'air.", 'Je hisse la voile.', 'Il hoche la tête.', 'Je ne harcèle personne.',
  // nouveau、vieux 當名詞，後面是動詞
  'Le nouveau arrive.', 'Le vieux habite ici.',
  // a 是動詞（不是 à）
  'Marie, ma sœur, a ce soir un rendez-vous.',
  // 冒號後的引語、帶連字號的街名
  'Il dit : « Lundi, je travaille. »', 'Rendez-vous place du 14-Juillet.', 'Il habite rue du 8-Mai-1945.',
  // boiter 的變化
  'Il boite un peu.', 'Elle ne boite plus.',
];

/** F-02 複驗：地名前的 aux、en、d'、des 與時間說法的 à（改規則以後不能誤報） */
const REVIEW_R3 = [
  // 地名：複數用 aux／des，陰性或母音開頭的國名用 en／d'，城市用 à／d'；h aspiré 的地名照樣 au（au Havre）
  'Je vais aux États-Unis.', 'Il vient des États-Unis.', 'Le président des États-Unis.', 'Je vais en Italie.', "Je viens d'Italie.", 'Il habite en Iran.',
  "Elle vient d'Iran.", 'Nous allons aux Antilles.', 'Je vais à Amsterdam.', "Je viens d'Amsterdam.", 'Je vais au Havre.', 'Je vais au Japon.', 'Je viens du Canada.',
  // 一般名詞照舊：先省略再縮合
  "Je vais à l'aéroport.", "Il a de l'argent.", "Je vais à l'Opéra ce soir.",
  // à＋時間說法（可以再接 matin、soir、midi）；a 是動詞的句子
  'À demain matin !', 'Merci, à demain matin !', 'À ce soir !', 'À bientôt, à ce soir !', 'À midi !', 'Salut, à lundi soir !', 'Paul, mon frère, a demain matin un examen.',
];

/** 整個流程（tools/check-fr.mjs 的 checkLines）跑一組句子：每一項問題寫成「第幾行 [規則] 找到的字：說明」 */
function problems(lines: string[]) {
  const r = checkLines(lines.join('\n'));
  return r.findings.map((f) => `第 ${r.lineOf(f)} 行「${lines[r.lineOf(f) - 1] ?? ''}」[${f.rule}] ${f.found ?? ''}：${f.message}`);
}

describe('正確句語料：0 誤報', () => {
  it(`任務卡點名的句子（${CARD.length} 句）`, () => expect(problems(CARD)).toEqual([]));
  it(`打招呼、咖啡館、問路、旅館（${DAILY.length} 句）`, () => expect(problems(DAILY)).toEqual([]));
  it(`h muet、h aspiré、母音與 y 開頭、省略（${H_AND_VOWELS.length} 句）`, () => expect(problems(H_AND_VOWELS)).toEqual([]));
  it(`縮合、母音前的變形、否定、倒裝（${GRAMMAR.length} 句）`, () => expect(problems(GRAMMAR)).toEqual([]));
  it(`數字、大小寫、重音、標點（${SPELLING.length} 句）`, () => expect(problems(SPELLING)).toEqual([]));
  it(`有 lemmas 的例句：冠詞與陰陽性看卡片 id、人的陰性形、念法標記、say（${EXAMPLES.length} 句）`, () => {
    const lines = [...CARDS.map((c) => JSON.stringify(c)), ...EXAMPLES.map((e) => JSON.stringify(e))];
    expect(problems(lines)).toEqual([]);
  });

  it(`F-04：會出在聽寫的例句（${DICTATION.length} 句：念法一樣的有 accept；連音、不是 -er 動詞、非人稱、有數字的不用寫）`, () => {
    const lines = [...CARDS, ...DICTATION_CARDS, { id: 'sample-0928', lemma: 'enchanté', pos: 'adjective' }].map((c) => JSON.stringify(c)).concat(DICTATION.map((e) => JSON.stringify(e)));
    expect(problems(lines)).toEqual([]);
  });
  it('F-04：同一批聽寫的例句拿掉 accept，念法一樣的那幾句就報 dictation-accept（確認語料真的有跑到這條規則）', () => {
    const lines = [...CARDS, ...DICTATION_CARDS].map((c) => JSON.stringify(c)).concat(DICTATION.slice(0, 4).map(({ accept: _a, ...e }) => JSON.stringify(e)));
    expect(problems(lines).map((p) => /\[([\w-]+)\]/.exec(p)?.[1])).toEqual(['dictation-accept', 'dictation-accept', 'dictation-accept', 'dictation-accept']);
  });

  it(`第一輪法文審稿點名的誤報（${REVIEW_R1.length} 句）`, () => expect(problems(REVIEW_R1)).toEqual([]));
  it(`複驗：地名前的 aux、en、d'、des 與時間說法的 à（${REVIEW_R3.length} 句）`, () => expect(problems(REVIEW_R3)).toEqual([]));

  it('語料本身會報錯：同一批句子改錯一個字，就報那一條（確認語料真的有跑到法文規則）', () => {
    const broken = ['Je suis content de le voir.', 'Parle-il français ?', 'Il parle Français.', 'Ça va?'];
    expect(problems(broken).map((p) => /\[([\w-]+)\]/.exec(p)?.[1])).toEqual(['inversion', 'capital', 'punct-fr']);
  });
});

it('語料的總數（回報用）', () => {
  const total = CARD.length + DAILY.length + H_AND_VOWELS.length + GRAMMAR.length + SPELLING.length + EXAMPLES.length + DICTATION.length;
  expect(total).toBeGreaterThan(250);
});
