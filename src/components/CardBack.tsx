import { useId, type Ref } from 'react';
import type { VocabItem } from '../data/types';
import { GENDER_LABEL, GENDER_MARK, POS_LABEL } from '../lib/vocab';
import { cardWithArticle } from '../lib/french.mjs';
import { SpeakIcon } from './Speak';
import { Fr } from './Fr';

/**
 * 名詞的陰陽性標記，照字典的寫法：m.（陽性）、f.（陰性）。不是名詞、沒寫陰陽性時不畫。
 * 畫面上是縮寫，讀螢幕軟體念中文（陽性、陰性）。l'eau 這種省略的冠詞看不出陰陽性，所以冠詞旁邊照樣標。
 */
export function GenderMark({ item }: { item: Pick<VocabItem, 'pos' | 'gender'> }) {
  if (item.pos !== 'noun' || !item.gender) return null;
  return (
    <span className="g-mark">
      <span aria-hidden="true">{GENDER_MARK[item.gender]}</span>
      <span className="sr-only">（{GENDER_LABEL[item.gender]}）</span>
    </span>
  );
}

/**
 * 名詞加上推導出的冠詞（src/lib/french.mjs）：「le café／les cafés」「l'eau／les eaux」「le héros／les héros」；
 * 人的名詞有陰性形（fem）時另外列「un étudiant／une étudiante」。不是名詞、稱呼（madame、monsieur）時沒有冠詞，
 * 不規則的複數另外列（複數 mesdames）。
 */
export function articleFacts(item: VocabItem): string[] {
  const out: string[] = [];
  const sg = cardWithArticle(item);
  const pl = cardWithArticle(item, { number: 'pl' });
  if (sg) out.push(pl && pl !== sg ? `${sg}／${pl}` : sg);
  else if (item.plural && item.plural !== item.lemma) out.push(`複數 ${item.plural}`);
  if (sg && item.fem) out.push(`${cardWithArticle(item, { definite: false })}／${cardWithArticle(item, { definite: false, feminine: true })}`);
  if (item.h_aspire) out.push('h aspiré（不省略、不連音）');
  return out;
}

/**
 * 單字卡的背面：意思、詞性（名詞加上陰陽性、推導出的冠詞與複數）、動詞的助動詞、例句、用法提醒。
 * 複習頁和錯題本共用：只改一邊的話，兩邊顯示的會不一樣。
 * backRef：翻面後焦點放在這裡（螢幕閱讀器會念出來）；meaningRef：翻面後把意思捲進畫面（見 lib/flashcard.ts）。
 */
export function CardBack({ item, backRef, meaningRef }: { item: VocabItem; backRef?: Ref<HTMLDivElement>; meaningRef?: Ref<HTMLParagraphElement> }) {
  const exId = useId();
  const facts = [
    POS_LABEL[item.pos],
    item.pos === 'noun' && item.gender ? `${GENDER_MARK[item.gender]} ${GENDER_LABEL[item.gender]}` : '',
    ...articleFacts(item),
    item.verb ? `助動詞 ${item.verb.aux === 'both' ? 'avoir／être' : item.verb.aux}` : '',
  ].filter(Boolean);
  return (
    <div className="flash-back" ref={backRef} tabIndex={-1}>
      <p className="f-zh" ref={meaningRef}>
        {item.zh}
      </p>
      <p className="f-pos">{facts.join(' · ')}</p>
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
