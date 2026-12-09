/**
 * 輸入框旁的重音字母按鈕（é è ê à â ù û î ï ô ç œ）：插在游標的位置，焦點留在輸入框。
 * iPad、iPhone 的鍵盤長按 e 也打得出來（系統內建，這裡不另做）。
 */
import type { RefObject } from 'react';

export const ACCENT_KEYS = ['é', 'è', 'ê', 'à', 'â', 'ù', 'û', 'î', 'ï', 'ô', 'ç', 'œ'] as const;

/** 在 value 的 [start, end) 換成 ch，回傳新的字和游標位置 */
export function insertAt(value: string, start: number | null, end: number | null, ch: string): { value: string; caret: number } {
  const s = Math.max(0, Math.min(start ?? value.length, value.length));
  const e = Math.max(s, Math.min(end ?? s, value.length));
  return { value: value.slice(0, s) + ch + value.slice(e), caret: s + ch.length };
}

export function AccentKeys({
  target,
  onInsert,
  disabled = false,
}: {
  target: RefObject<HTMLInputElement | null>;
  onInsert: (value: string, caret: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="accent-keys" role="group" aria-label="重音字母與特殊字母">
      {ACCENT_KEYS.map((k) => (
        <button
          key={k}
          type="button"
          className="accent-key"
          aria-label={`打 ${k}`}
          disabled={disabled}
          // 按下去時不要把焦點從輸入框搶走（手機鍵盤才不會收起來）
          onPointerDown={(e) => e.preventDefault()}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            const el = target.current;
            if (!el) return;
            const next = insertAt(el.value, el.selectionStart, el.selectionEnd, k);
            onInsert(next.value, next.caret);
          }}
        >
          <span lang="fr">{k}</span>
        </button>
      ))}
    </div>
  );
}
