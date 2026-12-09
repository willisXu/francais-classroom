import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Inline } from '../data/types';
import { SayInline } from './Speak';

/**
 * 課程內文的迷你標記：**粗體**、[[法文]]（[[顯示|念法]] 可以另外指定念法）、{{錯誤寫法}}（說明常見的錯，畫刪除線、
 * 內容檢查不檢查）、[文字](/路徑)
 */
const TOKEN = /(\[\[[^\]]+\]\])|(\{\{[^}]+\}\})|(\[[^[\]]+\]\([^)\s]+\))/g;

function renderTokens(text: string, keyBase: string, inert: boolean): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(TOKEN)) {
    const at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const tok = m[0];
    const key = `${keyBase}-${i++}`;
    if (tok.startsWith('{{')) {
      out.push(
        <s key={key} lang="fr" className="wrong-form">
          {tok.slice(2, -2)}
          <span className="sr-only">（錯誤寫法）</span>
        </s>,
      );
    } else if (tok.startsWith('[[')) {
      const [shown, say] = tok.slice(2, -2).split('|');
      out.push(
        inert ? (
          <span key={key} lang="fr" className="fr">
            {shown}
          </span>
        ) : (
          <SayInline key={key} text={shown} say={say} />
        ),
      );
    } else {
      const label = tok.slice(1, tok.indexOf(']('));
      const href = tok.slice(tok.indexOf('](') + 2, -1);
      if (inert) out.push(label);
      else
        out.push(
          href.startsWith('/') ? (
            <Link key={key} to={href}>
              {label}
            </Link>
          ) : (
            <a key={key} href={href} target="_blank" rel="noopener noreferrer">
              {label}
            </a>
          ),
        );
    }
    last = at + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/**
 * inert：放在按鈕裡面（例如整張可以點來發音的單字卡）時用。[[ ]] 不做成發音鍵、連結只顯示文字：
 * 按鈕裡不能再放按鈕和連結（點了只會觸發外面那顆）。
 */
export function Rich({ text, inert = false }: { text: Inline; inert?: boolean }) {
  const parts = text.split('**');
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? <b key={i}>{renderTokens(part, `b${i}`, inert)}</b> : <Fragment key={i}>{renderTokens(part, `t${i}`, inert)}</Fragment>,
      )}
    </>
  );
}
