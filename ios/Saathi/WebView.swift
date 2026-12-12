import SwiftUI
import WebKit

enum LoadState: Equatable { case loading, ready, failed }

/// Why the last load failed, for the connect screen.
var lastLoadError = ""

/// Saathi's screens, with the things a bare web view lacks: dialogs, phone links, sound without a tap, mic access.
struct WebView: UIViewRepresentable {
    let url: URL
    @Binding var state: LoadState

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []   // Saathi speaks as soon as the call starts
        config.applicationNameForUserAgent = "SaathiApp"       // the web page hides browser-only things

        let speech = context.coordinator.speech
        config.userContentController.add(speech, name: "speech")
        config.userContentController.addUserScript(
            WKUserScript(source: Speech.script, injectionTime: .atDocumentStart, forMainFrameOnly: true))

        let web = WKWebView(frame: .zero, configuration: config)
        speech.web = web
        web.navigationDelegate = context.coordinator
        web.uiDelegate = context.coordinator
        web.isOpaque = false
        web.backgroundColor = .clear
        web.scrollView.backgroundColor = .clear
        web.scrollView.contentInsetAdjustmentBehavior = .never   // the page leaves room itself (safe-area-inset in style.css)
        web.allowsLinkPreview = false
        web.load(URLRequest(url: url, timeoutInterval: 10))
        return web
    }

    func updateUIView(_ web: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
        private let parent: WebView
        let speech = Speech()
        init(_ parent: WebView) { self.parent = parent }

        func webView(_ web: WKWebView, didFinish navigation: WKNavigation!) { parent.state = .ready }

        // the page loaded, but a file it needs did not
        func webView(_ web: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            NSLog("Saathi load failed late: %@", "\(error)")
        }

        func webView(_ web: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            let why = error as NSError
            if why.code != NSURLErrorCancelled {
                lastLoadError = "\(why.localizedDescription) (\(why.domain) \(why.code))"
                NSLog("Saathi load failed: %@", lastLoadError)
                parent.state = .failed
            }
        }

        // 112 and the family's numbers open the Phone app
        func webView(_ web: WKWebView, decidePolicyFor action: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            if let link = action.request.url, ["tel", "mailto"].contains(link.scheme ?? "") {
                UIApplication.shared.open(link)
                decisionHandler(.cancel)
            } else {
                decisionHandler(.allow)
            }
        }

        // links that ask for a new window open in the same one
        func webView(_ web: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                     for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            web.load(action.request)
            return nil
        }

        func webView(_ web: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin,
                     initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType,
                     decisionHandler: @escaping (WKPermissionDecision) -> Void) {
            decisionHandler(.grant)   // iOS still asks the person once for the microphone
        }

        func webView(_ web: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                     initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
            let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
            alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
            guard let top = Self.topController() else { return completionHandler(false) }
            top.present(alert, animated: true)
        }

        private static func topController() -> UIViewController? {
            var top = UIApplication.shared.connectedScenes
                .compactMap { ($0 as? UIWindowScene)?.keyWindow?.rootViewController }.first
            while let next = top?.presentedViewController { top = next }
            return top
        }
    }
}
