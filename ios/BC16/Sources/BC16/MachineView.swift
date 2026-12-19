#if canImport(UIKit)
import BC16Core
import SwiftUI
import UIKit
import WebKit

/// Serves the bundled page at bc16://app/index.html (see BC16Core.AppFiles).
final class PageServer: NSObject, WKURLSchemeHandler {
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, let name = AppFiles.file(for: url),
              let file = Bundle.main.url(forResource: (name as NSString).deletingPathExtension,
                                         withExtension: (name as NSString).pathExtension),
              let data = try? Data(contentsOf: file, options: .mappedIfSafe) else {
            let r = HTTPURLResponse(url: task.request.url ?? AppFiles.start, statusCode: 404,
                                    httpVersion: "HTTP/1.1", headerFields: [:])!
            task.didReceive(r)
            task.didFinish()
            return
        }
        let r = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1",
                                headerFields: ["Content-Type": "text/html; charset=utf-8",
                                               "Content-Length": "\(data.count)",
                                               "Cache-Control": "no-cache"])!
        task.didReceive(r)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

struct MachineView: UIViewRepresentable {
    func makeCoordinator() -> Shell { Shell() }

    func makeUIView(context: Context) -> WKWebView {
        let cfg = WKWebViewConfiguration()
        cfg.setURLSchemeHandler(context.coordinator.server, forURLScheme: AppFiles.scheme)
        cfg.websiteDataStore = .default()                 // songs and kits survive restarts
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []
        let web = WKWebView(frame: .zero, configuration: cfg)
        web.navigationDelegate = context.coordinator
        web.uiDelegate = context.coordinator
        web.isOpaque = false
        web.backgroundColor = UIColor(red: 0.035, green: 0.035, blue: 0.04, alpha: 1)
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.allowsLinkPreview = false
        context.coordinator.web = web
        web.load(URLRequest(url: AppFiles.start))
        return web
    }

    func updateUIView(_ web: WKWebView, context: Context) {}
}

/// Links, exports, the microphone and BC-16's own alerts.
final class Shell: NSObject, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    let server = PageServer()
    weak var web: WKWebView?
    private var saving: [ObjectIdentifier: URL] = [:]

    // MARK: links
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        if action.shouldPerformDownload { return decisionHandler(.download) }
        switch AppFiles.navigate(action.request.url) {
        case .stay: decisionHandler(.allow)
        case .safari:
            if let u = action.request.url { UIApplication.shared.open(u) }
            decisionHandler(.cancel)
        case .block: decisionHandler(.cancel)
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse,
                 decisionHandler: @escaping @MainActor (WKNavigationResponsePolicy) -> Void) {
        decisionHandler(response.canShowMIMEType ? .allow : .download)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        // window.open / target=_blank: an https page opens in Safari, never a second web view.
        if AppFiles.navigate(action.request.url) == .safari, let u = action.request.url {
            UIApplication.shared.open(u)
        }
        return nil
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.load(URLRequest(url: AppFiles.start))     // iOS reclaimed memory: start again
    }

    // MARK: exports (<a download>): saved in the app's Files folder, then the share sheet
    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction,
                 didBecome download: WKDownload) { download.delegate = self }

    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse,
                 didBecome download: WKDownload) { download.delegate = self }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse,
                  suggestedFilename: String,
                  completionHandler: @escaping @MainActor (URL?) -> Void) {
        let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        let name = AppFiles.safeName(suggestedFilename)
        var dest = docs.appendingPathComponent(name)
        var n = 2
        while FileManager.default.fileExists(atPath: dest.path) {
            let base = (name as NSString).deletingPathExtension
            let ext = (name as NSString).pathExtension
            dest = docs.appendingPathComponent("\(base) \(n)" + (ext.isEmpty ? "" : ".\(ext)"))
            n += 1
        }
        saving[ObjectIdentifier(download)] = dest
        completionHandler(dest)
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let file = saving.removeValue(forKey: ObjectIdentifier(download)) else { return }
        share(file)
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        saving.removeValue(forKey: ObjectIdentifier(download))
        alert("The file could not be saved: \(error.localizedDescription)")
    }

    private func share(_ file: URL) {
        guard let top = topController() else { return }
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = top.view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: top.view.bounds.midX,
                                                                 y: top.view.bounds.midY,
                                                                 width: 1, height: 1)
        top.present(sheet, animated: true)
    }

    // MARK: microphone (getUserMedia): only BC-16's own page, after iOS asks the owner
    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin,
                 initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType,
                 decisionHandler: @escaping @MainActor (WKPermissionDecision) -> Void) {
        decisionHandler(AppFiles.mayRecord(scheme: origin.protocol, host: origin.host)
                        ? .grant : .deny)
    }

    // MARK: alert / confirm / prompt from the page
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping @MainActor () -> Void) {
        present(message, buttons: [("OK", true)]) { _ in completionHandler() }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping @MainActor (Bool) -> Void) {
        present(message, buttons: [("Cancel", false), ("OK", true)], done: completionHandler)
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String,
                 defaultText: String?, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping @MainActor (String?) -> Void) {
        guard let top = topController() else { return completionHandler(nil) }
        let a = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
        a.addTextField { $0.text = defaultText }
        a.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(nil) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in
            completionHandler(a.textFields?.first?.text)
        })
        top.present(a, animated: true)
    }

    private func alert(_ message: String) { present(message, buttons: [("OK", true)]) { _ in } }

    private func present(_ message: String, buttons: [(String, Bool)],
                         done: @escaping (Bool) -> Void) {
        guard let top = topController() else { return done(false) }
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        for (title, value) in buttons {
            a.addAction(UIAlertAction(title: title, style: value ? .default : .cancel) { _ in
                done(value)
            })
        }
        top.present(a, animated: true)
    }

    private func topController() -> UIViewController? {
        var top = (UIApplication.shared.connectedScenes.first as? UIWindowScene)?
            .keyWindow?.rootViewController
        while let next = top?.presentedViewController { top = next }
        return top
    }
}
#endif
