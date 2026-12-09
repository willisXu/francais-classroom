import { useId, type Ref } from 'react';
import type { VocabItem } from '../data/types';
import { POS_LABEL } from '../lib/vocab';
import { nounWithArticle } from '../lib/french.mjs';
import { SpeakIcon } from './Speak';

const GENDER_LABEL = { m: '陽性', f: '陰性', mf: '陽性／陰性同形' } as const;

/**
 * 單字卡的背面：意思、詞性（名詞加上冠詞、陰陽性與複數；冠詞由程式推導）、動詞的助動詞、例句、用法提醒。
 * 複習頁和錯題本共用：只改一邊的話，兩邊顯示的會不一樣。
 * backRef：翻面後焦點放在這裡（螢幕閱讀器會念出來）；meaningRef：翻面後把意思捲進畫面（見 lib/flashcard.ts）。
 */
export function CardBack({ item, backRef, meaningRef }: { item: VocabItem; backRef?: Ref<HTMLDivElement>; meaningRef?: Ref<HTMLParagraphElement> }) {
  const exId = useId();
  const sg = nounWithArticle(item);
  const pl = nounWithArticle(item, 'pl');
  const facts = [
    POS_LABEL[item.pos],
    item.gender ? GENDER_LABEL[item.gender] : '',
    sg ? (pl && pl !== sg ? `${sg}／${pl}` : sg) : item.plural && item.plural !== item.lemma ? `複數 ${item.plural}` : '',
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
            <p lang="fr" className="v-ex-it" id={exId}>
              {item.ex.fr}
            </p>
            <p className="v-ex-zh">{item.ex.zh}</p>
          </div>
        </div>
      ) : null}
      {item.note ? <p className="v-note">{item.note}</p> : null}
    </div>
  );
}
