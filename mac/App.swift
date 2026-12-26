// Rivermere GP for the Mac: one window that runs the game from inside the app. Nothing is loaded from the internet.
import Cocoa
import UniformTypeIdentifiers
import WebKit

let gameName = "Rivermere GP"
let home = URL(string: "rivermere://game/")!

/// Hands the game's page to the web view. An address of its own gives saved progress a fixed home, wherever the app is kept.
final class Files: NSObject, WKURLSchemeHandler {
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, url.path.isEmpty || url.path == "/",
              let file = Bundle.main.url(forResource: "game", withExtension: "html"),
              let data = try? Data(contentsOf: file),
              let head = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": "text/html; charset=utf-8", "Content-Length": String(data.count)])
        else { return task.didFailWithError(URLError(.fileDoesNotExist)) }
        task.didReceive(head)
        task.didReceive(data)
        task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

/// Keys the page leaves alone end up here. Left to the system they would beep, and Escape would leave full screen instead of only pausing the race.
final class Window: NSWindow {
    var silenced = 0
    override func keyDown(with event: NSEvent) { silenced += 1 }
    override func doCommand(by selector: Selector) { silenced += 1 }
    override func cancelOperation(_ sender: Any?) {}
}

/// The page itself, without a browser's right-click menu.
final class Page: WKWebView {
    override func willOpenMenu(_ menu: NSMenu, with event: NSEvent) { menu.removeAllItems() }
}

final class App: NSObject, NSApplicationDelegate, NSWindowDelegate, NSMenuItemValidation, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    var window: Window!
    var page: Page!
    private var awake: NSObjectProtocol?
    private var closing = false
    private let settings = UserDefaults.standard

    func applicationDidFinishLaunching(_ note: Notification) {
        settings.register(defaults: ["fullScreen": true])
        NSApp.mainMenu = menus()

        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(Files(), forURLScheme: home.scheme!)
        config.mediaTypesRequiringUserActionForPlayback = [] // the music may start by itself
        config.userContentController.add(self, name: "rivermere") // the page says what it is doing: menu, play, pause and so on
        page = Page(frame: NSRect(x: 0, y: 0, width: 1280, height: 800), configuration: config)
        page.navigationDelegate = self
        page.uiDelegate = self
        page.allowsMagnification = false
        page.underPageBackgroundColor = .black

        window = Window(contentRect: page.frame, styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = gameName
        window.appearance = NSAppearance(named: .darkAqua)
        window.backgroundColor = .black
        window.titlebarAppearsTransparent = true
        window.contentMinSize = NSSize(width: 960, height: 600)
        window.collectionBehavior = [.fullScreenPrimary]
        window.tabbingMode = .disallowed
        window.isReleasedWhenClosed = false
        window.contentView = page
        window.delegate = self
        window.center()
        window.setFrameAutosaveName("Race")
        window.makeFirstResponder(page)
        #if TESTING
        // a test can stay behind everybody else's windows, as large as the screen, so that it is in nobody's way
        // RIVERMERE_SIZE, such as 375x812, gives the page the size of a phone
        if let size = ProcessInfo.processInfo.environment["RIVERMERE_SIZE"]?.split(separator: "x").compactMap({ Double($0) }), size.count == 2 { window.styleMask = [.borderless]; window.contentMinSize = NSSize(width: 100, height: 100); window.setContentSize(NSSize(width: size[0], height: size[1])); window.orderBack(nil) }
        else if ProcessInfo.processInfo.environment["RIVERMERE_BACK"] != nil { window.setFrame(NSScreen.main!.visibleFrame, display: true); window.orderBack(nil) } else { window.makeKeyAndOrderFront(nil); NSApp.activate(ignoringOtherApps: true) }
        page.load(URLRequest(url: URL(string: home.absoluteString + (ProcessInfo.processInfo.environment["RIVERMERE_QUERY"] ?? ""))!))
        rehearse()
        #else
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        page.load(URLRequest(url: home))
        if settings.bool(forKey: "fullScreen") { window.toggleFullScreen(nil) }
        #endif
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ app: NSApplication) -> Bool { true }
    func applicationSupportsSecureRestorableState(_ app: NSApplication) -> Bool { true }

    // MARK: the window remembers whether you like to play in full screen

    func windowDidEnterFullScreen(_ note: Notification) { settings.set(true, forKey: "fullScreen") }
    func windowDidExitFullScreen(_ note: Notification) { if !closing { settings.set(false, forKey: "fullScreen") } }
    func windowWillClose(_ note: Notification) { closing = true }

    // MARK: the page

    /// Keeps the screen awake while a race is on, for players with a controller, and puts the pointer away.
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        if let picture = message.body as? [String: String], let name = picture["save"], let data = picture["data"].flatMap({ Data(base64Encoded: $0) }) { return keep(data, name) }
        guard let state = message.body as? String else { return }
        #if TESTING
        if state.hasPrefix("test:") { return act(state.split(separator: ":").map(String.init)) }
        #endif
        let racing = !["menu", "pause", "results"].contains(state)
        if racing, awake == nil { awake = ProcessInfo.processInfo.beginActivity(options: [.userInitiated, .idleDisplaySleepDisabled], reason: "A race is on") }
        if !racing, let token = awake { ProcessInfo.processInfo.endActivity(token); awake = nil }
        if state == "play" { NSCursor.setHiddenUntilMouseMoves(true) }
    }

    /// A photograph taken in the game: the player says where it should go.
    private func keep(_ picture: Data, _ name: String) {
        #if TESTING
        print("PHOTO \(name) \(picture.count) bytes, starts \(picture.prefix(3).map { String(format: "%02x", $0) }.joined())"); fflush(stdout)
        return
        #else
        let panel = NSSavePanel()
        panel.nameFieldStringValue = name
        panel.allowedContentTypes = [.jpeg]
        panel.directoryURL = FileManager.default.urls(for: .picturesDirectory, in: .userDomainMask).first
        panel.beginSheetModal(for: window) { answer in
            guard answer == .OK, let url = panel.url else { return }
            do { try picture.write(to: url) } catch { NSAlert(error: error).beginSheetModal(for: self.window) }
        }
        #endif
    }

    /// The game never leaves its own page.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.request.url?.scheme == home.scheme ? .allow : .cancel)
    }

    /// Should the page ever crash, start it again rather than show an empty window. Progress is already saved.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        #if TESTING
        print("PAGE DIED and is started again"); fflush(stdout)
        #endif
        webView.load(URLRequest(url: home))
    }

    /// "Load a GLB model" in the showroom.
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor ([URL]?) -> Void) {
        #if TESTING
        if let file = ProcessInfo.processInfo.environment["RIVERMERE_FILE"] { return completionHandler([URL(fileURLWithPath: file)]) }
        #endif
        let panel = NSOpenPanel()
        panel.message = "Choose a car model"
        panel.canChooseDirectories = false
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        if let glb = UTType(filenameExtension: "glb") { panel.allowedContentTypes = [glb] }
        panel.beginSheetModal(for: window) { answer in completionHandler(answer == .OK ? panel.urls : nil) }
    }

    // MARK: the menu bar

    @objc func openSettings(_ sender: Any?) { page.evaluateJavaScript("dispatchEvent(new Event('rivermere:settings'))") }
    func validateMenuItem(_ item: NSMenuItem) -> Bool { item.action != #selector(openSettings(_:)) || window.isVisible }

    private func menus() -> NSMenu {
        let bar = NSMenu()
        func item(_ title: String, _ action: Selector, _ key: String = "", _ keys: NSEvent.ModifierFlags = .command) -> NSMenuItem {
            let it = NSMenuItem(title: title, action: action, keyEquivalent: key)
            it.keyEquivalentModifierMask = keys
            return it
        }
        func add(_ title: String, _ items: [NSMenuItem]) -> NSMenu {
            let top = NSMenuItem(), menu = NSMenu(title: title)
            items.forEach(menu.addItem)
            top.submenu = menu
            bar.addItem(top)
            return menu
        }
        _ = add(gameName, [
            item("About \(gameName)", #selector(NSApplication.orderFrontStandardAboutPanel(_:))), .separator(),
            item("Settings\u{2026}", #selector(openSettings(_:)), ","), .separator(),
            item("Hide \(gameName)", #selector(NSApplication.hide(_:)), "h"),
            item("Hide Others", #selector(NSApplication.hideOtherApplications(_:)), "h", [.command, .option]),
            item("Show All", #selector(NSApplication.unhideAllApplications(_:))), .separator(),
            item("Quit \(gameName)", #selector(NSApplication.terminate(_:)), "q"),
        ])
        _ = add("View", [item("Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control])])
        NSApp.windowsMenu = add("Window", [
            item("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"),
            item("Zoom", #selector(NSWindow.performZoom(_:))), .separator(),
            item("Close", #selector(NSWindow.performClose(_:)), "w"),
        ])
        return bar
    }

    #if TESTING
    /// Only in the build made for testing: what a script in the page can ask for, such as "test:key:53" or "test:full".
    private func act(_ words: [String]) {
        switch words[1] {
        case "key", "down", "up":
            let code = UInt16(words[2])!, text = words.count > 3 ? words[3] : ""
            for type in words[1] == "key" ? [NSEvent.EventType.keyDown, .keyUp] : [words[1] == "down" ? .keyDown : .keyUp] {
                if let event = NSEvent.keyEvent(with: type, location: .zero, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: window.windowNumber, context: nil, characters: text, charactersIgnoringModifiers: text, isARepeat: false, keyCode: code) { window.sendEvent(event) }
            }
        case "click": // a real click, in the page's own coordinates
            let at = page.convert(NSPoint(x: Double(words[2])!, y: page.isFlipped ? Double(words[3])! : page.bounds.height - Double(words[3])!), to: nil)
            for type in [NSEvent.EventType.leftMouseDown, .leftMouseUp] {
                if let event = NSEvent.mouseEvent(with: type, location: at, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: window.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: 1) { window.sendEvent(event) }
            }
        case "shot": // a picture of the page, next to the one taken at the end
            page.takeSnapshot(with: nil) { image, _ in
                if let out = ProcessInfo.processInfo.environment["RIVERMERE_SHOT"], let tiff = image?.tiffRepresentation, let png = NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:]) { try? png.write(to: URL(fileURLWithPath: out + "." + words[2] + ".png")) }
            }
        case "full": window.toggleFullScreen(nil)
        case "settings": let menu = NSApp.mainMenu!.item(at: 0)!.submenu!; menu.performActionForItem(at: menu.indexOfItem(withTitle: "Settings\u{2026}"))
        case "cancel": if let sheet = window.attachedSheet { window.endSheet(sheet, returnCode: .cancel) }
        default: print("STATE", words.dropFirst(2).joined(separator: " "), "full screen:", window.styleMask.contains(.fullScreen), "sheet:", window.attachedSheet.map { String(describing: type(of: $0)) } ?? "none", "awake:", awake != nil, "keys that would have beeped:", window.silenced, "menus:", NSApp.mainMenu!.items.map { $0.submenu!.title }.joined(separator: ", "))
            fflush(stdout)
        }
    }
    /// Only in the build made for testing: runs a script in the page, prints what it answers and saves pictures of the window.
    private func rehearse() {
        let env = ProcessInfo.processInfo.environment
        guard let path = env["RIVERMERE_SCRIPT"], let script = try? String(contentsOfFile: path, encoding: .utf8) else { return }
        if env["RIVERMERE_FULL"] != nil { window.toggleFullScreen(nil) }
        // a test runs behind other windows, where macOS would slow the page down: keep it at full speed
        page.setValue(false, forKey: "windowOcclusionDetectionEnabled")
        awake = ProcessInfo.processInfo.beginActivity(options: [.userInitiated, .latencyCritical], reason: "Testing")
        func begin() {
            // the page has to be there first: the very first start of a fresh copy takes longer
            if page.isLoading { return DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) { begin() } }
            page.callAsyncJavaScript(script, arguments: [:], in: nil, in: .page) { result in
                switch result {
                case .success(let value): print("RESULT", value)
                case .failure(let error): print("FAILED", (error as NSError).userInfo)
                }
                let shot = WKSnapshotConfiguration()
                self.page.takeSnapshot(with: shot) { image, _ in
                    if let out = env["RIVERMERE_SHOT"], let tiff = image?.tiffRepresentation, let png = NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:]) { try? png.write(to: URL(fileURLWithPath: out)) }
                    fflush(stdout)
                    NSApp.terminate(nil)
                }
            }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { begin() }
    }
    #endif
}

let app = NSApplication.shared
let game = App()
app.setActivationPolicy(.regular)
app.delegate = game
app.run()
