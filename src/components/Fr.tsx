import { displayFr } from '../lib/french.mjs';

/**
 * 畫面上的法文：lang="fr"（語音、讀螢幕軟體、字型），? ! ; 前面換成窄的不換行空格、: 前面與 « » 內側換成不換行空格
 * （src/lib/french.mjs 的 displayFr），標點不會自己掉到下一行。只改畫面：念的、比對的、判分的照樣用原文。
 */
export function Fr({ text, className, id }: { text: string; className?: string; id?: string }) {
  return (
    <span lang="fr" className={className} id={id}>
      {displayFr(text)}
    </span>
  );
}
