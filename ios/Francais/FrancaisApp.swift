import SwiftUI
import AVFAudio

// 法文自學教室的原生殼：npm run build 產生的 dist/ 打包在 App 裡（離線也能開），由 WKWebView 顯示。
@main
struct FrancaisApp: App {
    init() {
        // 發音用 playback：靜音開關打開時也聽得到法文發音
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio, options: [.duckOthers])
    }

    var body: some Scene {
        WindowGroup {
            WebContainer()
                .ignoresSafeArea() // 網頁自己用 env(safe-area-inset-*) 避開瀏海和主畫面指示條
                .background(Color(uiColor: Palette.paper))
        }
    }
}

/// 網頁畫出來之前的底色：和網站的紙張顏色一樣（src/styles/tokens.css 的 --paper），深色模式用深色，開 App 時不會閃一下白
enum Palette {
    static let paper = UIColor { traits in
        traits.userInterfaceStyle == .dark
            ? UIColor(red: 0x1a / 255, green: 0x2e / 255, blue: 0x28 / 255, alpha: 1)
            : UIColor(red: 0xf5 / 255, green: 0xf8 / 255, blue: 0xf3 / 255, alpha: 1)
    }
}
