import { Fragment, useId, type Ref } from 'react';
import type { VocabItem } from '../data/types';
import { POS_LABEL, genderInfo } from '../lib/vocab';
import { cardWithArticle, isEpicene, isHAspire } from '../lib/french.mjs';
import { SpeakIcon } from './Speak';
import { Fr } from './Fr';

/**
 * 名詞的陰陽性標記，照字典的寫法：m.（陽性）、f.（陰性）、m./f.（陰陽同形：élève）、加 pl.（只有複數：toilettes）。
 * 不是名詞、沒寫陰陽性時不畫。畫面上是縮寫，讀螢幕軟體念中文。l'eau 這種省略的冠詞看不出陰陽性，所以冠詞旁邊照樣標。
 */
export function GenderMark({ item }: { item: Pick<VocabItem, 'pos' | 'gender' | 'lemma' | 'fem' | 'number'> }) {
  const g = genderInfo(item);
  if (!g) return null;
  return (
    <span className="g-mark">
      <span aria-hidden="true">{g.mark}</span>
      <span className="sr-only">（{g.label}）</span>
    </span>
  );
}

/** 單字卡背面一段說明裡的一小段：中文（zh），或法文（fr：lang="fr"，標點照法文顯示） */
export type FactSeg = { zh: string } | { fr: string };
/** 單字卡背面的一段說明：一小段一小段照順序接起來（「le café／les cafés」「複數 mesdames」「le héros（h aspiré：…）／l'héroïne」） */
export type FactPart = FactSeg[];

/**
 * 名詞加上推導出的冠詞（src/lib/french.mjs）：「le café／les cafés」「l'eau／les eaux」「le héros／les héros」；
 * 人的名詞有陰性形（fem）時另外列「un étudiant／une étudiante」；只有複數的字是「les toilettes」（「只有複數」寫在陰陽性那一段，不重複）。
 * h aspiré 的字另外一段「h aspiré（不省略、不連音）」；有不同的陰性形時只標在原形旁，陰性形照自己的冠詞：
 * 「le héros（h aspiré：不省略、不連音）／l'héroïne」（陰性形自己也是 h aspiré 時才標：la handicapée（h aspiré））。
 * 不是名詞、稱呼（madame、monsieur）時沒有冠詞，推導不了的複數另外列（複數 mesdames）。
 */
export function articleFactParts(item: VocabItem): FactPart[] {
  const out: FactPart[] = [];
  const sg = cardWithArticle(item);
  const pl = cardWithArticle(item, { number: 'pl' });
  if (sg) out.push([{ fr: pl && pl !== sg ? `${sg}／${pl}` : sg }]);
  else if (item.plural && item.plural !== item.lemma) out.push([{ zh: '複數 ' }, { fr: item.plural }]);
  // h aspiré 只算原形：有不同的陰性形時標在原形旁（le héros（h aspiré）／l'héroïne），不另外一段，免得看起來兩個都是
  const fem = sg && item.fem ? cardWithArticle(item, { feminine: true }) : null;
  const hBesideLemma = !!(fem && item.h_aspire && !isEpicene(item));
  if (fem && item.fem && hBesideLemma)
    out.push([{ fr: sg! }, { zh: '（h aspiré：不省略、不連音）／' }, { fr: fem }, ...(isHAspire(item.fem) ? [{ zh: '（h aspiré）' }] : [])]);
  else if (fem) out.push([{ fr: `${cardWithArticle(item, { definite: false })}／${cardWithArticle(item, { definite: false, feminine: true })}` }]);
  if (item.h_aspire && !hBesideLemma) out.push([{ zh: 'h aspiré（不省略、不連音）' }]);
  return out;
}

/** articleFactParts 的文字（測試、搜尋用）：「le café／les cafés」「複數 mesdames」 */
export const articleFacts = (item: VocabItem): string[] => articleFactParts(item).map((p) => p.map((s) => ('fr' in s ? s.fr : s.zh)).join(''));

/**
 * 單字卡的背面：意思、詞性（名詞加上陰陽性、推導出的冠詞與複數）、動詞的助動詞、例句、用法提醒。
 * 複習頁和錯題本共用：只改一邊的話，兩邊顯示的會不一樣。
 * backRef：翻面後焦點放在這裡（螢幕閱讀器會念出來）；meaningRef：翻面後把意思捲進畫面（見 lib/flashcard.ts）。
 */
export function CardBack({ item, backRef, meaningRef }: { item: VocabItem; backRef?: Ref<HTMLDivElement>; meaningRef?: Ref<HTMLParagraphElement> }) {
  const exId = useId();
  const g = genderInfo(item);
  const facts: FactPart[] = [
    [{ zh: POS_LABEL[item.pos] }],
    ...(g ? [[{ zh: `${g.mark} ${g.label}` }]] : []),
    ...articleFactParts(item),
    ...(item.verb ? [[{ zh: '助動詞 ' }, { fr: item.verb.aux === 'both' ? 'avoir／être' : item.verb.aux }]] : []),
  ];
  return (
    <div className="flash-back" ref={backRef} tabIndex={-1}>
      <p className="f-zh" ref={meaningRef}>
        {item.zh}
      </p>
      {/* 中文的說明和法文（冠詞、複數、助動詞）混在一行：法文的部分各自 lang="fr"（Fr） */}
      <p className="f-pos">
        {facts.map((f, i) => (
          <Fragment key={i}>
            {i ? ' · ' : null}
            {f.map((s, j) => ('fr' in s ? <Fr key={j} text={s.fr} /> : <Fragment key={j}>{s.zh}</Fragment>))}
          </Fragment>
        ))}
      </p>
      {item.ex ? (
        <div className="v-ex">
          <SpeakIcon text={item.ex.say ?? item.ex.fr} label="播放例句" describedBy={exId} />
          <div>
            <p className="v-ex-fr">
              <Fr id={exId} text={item.ex.fr} />
            </p>
            <p className="v-ex-zh">{item.ex.zh}</p>
          </div>
        </div>
      ) : null}
      {item.note ? <p className="v-note">{item.note}</p> : null}
    </div>
  );
}
