import Foundation
import UniformTypeIdentifiers
import WebKit

// francais://app/<路徑> 對應到 App 裡的 dist/<路徑>。用自己的網址而不是 file://，
// 網頁的 localStorage（學習紀錄）才有固定的來源，每次開都在同一個地方。
final class BundleSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "francais"
    static let host = "app"
    static var startURL: URL { URL(string: "\(scheme)://\(host)/index.html")! }

    private let root: URL

    init(root: URL) {
        self.root = root.standardizedFileURL
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, url.host == Self.host else {
            fail(task, 400); return
        }
        var rel = url.path
        if rel.isEmpty || rel == "/" { rel = "/index.html" }
        let file = root.appendingPathComponent(String(rel.dropFirst())).standardizedFileURL
        // 不讓 ../ 跑出 dist/
        guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file) else {
            fail(task, 404); return
        }
        let type = UTType(filenameExtension: file.pathExtension)
        var mime = type?.preferredMIMEType ?? "application/octet-stream"
        if file.pathExtension == "webmanifest" { mime = "application/manifest+json" }
        let textual = mime.hasPrefix("text/") || mime.contains("javascript") || mime.contains("json")
        let headers = [
            "Content-Type": textual ? "\(mime); charset=utf-8" : mime,
            "Content-Length": String(data.count),
            "Cache-Control": "no-cache",
        ]
        let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}

    private func fail(_ task: WKURLSchemeTask, _ status: Int) {
        let response = HTTPURLResponse(url: task.request.url ?? Self.startURL, statusCode: status, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": "text/plain"])!
        task.didReceive(response)
        task.didReceive(Data("not found".utf8))
        task.didFinish()
    }
}
