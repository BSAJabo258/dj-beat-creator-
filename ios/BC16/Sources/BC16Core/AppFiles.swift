// The rules the iPhone shell follows, kept apart from the screens so they are tested on any
// computer. BC-16 is served from its own address, bc16://app/index.html (a custom scheme
// handled inside the app, as Capacitor does with capacitor://localhost on iOS), so its saved
// songs, kits and settings (IndexedDB, localStorage) keep one stable home between launches.

import Foundation

public enum AppFiles {
    public static let scheme = "bc16"
    public static let host = "app"
    public static let start = URL(string: "bc16://app/index.html")!
    /// The one file the app carries, as `xtool.yml` copies it from dist/.
    public static let page = "DJ_Beat_Creator.html"

    public static func isOwn(_ url: URL?) -> Bool {
        url?.scheme == scheme && url?.host == host
    }

    /// The bundled file an address may read. Only the page itself: the Android app also
    /// carries only index.html, so BC-16 behaves the same on both.
    public static func file(for url: URL) -> String? {
        guard isOwn(url) else { return nil }
        return ["", "/", "/index.html"].contains(url.path) ? page : nil
    }

    public enum Go: Equatable { case stay, safari, block }

    /// Where a link may go. BC-16's own pages and its blob:/data: files stay in the app; an
    /// https page (GitHub, a store page) opens in Safari; anything else is blocked.
    /// (fetch() calls to online services are not navigations and are not affected.)
    public static func navigate(_ url: URL?) -> Go {
        guard let url, let s = url.scheme?.lowercased() else { return .block }
        if isOwn(url) || ["blob", "data", "about"].contains(s) { return .stay }
        return s == "https" ? .safari : .block
    }

    /// May this page use the microphone? Only BC-16's own page.
    public static func mayRecord(scheme s: String, host h: String) -> Bool {
        s == scheme && h == host
    }

    /// A file name for an export: no folders, no hidden files, never empty.
    public static func safeName(_ suggested: String?) -> String {
        let last = (suggested ?? "").split(whereSeparator: { $0 == "/" || $0 == "\\" }).last
            .map(String.init) ?? ""
        var name = String(last.filter { !$0.isNewline && $0 != ":" }
            .drop(while: { $0 == "." || $0 == " " }))
        if name.count > 120 {
            let ext = (name as NSString).pathExtension
            name = String(name.prefix(110)) + (ext.isEmpty ? "" : "." + ext)
        }
        return name.isEmpty ? "bc16-export" : name
    }
}
