/**
 * 輸入框旁的重音字母按鈕：é è ê ë à â î ï ô û ù ü ÿ ç œ。按「大寫」（用一次就回到小寫，像手機鍵盤的 Shift），
 * 或按住 Shift 再點，打出大寫的 É È Ê Ë À Â Î Ï Ô Û Ù Ü Ÿ Ç Œ。
 * 插在游標的位置（有選取時換掉選取的字），焦點留在輸入框：按下去時不搶焦點，手機的鍵盤才不會收起來。
 * 輸入法還在組字（注音、拼音打了還沒選字）時不插字：插進去會打斷組字、把字弄亂。按鈕先變淡（aria-disabled），
 * 等組字結束（輸入框的 compositionend）才能按。
 * iPhone、iPad 的鍵盤長按 e、a、c、o… 也打得出重音字母（系統內建，這裡不另做）。
 * 觸控範圍至少 44×44（src/styles/app.css 的 .accent-key，tests/layout-rules.test.ts 檢查）。
 */
import { useEffect, useState, type RefObject } from 'react';
import { Fr } from './Fr';

export const ACCENT_KEYS = ['é', 'è', 'ê', 'ë', 'à', 'â', 'î', 'ï', 'ô', 'û', 'ù', 'ü', 'ÿ', 'ç', 'œ'] as const;

/** 大寫：é → É、ç → Ç、œ → Œ、ÿ → Ÿ */
export function upperKey(k: string): string {
  return k.toLocaleUpperCase('fr');
}

/** 在 value 的 [start, end) 換成 ch，回傳新的字和游標位置 */
export function insertAt(value: string, start: number | null, end: number | null, ch: string): { value: string; caret: number } {
  const s = Math.max(0, Math.min(start ?? value.length, value.length));
  const e = Math.max(s, Math.min(end ?? s, value.length));
  return { value: value.slice(0, s) + ch + value.slice(e), caret: s + ch.length };
}

/** 按重音鍵要插入的結果；輸入法還在組字時不插字（null），等組字結束 */
export function keyInsert(el: { value: string; selectionStart: number | null; selectionEnd: number | null }, ch: string, composing: boolean): { value: string; caret: number } | null {
  return composing ? null : insertAt(el.value, el.selectionStart, el.selectionEnd, ch);
}

/** 按下去時不要把焦點從輸入框搶走（手機鍵盤才不會收起來） */
const keepFocus = { onPointerDown: (e: { preventDefault(): void }) => e.preventDefault(), onMouseDown: (e: { preventDefault(): void }) => e.preventDefault() };

export function AccentKeys({
  target,
  onInsert,
  disabled = false,
}: {
  target: RefObject<HTMLInputElement | null>;
  onInsert: (value: string, caret: number) => void;
  disabled?: boolean;
}) {
  const [caps, setCaps] = useState(false);
  // 實體鍵盤按住 Shift 時，按鈕上也顯示大寫
  const [shift, setShift] = useState(false);
  useEffect(() => {
    const down = (e: KeyboardEvent) => e.key === 'Shift' && setShift(true);
    const up = (e: KeyboardEvent) => e.key === 'Shift' && setShift(false);
    const reset = () => setShift(false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', reset);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', reset);
    };
  }, []);
  // 輸入框裡的輸入法正在組字（compositionstart 到 compositionend）：重音鍵先不插字
  const [composing, setComposing] = useState(false);
  useEffect(() => {
    const el = target.current;
    if (!el) return;
    const start = () => setComposing(true);
    const end = () => setComposing(false);
    el.addEventListener('compositionstart', start);
    el.addEventListener('compositionend', end);
    el.addEventListener('blur', end);
    return () => {
      el.removeEventListener('compositionstart', start);
      el.removeEventListener('compositionend', end);
      el.removeEventListener('blur', end);
    };
  }, [target]);
  const upper = caps || shift;
  return (
    <div className="accent-keys" role="group" aria-label="重音字母">
      {ACCENT_KEYS.map((k) => {
        const ch = upper ? upperKey(k) : k;
        return (
          <button
            key={k}
            type="button"
            className="accent-key"
            aria-label={`打 ${ch}`}
            aria-disabled={composing ? true : undefined}
            disabled={disabled}
            {...keepFocus}
            onClick={(e) => {
              const el = target.current;
              if (!el) return;
              const next = keyInsert(el, caps || e.shiftKey ? upperKey(k) : k, composing);
              if (!next) return;
              onInsert(next.value, next.caret);
              // 「大寫」只用一次
              if (caps) setCaps(false);
            }}
          >
            <Fr text={ch} />
          </button>
        );
      })}
      <button type="button" className="accent-key accent-caps" aria-pressed={caps} disabled={disabled} {...keepFocus} onClick={() => setCaps((c) => !c)}>
        大寫
      </button>
    </div>
  );
}
