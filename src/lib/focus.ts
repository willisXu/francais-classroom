import { useCallback, useEffect, useState, type RefObject } from 'react';

/**
 * 「這個動作完成後焦點要到哪裡」由元件宣告：按鈕不見、換成確認列時，畫面更新完（下一次 commit 之後）才把焦點放過去，
 * 不讓焦點掉回頁面最上面（鍵盤和讀螢幕軟體的使用者得從頭找）。
 * 日文教室的審查每一輪都有「焦點掉到頁首」，各頁各自用 setTimeout／requestAnimationFrame 補；
 * 法文教室一律用這個，tools/lint-rules.mjs 會擋掉頁面裡用計時器放焦點的寫法。
 */
export function useFocusRequest(): (target: RefObject<HTMLElement | null>) => void {
  const [pending, setPending] = useState<{ ref: RefObject<HTMLElement | null> } | null>(null);
  useEffect(() => {
    if (!pending) return;
    pending.ref.current?.focus();
    setPending(null);
  }, [pending]);
  return useCallback((ref: RefObject<HTMLElement | null>) => setPending({ ref }), []);
}
