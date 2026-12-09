/**
 * 要聽聲音的頁面（發音表、聽寫）：沒有法文語音時，在頁面裡直接說明（頁首的提醒按過「知道了」就不再出現）。
 * 其他功能照常可以用。
 */
import { Link } from 'react-router-dom';
import { useSpeech } from '../lib/speech';

export function NoVoiceHint() {
  const sp = useSpeech();
  if (!sp.ready || (sp.supported && sp.hasFrench)) return null;
  return (
    <div className="vnote vnote-inline" role="status">
      <p>
        {sp.supported ? (
          <>
            這台裝置沒有找到法文語音，這一頁的發音鍵可能沒有聲音。請在系統的語音設定加入「法文（Francais）」語音，再重新開啟這頁（語音的選擇在
            <Link to="/settings">設定</Link>）。
          </>
        ) : (
          '這個瀏覽器不支援語音合成，這一頁聽不到聲音，建議改用最新版的 Chrome、Edge 或 Safari。'
        )}
        課文、單字卡等其他功能照常可以用。
      </p>
    </div>
  );
}
