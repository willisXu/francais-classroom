/**
 * 要聽聲音的頁面（發音表、聽寫）放在頁面裡的語音說明卡（頁首的提醒按過「知道了」就不再出現，這張一直在）：
 * - 沒有法文語音（或瀏覽器不能發音）：說明各平台怎麼下載法文語音；這一頁的發音鍵換成這張卡，其他功能照常。
 * - 只有加拿大法文（fr-CA）的語音：照樣念，提示口音和課文的法國法文不同，怎麼另外下載法國的語音。
 * 語音清單還在等（還不知道有沒有）時不顯示。
 * 有法文語音時改放靜音的提示（MuteHint）：iPhone、iPad 開了靜音，網頁的語音可能沒有聲音，也不會出現錯誤。
 */
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { isNativeApp } from '../lib/pwa';
import { noFrenchVoice, useSpeech, type SpeechState } from '../lib/speech';

/** 這張卡要說什麼：none 不顯示、unsupported 瀏覽器不能發音、no-french 沒有法文語音、canadian 只有加拿大法文 */
export type VoiceHintKind = 'none' | 'unsupported' | 'no-french' | 'canadian';

export function voiceHintKind(sp: Pick<SpeechState, 'ready' | 'supported' | 'hasFrench' | 'canadianOnly'>): VoiceHintKind {
  if (noFrenchVoice(sp)) return sp.supported ? 'no-french' : 'unsupported';
  return sp.ready && sp.canadianOnly ? 'canadian' : 'none';
}

/** 只有加拿大法文語音時的提示（tests/speech.test.ts 檢查這句話） */
export const CANADIAN_ONLY = '這台裝置只有加拿大法文語音，口音和課文的法國法文不同。';

/** 各平台下載法文語音的位置：iPhone、iPad 一行，Mac、Windows、Android 各一行 */
export function InstallSteps() {
  return (
    <ul className="vnote-steps">
      <li>iPhone、iPad：設定 → 輔助使用 → 朗讀內容（新版系統叫「閱讀與朗讀」）→ 聲音 → 法文，下載一個「法文（法國）」的聲音。</li>
      <li>Mac：系統設定 → 輔助使用 → 朗讀內容（新版系統叫「閱讀與朗讀」）→ 系統語音 → 管理語音，加入法文（法國）。</li>
      <li>Windows：用 Edge 打開這個網站（有線上的法文語音）；或到設定 → 時間與語言 → 語音 → 新增語音，加入「法文（法國）」（Chrome 可能看不到這種語音）。</li>
      <li>Android：設定 → 系統 → 語言（或「語言與輸入設定」）→ 文字轉語音輸出 → 偏好的引擎旁的設定 → 安裝語音資料 → 法文（法國）（各廠牌的選單名稱不太一樣，三星在「一般管理」底下）。</li>
    </ul>
  );
}

/** extra：這一頁自己的說明（例如聽寫頁「下載語音以後再回來」），接在說明卡的最後 */
export function NoVoiceHint({ extra }: { extra?: ReactNode }) {
  const kind = voiceHintKind(useSpeech());
  if (kind === 'none') return null;
  return (
    <div className="vnote vnote-inline" role="status">
      {kind === 'unsupported' ? (
        <p>這個瀏覽器不支援語音合成，這一頁聽不到聲音，建議改用最新版的 Chrome、Edge 或 Safari。課文、單字卡等其他功能照常可以用。</p>
      ) : kind === 'no-french' ? (
        <>
          <p>這台裝置沒有找到法文語音，所以這一頁的發音鍵先換成這張說明。下載法文語音以後，重新開啟瀏覽器（或 App）就聽得到：</p>
          <InstallSteps />
          <p>
            課文、單字卡、練習題照常可以用（課文的聽力題改成看字作答）；語音的選擇在<Link to="/settings">設定</Link>。
          </p>
        </>
      ) : (
        <>
          <p>
            {CANADIAN_ONLY}
            發音照樣念得出來；想聽法國的念法，下載一個「法文（法國）」的聲音，重新開啟瀏覽器（或 App）以後在<Link to="/settings">設定</Link>選它（或用「自動挑選」）：
          </p>
          <InstallSteps />
        </>
      )}
      {extra}
    </div>
  );
}

/** 靜音的提示（tests/sounds.test.ts、tests/dictation.test.ts 檢查這句話） */
export const MUTE_HINT = '聽不到？請檢查靜音開關與音量';

/**
 * 有法文語音時，發音表、聽寫頁的一行提示：iPhone、iPad 開了靜音時，語音合成可能沒有聲音、也不會出現錯誤，使用者只覺得「按了沒反應」。
 * 一般的文字（讀螢幕軟體照順序念得到），沒有要按的東西；沒有法文語音時不顯示（上面的說明卡會說怎麼下載）。
 */
export function MuteHint() {
  if (noFrenchVoice(useSpeech())) return null;
  // App 裡的發音用 playback（ios/Francais/FrancaisApp.swift），下面那段講網頁的說明不適用
  if (isNativeApp()) return <p className="small">聽不到？請檢查音量，也看看是不是連著耳機或藍牙喇叭。</p>;
  return (
    <p className="small">
      {MUTE_HINT}：iPhone、iPad 開了靜音模式時，網頁念的法文可能沒有聲音，也不會出現錯誤訊息；關掉靜音、把音量調大，再按一次播放。
    </p>
  );
}
