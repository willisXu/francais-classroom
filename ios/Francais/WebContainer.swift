import SwiftUI
import WebKit

struct WebContainer: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> WebViewController { WebViewController() }
    func updateUIViewController(_ controller: WebViewController, context: Context) {}
}

final class WebViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    private var webView: WKWebView!
    private var downloads: [WKDownload: URL] = [:]

    override func loadView() {
        let config = WKWebViewConfiguration()
        let site = Bundle.main.url(forResource: "dist", withExtension: nil)!
        config.setURLSchemeHandler(BundleSchemeHandler(root: site), forURLScheme: BundleSchemeHandler.scheme)
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.websiteDataStore = .default() // 學習紀錄（localStorage）存在 App 裡，關掉再開還在

        // 網頁看到 window.francaisNative 就知道在 App 裡（src/lib/pwa.ts 的 isNativeApp()）：不註冊 service worker、
        // 不顯示「加到主畫面」、說明文字說「這台裝置」
        config.userContentController.addUserScript(WKUserScript(
            source: "window.francaisNative = Object.freeze({ platform: 'ios' });", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        let web = WKWebView(frame: .zero, configuration: config)

        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsBackForwardNavigationGestures = false
        web.allowsLinkPreview = false // 長按連結不跳出網頁預覽
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.isOpaque = false
        web.backgroundColor = Palette.paper // 和網站的紙張顏色一樣（FrancaisApp.swift）
        #if DEBUG
        web.isInspectable = true // Mac 的 Safari「開發」選單可以檢查模擬器裡的網頁
        #endif
        webView = web
        view = web
        web.load(URLRequest(url: BundleSchemeHandler.startURL))
    }

    // MARK: 連結：App 自己的頁面留在 App 裡，其他網址交給 Safari
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        if action.shouldPerformDownload { decisionHandler(.download); return }
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if url.scheme == BundleSchemeHandler.scheme || url.scheme == "blob" || url.scheme == "data" || url.scheme == "about" {
            decisionHandler(.allow); return
        }
        if action.targetFrame?.isMainFrame ?? true {
            UIApplication.shared.open(url)
            decisionHandler(.cancel); return
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse, decisionHandler: @escaping @MainActor (WKNavigationResponsePolicy) -> Void) {
        decisionHandler(response.canShowMIMEType ? .allow : .download)
    }

    // target="_blank"（另開視窗）：網址交給 Safari、郵件；App 自己的頁面（例如授權全文）開在一張可以按「完成」關掉的頁面上，
    // 不會點了沒反應，也不會把 App 換掉回不來
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        guard let url = action.request.url else { return nil }
        switch url.scheme {
        case "http", "https", "mailto":
            UIApplication.shared.open(url)
            return nil
        case BundleSchemeHandler.scheme:
            let popup = WKWebView(frame: .zero, configuration: configuration) // 同一份設定：也讀得到 App 裡的檔案
            popup.navigationDelegate = self // 頁面上的外部連結一樣交給 Safari
            popup.allowsLinkPreview = false
            let page = UIViewController()
            page.view = popup
            page.navigationItem.rightBarButtonItem = UIBarButtonItem(systemItem: .done, primaryAction: UIAction { [weak page] _ in page?.dismiss(animated: true) })
            present(UINavigationController(rootViewController: page), animated: true)
            return popup // WebKit 會在這個畫面載入要開的頁面
        default:
            return nil
        }
    }

    #if DEBUG
    // 自動測試用（只有 Debug 版）：SELFTEST_JS 指到一個 JS 檔，頁面載入後執行（可以 await），
    // 回傳值寫成 App 資料夾裡的 tmp/selftest.json。
    private var selfTestRan = false
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard !selfTestRan, let path = ProcessInfo.processInfo.environment["SELFTEST_JS"],
              let js = try? String(contentsOfFile: path, encoding: .utf8) else { return }
        selfTestRan = true
        let out = FileManager.default.temporaryDirectory.appendingPathComponent("selftest.json")
        webView.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { result in
            let value: Any
            switch result {
            case .success(let v): value = v
            case .failure(let e): value = ["error": "\(e)"]
            }
            let data = (try? JSONSerialization.data(withJSONObject: ["result": value], options: [.prettyPrinted, .fragmentsAllowed])) ?? Data("{}".utf8)
            try? data.write(to: out, options: .atomic) // 寫完才出現：腳本看到檔案時內容一定完整
        }
    }
    #endif

    // 網頁內容被系統收掉（記憶體不夠）時重新載入，不留白畫面
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }

    // MARK: alert / confirm / prompt（WKWebView 預設什麼都不顯示）
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor () -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "好", style: .default) { _ in completionHandler() })
        present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor (Bool) -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "取消", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "確定", style: .default) { _ in completionHandler(true) })
        present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor (String?) -> Void) {
        let alert = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
        alert.addTextField { $0.text = defaultText }
        alert.addAction(UIAlertAction(title: "取消", style: .cancel) { _ in completionHandler(nil) })
        alert.addAction(UIAlertAction(title: "確定", style: .default) { _ in completionHandler(alert.textFields?.first?.text) })
        present(alert, animated: true)
    }

    // MARK: 下載（備份檔）：存到暫存區後用分享選單交給使用者（儲存到檔案、AirDrop…）
    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = self }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping @MainActor (URL?) -> Void) {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let dest = dir.appendingPathComponent(suggestedFilename.isEmpty ? "download" : suggestedFilename)
        downloads[download] = dest
        completionHandler(dest)
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let file = downloads.removeValue(forKey: download) else { return }
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        sheet.popoverPresentationController?.permittedArrowDirections = []
        present(sheet, animated: true)
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) { downloads.removeValue(forKey: download) }
}
