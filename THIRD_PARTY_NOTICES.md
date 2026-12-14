# 第三方授權說明

目前網站（和打包同一份網站的 iOS App）沒有收錄任何第三方的內容（文字、圖片、音檔、字型）：

- 課文、例句、練習與中文解說：這個課程自己寫的，和程式一樣以 MIT 授權（見 `LICENSE`）。
- 網站與 App 的圖示（`public/favicon.svg`、`public/icons/*.png`、`ios/Francais/Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png`）：這個專案自己畫的（斜體「Fr」字樣、奶油色底、藍色外框，沒有國旗或商標），MIT。點陣圖用系統的 Liberation Serif 字型畫出字樣（只有畫出來的圖，沒有附字型檔）。
  App 圖示是 `public/icons/maskable-512.png`（沒有外框的那一版）放大成 1024×1024，字樣和位置一樣，網站和 App 都沒有附字型檔。
- 字型：使用裝置內建的系統字型，網站不附字型檔。
- 發音：使用瀏覽器內建的語音合成，網站不附音檔。

打包進網站的 npm 套件（React、React Router 等）的授權全文，建置時會自動產生成 `dist/THIRD-PARTY-LICENSES.md`，和 `index.html` 一起發布。

之後若收錄外部資料，在這裡逐項列出：來源、作者、授權（例如 CC BY-SA 4.0）、用在哪些檔案，並在檔案旁保留原授權。
