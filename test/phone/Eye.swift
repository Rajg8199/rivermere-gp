import SwiftUI
import WebKit

// A page the way Chrome shows it on an iPhone: Safari's engine between two bars. The address and the switches come from the test
@main struct Eye: App { var body: some Scene { WindowGroup { VStack(spacing: 0) { Color.white.frame(height: 106); Page(); Color.gray.frame(height: 78) }.ignoresSafeArea() } } }

struct Page: UIViewRepresentable {
  func makeUIView(context: Context) -> WKWebView {
    let e = ProcessInfo.processInfo.environment, c = WKWebViewConfiguration()
    c.allowsInlineMediaPlayback = true
    c.preferences.javaScriptCanOpenWindowsAutomatically = true
    c.preferences.isElementFullscreenEnabled = e["FULL"] == "1"
    let v = WKWebView(frame: .zero, configuration: c)
    v.scrollView.contentInsetAdjustmentBehavior = .never
    v.customUserAgent = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.7499.108 Mobile/15E148 Safari/604.1"
    v.isInspectable = true
    if let s = e["ADDRESS"], let u = URL(string: s) { v.load(URLRequest(url: u)) }
    return v
  }
  func updateUIView(_ v: WKWebView, context: Context) {}
}
