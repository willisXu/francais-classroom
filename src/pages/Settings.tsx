import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  NEW_PER_DAY_OPTIONS, REVIEW_PER_DAY_OPTIONS, settingsStore, updateSettings, exportBackup, importBackup, peekBackup, preImportStore,
  undoImport, resetAllProgress, lastExportStore, markExported, type BackupPreview, type BackupSummary, type ThemePref,
} from '../state';
import { storageReadable, useStore } from '../state/store';
import { isRemoteVoice, refreshVoices, useSpeech, speak } from '../lib/speech';
import { daysBetween, formatDateTimeZh, nowMs } from '../lib/date';
import { usePageTitle } from '../lib/title';
import { googleCalendarUrl, reminderIcs, siteUrl } from '../lib/reminder';
import { browserSaveEnv, downloadFile, saveOrShare } from '../lib/saveFile';
import { AppInstall } from '../components/AppInstall';
import { Segmented, Switch } from '../components/Controls';
import { here, isNativeApp } from '../lib/pwa';
import { Icon } from '../components/Icon';
import { useFocusRequest } from '../lib/focus';

/** 匯入前比較備份和目前紀錄的項目 */
const SUMMARY_ROWS: [keyof BackupSummary, string][] = [
  ['lessons', '完成的課'],
  ['words', '學過的單字'],
  ['days', '學習天數'],
];

export default function Settings() {
  usePageTitle('設定');
  const settings = useStore(settingsStore);
  const lastExport = useStore(lastExportStore);
  // 確認列出現、收起來時剛按的按鈕不見了：焦點放到接下來要用的按鈕（見 lib/focus.ts）
  const focusNext = useFocusRequest();
  const speech = useSpeech();
  const localVoices = speech.voices.some((v) => !isRemoteVoice(v));
  // 語音清單有時很晚才出來（又不觸發 voiceschanged）：打開設定頁時再讀一次
  useEffect(() => {
    if (!speech.voices.length) refreshVoices();
  }, [speech.voices.length]);
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'mark'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingImport, setPendingImport] = useState<{ name: string; text: string; preview: BackupPreview } | null>(null);
  const [confirmUndo, setConfirmUndo] = useState(false);
  const preImport = useSyncExternalStore(preImportStore.subscribe, preImportStore.get, preImportStore.get);
  const msgRef = useRef<HTMLParagraphElement>(null);
  // 「清除所有學習紀錄」「復原匯入前的紀錄」和它們確認列的「取消」
  const resetRef = useRef<HTMLButtonElement>(null);
  const resetCancelRef = useRef<HTMLButtonElement>(null);
  const undoRef = useRef<HTMLButtonElement>(null);
  const undoCancelRef = useRef<HTMLButtonElement>(null);

  const exportAgo = lastExport ? daysBetween(lastExport, nowMs()) : null;

  // 每天提醒：行事曆行程附上這個網站的網址（線上版或本機版都對；App 版不附，見下面）
  // App 版的網址是 francais://app/，放進日曆沒用：提醒不附網址
  const reminder = { time: settings.remindAt, url: isNativeApp() ? '' : siteUrl(), now: nowMs() };
  const downloadReminder = () => {
    downloadFile(new Blob([reminderIcs(reminder)], { type: 'text/calendar;charset=utf-8' }), 'francais-daily-reminder.ics');
  };

  // 匯出備份：iPhone、iPad 先用分享選單（主畫面的 App 用下載常常存不下來），其他裝置下載；見 lib/saveFile.ts。
  // 檔案在按下的當下就做好、直接交出去：中間先 await 的話，瀏覽器會當成不是使用者按的，不讓打開分享選單。
  const download = async () => {
    const d = new Date(nowMs());
    const name = `francais-classroom-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`;
    const how = await saveOrShare(new File([exportBackup()], name, { type: 'application/json' }), browserSaveEnv());
    if (how === 'cancelled') return; // 自己關掉分享選單：沒有存，也不算匯出過
    markExported();
    setMsg({
      tone: 'ok',
      text:
        how === 'shared'
          ? `已把備份檔交給分享選單：選「儲存到檔案」存下來，或傳到另一台裝置。在那裡打開${isNativeApp() ? 'App 或網站' : '這個網站'}，用「匯入備份」就能接著學。`
          : '已下載備份檔。到另一台裝置打開這個網站，用「匯入備份」就能接著學。',
    });
  };

  /** 按鈕不見後焦點放到結果訊息，螢幕閱讀器也會念出來 */
  const report = (next: { tone: 'ok' | 'mark'; text: string }) => {
    setMsg(next);
    focusNext(msgRef);
  };

  // 選好檔案：先檢查、列出備份的內容和目前的紀錄比較，確定了才匯入
  const onPick = async (f: File | null) => {
    setPendingImport(null);
    setConfirmUndo(false);
    setMsg(null);
    if (!f) return;
    try {
      const text = await f.text();
      setPendingImport({ name: f.name, text, preview: peekBackup(text) });
    } catch (e) {
      report({ tone: 'mark', text: e instanceof Error ? e.message : '讀不到這個檔案。' });
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const doImport = () => {
    if (!pendingImport) return;
    try {
      const n = importBackup(pendingImport.text);
      report({
        tone: 'ok',
        text: preImportStore.kept()
          ? `匯入完成，還原了 ${n} 類學習紀錄。匯入前的紀錄先留著，匯入錯了可以按下面的「復原」。`
          : !storageReadable()
            ? isNativeApp()
              ? `匯入完成，還原了 ${n} 類學習紀錄。不過 App 現在存不了紀錄：匯入的紀錄只在這次開著 App 時有效，關掉 App 就不見了。`
              : `匯入完成，還原了 ${n} 類學習紀錄。不過${here()}封鎖了網站資料：匯入的紀錄只在這次開著網頁時有效，關掉或重新整理就不見了。`
            : `匯入完成，還原了 ${n} 類學習紀錄。儲存空間不夠，匯入前的紀錄沒有存進${here()}：匯入錯了的話，要在${isNativeApp() ? '關掉 App' : '關掉或重新整理這一頁'}之前按下面的「復原」。`,
      });
    } catch (e) {
      report({ tone: 'mark', text: e instanceof Error ? e.message : '匯入失敗。' });
    } finally {
      setPendingImport(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const cancelImport = () => {
    setPendingImport(null);
    if (fileRef.current) {
      fileRef.current.value = '';
      fileRef.current.focus();
    }
  };

  const doUndo = () => {
    try {
      undoImport();
      report({ tone: 'ok', text: '已經換回匯入前的紀錄。' });
    } catch (e) {
      report({ tone: 'mark', text: e instanceof Error ? e.message : '復原失敗。' });
    } finally {
      setConfirmUndo(false);
    }
  };

  const fewer = pendingImport ? SUMMARY_ROWS.some(([k]) => pendingImport.preview.backup[k] < pendingImport.preview.current[k]) : false;

  return (
    <div className="wrap settings-page">
      <header className="ph">
        <p className="eyebrow">設定</p>
        <h1>設定與資料</h1>
      </header>

      <section className="block" aria-labelledby="h-look">
        <h2 id="h-look">外觀</h2>
        <div className="set-row">
          <span className="set-l wide">主題</span>
          <Segmented<ThemePref>
            label="主題"
            value={settings.theme}
            onChange={(v) => updateSettings({ theme: v })}
            options={[
              { value: 'system', label: '跟隨系統' },
              { value: 'light', label: '筆記紙' },
              { value: 'dark', label: '黑板' },
            ]}
          />
        </div>
      </section>

      <section className="block" aria-labelledby="h-voice">
        <h2 id="h-voice">發音</h2>
        <Switch id="set-slow" checked={settings.slow} onChange={(v) => updateSettings({ slow: v })}>
          慢速發音
        </Switch>
        <Switch id="set-ipa" checked={settings.showIpa} onChange={(v) => updateSettings({ showIpa: v })}>
          發音表顯示國際音標（IPA）
        </Switch>
        <div className="set-row">
          <label className="set-l wide" htmlFor="voice">
            法文語音
          </label>
          <select id="voice" value={settings.voiceURI} onChange={(e) => updateSettings({ voiceURI: e.target.value })} disabled={!speech.voices.length}>
            <option value="">自動挑選</option>
            {speech.voices.map((v) => (
              <option key={v.voiceURI} value={v.voiceURI}>
                {isRemoteVoice(v) ? `${v.name}（需要網路）` : v.name}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn-sm" onClick={() => speak('Bonjour ! Bienvenue au cours de français.')}>
            <Icon name="speaker" size={16} /> 聽聽看
          </button>
        </div>
        <p className="small">
          {!speech.supported
            ? '這個瀏覽器不支援語音合成。'
            : speech.hasFrench
              ? `找到 ${speech.voices.length} 個法文語音。iPhone、iPad、Mac 可以在系統設定下載「增強」或「進階」版，比較自然；${
                  localVoices
                    ? '線上語音離線或連不到時，會自動改用裝置內建的法文語音。'
                    : '這台裝置沒有內建的法文語音，離線時會聽不到。Windows 請到「設定 → 時間與語言 → 語音 → 新增語音」加入法文。'
                }`
              : '還沒有找到法文語音。iPhone、iPad 請到「設定 → 輔助使用 → 朗讀內容（新版系統叫「閱讀與朗讀」）→ 聲音 → 法文」下載；Mac 請到「系統設定 → 輔助使用 → 朗讀內容（新版系統叫「閱讀與朗讀」）→ 系統語音 → 管理語音」加入法文；Windows 請到「設定 → 時間與語言 → 語音 → 新增語音」加入法文。'}
        </p>
        {speech.remoteFailed && localVoices ? (
          <p className="small">線上語音剛剛念不出來（可能沒有網路，或連不到語音服務），這次先用裝置內建的法文語音。</p>
        ) : null}
      </section>

      <section className="block" aria-labelledby="h-cards">
        <h2 id="h-cards">單字卡</h2>
        <div className="set-row">
          <label className="set-l wide" htmlFor="set-newper">
            每天新卡
          </label>
          <select id="set-newper" value={settings.newPerDay} onChange={(e) => updateSettings({ newPerDay: Number(e.target.value) })}>
            {NEW_PER_DAY_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n} 張
              </option>
            ))}
          </select>
        </div>
        <div className="set-row">
          <label className="set-l wide" htmlFor="set-reviewper">
            每天最多複習
          </label>
          <select id="set-reviewper" value={settings.reviewPerDay} onChange={(e) => updateSettings({ reviewPerDay: Number(e.target.value) })}>
            {/* 匯入的備份是別的數字（例如新版的網站多了選項）時也列出來，不會顯示成別的選項 */}
            {(REVIEW_PER_DAY_OPTIONS.includes(settings.reviewPerDay) ? REVIEW_PER_DAY_OPTIONS : [...REVIEW_PER_DAY_OPTIONS, settings.reviewPerDay]).map((n) => (
              <option key={n} value={n}>
                {n ? `${n} 張` : '不限'}
              </option>
            ))}
          </select>
        </div>
        <p className="small">
          很久沒複習、到期的卡片很多時，每天先複習這麼多張（逾期最久的先），其餘的之後幾天陸續出現，今天的任務照這個算完成；想多做可以在複習頁按「再複習一些」。學習中的卡片和新卡不算在內。
        </p>
        <Switch id="set-tr" checked={settings.showTranslation} onChange={(v) => updateSettings({ showTranslation: v })}>
          課文的會話和例句顯示中文翻譯
        </Switch>
      </section>

      <section className="block" aria-labelledby="h-remind">
        <h2 id="h-remind">每天提醒</h2>
        <p>
          選一個每天固定學法文的時間，加到行事曆，時間到了手機會提醒你。會建立一個每天重複、20 分鐘的「法文自學」行程{isNativeApp() ? '' : '，附上這個網站的連結'}；不想要了，到行事曆刪掉這個行程就好。
        </p>
        <div className="btn-row">
          <label className="inline-select" htmlFor="remind-time">
            時間
            <input
              id="remind-time"
              type="time"
              value={settings.remindAt}
              onChange={(e) => {
                if (/^\d{2}:\d{2}$/.test(e.target.value)) updateSettings({ remindAt: e.target.value });
              }}
            />
          </label>
          <a className="btn btn-primary" href={googleCalendarUrl(reminder)} target="_blank" rel="noopener noreferrer">
            加到 Google 行事曆
          </a>
          <button type="button" className="btn" onClick={downloadReminder}>
            下載行事曆檔（iPhone、Outlook）
          </button>
        </div>
        <p className="small">要改時間的話，先到行事曆刪掉原本的行程，再用新的時間加一次。</p>
      </section>

      <section className="block" aria-labelledby="h-app">
        <h2 id="h-app">App 與離線使用</h2>
        <AppInstall />
      </section>

      <section className="block" aria-labelledby="h-data">
        <h2 id="h-data">學習紀錄</h2>
        <p>
          {isNativeApp()
            ? '課程進度、單字卡、錯題本、每天的練習量都只存在這台裝置的 App 裡。換手機或刪掉 App 前，先匯出備份；平常也建議每兩週匯出一次。'
            : '課程進度、單字卡、錯題本、每天的練習量都只存在這個瀏覽器。換電腦或換瀏覽器前，先匯出備份；平常也建議每兩週匯出一次，清除瀏覽資料時才不會全部不見。'}
        </p>
        <p className="small">
          {exportAgo === null
            ? `${here()}還沒有匯出過備份。`
            : `上次匯出：${new Date(lastExport).toLocaleDateString('zh-TW')}（${exportAgo === 0 ? '今天' : `${exportAgo} 天前`}）`}
        </p>
        <div className="btn-row">
          <button type="button" className="btn" onClick={() => void download()}>
            匯出備份
          </button>
          <input
            ref={fileRef}
            id="import-file"
            type="file"
            accept="application/json,.json"
            className="sr-only file-input"
            onChange={(e) => void onPick(e.target.files?.[0] ?? null)}
          />
          <label className="btn" htmlFor="import-file">
            匯入備份
          </label>
        </div>
        {pendingImport ? (
          <div className="confirm-row import-confirm" role="alert">
            <p>
              要匯入「{pendingImport.name}」嗎？備份裡的紀錄會取代{here()}目前的紀錄。
              {pendingImport.preview.exportedAt
                ? `這個備份是 ${formatDateTimeZh(pendingImport.preview.exportedAt)} 匯出的。`
                : '這個備份沒有記錄匯出的時間。'}
            </p>
            <table className="import-cmp">
              <thead>
                <tr>
                  <td />
                  <th scope="col">備份檔</th>
                  <th scope="col">{here()}</th>
                </tr>
              </thead>
              <tbody>
                {SUMMARY_ROWS.map(([k, label]) => (
                  <tr key={k}>
                    <th scope="row">{label}</th>
                    <td className={pendingImport.preview.backup[k] < pendingImport.preview.current[k] ? 'is-less' : undefined}>
                      {pendingImport.preview.backup[k]}
                    </td>
                    <td>{pendingImport.preview.current[k]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {fewer ? <p className="import-warn">備份裡有些紀錄比{here()}少：匯入後，少掉的部分會不見。</p> : null}
            <p className="small">匯入前會先把目前的紀錄留一份，匯入錯了可以復原。</p>
            <div className="btn-row">
              <button type="button" className="btn btn-sm btn-primary" onClick={doImport}>
                匯入
              </button>
              <button type="button" className="linkbtn" onClick={cancelImport}>
                取消
              </button>
            </div>
          </div>
        ) : null}
        {/* 一直留著的播報區（沒有訊息時藏起來）：焦點沒有移到這裡時（例如全部清除後回到按鈕），結果也會念出來 */}
        <p ref={msgRef} tabIndex={-1} className={msg ? `key-status tone-${msg.tone}` : 'sr-only'} role="status">
          {msg?.text}
        </p>
        {preImport && !pendingImport ? (
          <div className="reset-row">
            {confirmUndo ? (
              <>
                <span>換回 {formatDateTimeZh(preImport.at)} 匯入前的紀錄嗎？匯入之後新學的會不見。</span>
                <button type="button" className="btn btn-sm btn-primary" onClick={doUndo}>
                  復原
                </button>
                <button
                  type="button"
                  className="linkbtn"
                  ref={undoCancelRef}
                  onClick={() => {
                    setConfirmUndo(false);
                    focusNext(undoRef);
                  }}
                >
                  取消
                </button>
              </>
            ) : (
              <button
                type="button"
                className="linkbtn"
                ref={undoRef}
                onClick={() => {
                  setConfirmUndo(true);
                  // 先停在「取消」：連按兩下 Enter 不會直接換掉紀錄
                  focusNext(undoCancelRef);
                }}
              >
                復原 {formatDateTimeZh(preImport.at)} 匯入前的紀錄
                {preImportStore.kept() ? '' : isNativeApp() ? '（關掉 App 就不能復原了）' : '（關掉或重新整理這一頁就不能復原了）'}
              </button>
            )}
          </div>
        ) : null}
        <div className="reset-row">
          {confirmReset ? (
            <>
              <span>會清除課程進度、單字卡、錯題本、每天的練習紀錄，和匯入前留的那一份（設定保留），確定嗎？</span>
              <button
                type="button"
                className="btn-danger"
                onClick={() => {
                  resetAllProgress();
                  setConfirmReset(false);
                  // 結果由上面的播報區念出來；焦點回到原本的按鈕
                  setMsg({ tone: 'ok', text: '已清除所有學習紀錄。' });
                  focusNext(resetRef);
                }}
              >
                全部清除
              </button>
              <button
                type="button"
                className="linkbtn"
                ref={resetCancelRef}
                onClick={() => {
                  setConfirmReset(false);
                  focusNext(resetRef);
                }}
              >
                取消
              </button>
            </>
          ) : (
            <button
              type="button"
              className="linkbtn danger"
              ref={resetRef}
              onClick={() => {
                setConfirmReset(true);
                // 先停在「取消」：連按兩下 Enter 不會直接清掉紀錄
                focusNext(resetCancelRef);
              }}
            >
              清除所有學習紀錄
            </button>
          )}
        </div>
      </section>

      <section className="block" aria-labelledby="h-about">
        <h2 id="h-about">關於</h2>
        <ul className="facts">
          <li>課文、例句、練習與中文解說都是這個課程自己寫的。</li>
          <li>
            程式碼以 MIT 授權公開在{' '}
            <a href="https://github.com/willisXu/francais-classroom" target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
            ；使用到的開源套件授權見
            <a href="./THIRD-PARTY-LICENSES.md" target="_blank" rel="noopener">
              開源授權清單
            </a>
            。
          </li>
          <li>{isNativeApp() ? '發音用裝置內建的語音，App 本身不放音檔；字型用系統內建的。' : '發音使用瀏覽器內建的語音合成，網站本身不放音檔；字型用系統內建的。'}</li>
          <li>
            不需要帳號、不收集任何資料：見<a href="./privacy.html">隱私權政策</a>；常見問題與問題回報見<a href="./support.html">支援頁</a>。
          </li>
        </ul>
      </section>
    </div>
  );
}
