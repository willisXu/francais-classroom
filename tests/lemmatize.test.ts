// 變化形還原成原形（F-03，src/lib/verbs.mjs 的 lemmatize、lemmaInSentence）：內容檢查的新詞用它，lemmas 可以寫變化形
import { describe, expect, it } from 'vitest';
import { conjugate, IRREGULAR, lemmaInSentence, lemmatize, PERSONS } from '../src/lib/verbs.mjs';

const lemmas = (text: string, verbs: string[] = []) => lemmatize(text, verbs).map((x) => x.lemmas.join('＋'));

describe('lemmatize', () => {
  it('現在式：suis → être（也可能是 suivre）；拼字變化、反身動詞', () => {
    expect(lemmas('suis')).toEqual(['être', 'suivre']);
    expect(lemmas('mangeons')).toEqual(['manger']);
    expect(lemmas('achète')).toEqual(['acheter']);
    expect(lemmas("m'appelle")).toContain("s'appeler");
    expect(lemmas('paye')).toEqual(['payer']);
    expect(lemmas('chantent')).toEqual([]);
    expect(lemmas('chantent', ['chanter'])).toEqual(['chanter']);
  });
  it('複合過去式拆成助動詞＋動詞：ai mangé → avoir＋manger、est tombée → être＋tomber；助動詞用反的不認', () => {
    expect(lemmas('ai mangé')).toEqual(['avoir＋manger']);
    expect(lemmas('est tombée')).toEqual(['être＋tomber']);
    expect(lemmas('me suis levé', ['se lever'])).toContain('être＋se lever');
    expect(lemmas('suis mangé')).toEqual([]);
    expect(lemmas('a tombé')).toEqual([]);
    // 有受詞時用 avoir
    expect(lemmas('a sorti')).toEqual(['avoir＋sortir']);
  });
  it("近未來、剛剛過去：vais manger → aller＋manger、viens d'arriver → venir＋arriver", () => {
    expect(lemmas('vais manger')).toEqual(['aller＋manger']);
    expect(lemmas("viens d'arriver")).toEqual(['venir＋arriver']);
  });
  it('每個不規則動詞的每個人稱都還原得回來', () => {
    for (const v of Object.keys(IRREGULAR)) for (const p of PERSONS) expect(lemmas(conjugate(v, 'present', p)), `${v} ${p}`).toContain(v);
  });
});

describe('lemmaInSentence：在這一句裡真的是動詞才算', () => {
  const known = new Set(['être', 'avoir', 'aller', 'manger', 'porter', 'ouvrir', 'fermer', 'partir', 'lire', 'tomber', 'train', 'café', 'mourir', 'entrer', 'visiter', 'doubler', 'calmer', 'savoir', 'permettre', 'habiter', 'chambre', 'hôtel', 'fêter', 'matelas', 'sortir', 'glacer', 'aimer', 'danser', 'faire', 'avoir', 'choisir', 'remplir', 'plat']);
  const opts = { verbs: ['porter', 'fermer', 'manger', 'entrer', 'visiter', 'doubler', 'calmer', 'habiter', 'fêter', 'sortir', 'glacer', 'aimer', 'danser', 'choisir', 'remplir'], nouns: new Set(['train', 'café', 'chambre', 'hôtel', 'matelas', 'plat']) };
  const ok = (entry: string, sentence: string) => lemmaInSentence(entry, sentence, known, opts);
  it('是動詞', () => {
    for (const [entry, sentence, want] of [
      ['suis', 'Je suis ici.', 'être'], ['ai mangé', "J'ai mangé.", 'avoir＋manger'], ['ai mangé', "Je n'ai pas encore mangé.", 'avoir＋manger'],
      ['mangé', 'Avez-vous mangé ?', 'manger'], ['porte', 'Je la porte.', 'porter'], ['porte', 'Léa porte un manteau.', 'porter'], ['part', 'Le train part à huit heures.', 'partir'],
      ['ouvre', 'Le café ouvre.', 'ouvrir'], ['ferme', 'Ferme la porte.', 'fermer'], ['est tombée', 'Elle est tombée.', 'être＋tomber'], ['vais manger', 'Je vais manger.', 'aller＋manger'], ['été', "J'ai été malade.", 'être'],
      ['mort', 'Il est mort.', 'mourir'],
      ['est', 'Quel est votre nom ?', 'être'], ['est', 'Tout est là.', 'être'], ['habite', 'Où habite Marie ?', 'habiter'], ['habite', 'Paul habite à Paris.', 'habiter'], ['aime', 'Ma fille aime danser.', 'aimer'], ['fait', 'Que fait-il ?', 'faire'], ['as', 'As-tu faim ?', 'avoir'], ['ferme', 'Le café ferme à six heures.', 'fermer'], ['ferme', 'Le café ferme le lundi.', 'fermer'], ['choisis', 'Choisis un plat.', 'choisir'], ['choisissons', 'Nous choisissons.', 'choisir'], ['ouverte', "Je l'ai ouverte.", 'ouvrir'],
    ])
      expect(ok(entry, sentence)?.join('＋'), `${entry}｜${sentence}`).toBe(want);
  });
  it('和動詞同形的名詞、形容詞不算：la porte、l\'été、le lit、une petite ferme、est ouvert、une entrée', () => {
    for (const [entry, sentence] of [
      ['porte', 'Ouvre la porte.'], ['porte', 'La grande porte est là.'], ['été', "J'aime l'été."], ['lit', 'Le lit est grand.'], ['ferme', "C'est une petite ferme."], ['ferme', 'Petite ferme à vendre'],
      ['ouvert', 'Le café est ouvert.'], ['entrée', "J'ai une entrée."], ['porte', 'Porte fermée'],
      ['porte', 'Bonjour Paul. Porte 12 ?'], ['visite', 'Visite du musée à dix heures.'], ['visite', 'À Paris, visite du musée.'], ['double', 'Une chambre double.'], ['calme', 'Un hôtel calme.'], ['savons', 'Elle achète trois savons.'], ['permis', 'Vous avez permis ?'], ['visite', 'Visite le samedi et le dimanche.'], ['fête', 'Fête le 14 juillet.'], ['ferme', 'Je voudrais un matelas ferme.'], ['entrée', "C'est entrée libre."], ['sortie', "C'est sortie deux."], ['glaçons', 'Un coca sans glaçons.'], ['glaçons', 'Je voudrais des petits glaçons.'], ['choisis', 'Les plats choisis sont bons.'], ['remplis', 'Deux verres remplis.'], ['sommes', 'De grosses sommes.'], ['visite', 'Visite le week-end.'], ['visite', 'Chez nous visite libre.'], ['porte', 'Rendez-vous porte 3.'], ['visite', 'De Paris visite à Versailles.'],
    ])
      expect(ok(entry, sentence), `${entry}｜${sentence}`).toBeNull();
  });
  it('句子裡沒有這個寫法、原形沒有卡：不算', () => {
    expect(ok('suis', 'Il est là.')).toBeNull();
    expect(ok('bois', 'Je bois.')).toBeNull();
    expect(ok('ai bu', "J'ai bu.")).toBeNull();
  });
});
