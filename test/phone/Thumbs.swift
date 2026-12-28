import XCTest

// Plays with real touches on a pretend iPhone: menu, start, the film before the race, the lights, and off. What the page says about itself is written down by serve.mjs
final class Thumbs: XCTestCase {
  let base = "http://localhost:8080"
  var app: XCUIApplication!
  var left = 0.0, top = 0.0, wide = 390.0, turned = true

  override func setUp() { continueAfterFailure = true; Self.hurry() }

  // before every touch the test would wait for the screen to stand still, and a race never does
  static func hurry() {
    guard let c = NSClassFromString("XCUIApplicationProcess") else { return }
    let one = NSSelectorFromString("waitForQuiescenceIncludingAnimationsIdle:"), two = NSSelectorFromString("waitForQuiescenceIncludingAnimationsIdle:isPreEvent:")
    if let m = class_getInstanceMethod(c, one) { let b: @convention(block) (AnyObject, Bool) -> Void = { _, _ in }; method_setImplementation(m, imp_implementationWithBlock(b)) }
    if let m = class_getInstanceMethod(c, two) { let b: @convention(block) (AnyObject, Bool, Bool) -> Void = { _, _, _ in }; method_setImplementation(m, imp_implementationWithBlock(b)) }
  }

  func send(_ path: String, _ body: String, _ patience: Double = 20) -> String {
    var r = URLRequest(url: URL(string: base + path)!); r.httpMethod = "POST"; r.httpBody = body.data(using: .utf8); r.timeoutInterval = patience
    let done = DispatchSemaphore(value: 0); var out = "no answer"
    URLSession.shared.dataTask(with: r) { d, _, e in if let d { out = String(data: d, encoding: .utf8) ?? "?" } else if let e { out = "no answer: \(e.localizedDescription)" }; done.signal() }.resume()
    _ = done.wait(timeout: .now() + patience + 2); return out
  }
  func note(_ t: String) { _ = send("/say", "test: " + t) }
  func game(_ js: String) -> String { send("/run?who=game", js) }
  // a picture of the whole phone at this moment, kept by serve.mjs
  func photo(_ name: String) { var r = URLRequest(url: URL(string: base + "/photo?name=" + name)!); r.httpMethod = "POST"; r.httpBody = XCUIScreen.main.screenshot().image.jpegData(compressionQuality: 0.6); let done = DispatchSemaphore(value: 0); URLSession.shared.dataTask(with: r) { _, _, _ in done.signal() }.resume(); _ = done.wait(timeout: .now() + 20) }
  func pause(_ s: Double) { Thread.sleep(forTimeInterval: s) }
  func wait(_ js: String, _ limit: Double) -> Bool { let end = Date().addingTimeInterval(limit); while Date() < end { if game(js) == "true" { return true }; pause(0.5) }; return false }

  func glass(_ x: Double, _ y: Double) -> XCUICoordinate { app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: x, dy: y)) }
  // from a place in the game to a place on the glass: the game lies turned a quarter to the right while the phone is upright
  func place(_ x: Double, _ y: Double) -> XCUICoordinate { turned ? glass(left + wide - y, top + x) : glass(left + x, top + y) }
  func pair(_ s: String) -> (Double, Double)? { let l = s.trimmingCharacters(in: CharacterSet(charactersIn: "[] \n")).split(separator: ",").compactMap { Double($0) }; return l.count > 1 ? (l[0], l[1]) : nil }
  func middle(_ find: String) -> (Double, Double)? { pair(game("JSON.stringify((() => { const e = \(find); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? [r.left + r.width / 2, r.top + r.height / 2] : null; })())")) }

  func race(_ who: String) {
    note("--- \(who): waiting for the menu")
    guard wait("!!(window.GP && document.getElementById('load').hidden && !GP.busy)", 240) else { note("FAIL the menu never came"); return }
    // where does the page begin on the glass? A touch in the middle of the car tells
    wide = pair(send("/run?who=page", "JSON.stringify([innerWidth, innerHeight])"))?.0 ?? 390; turned = game("innerWidth") != send("/run?who=page", "innerWidth")
    let x0 = 200.0, y0 = 600.0; glass(x0, y0).tap(); _ = wait("!!window.lastTouch", 40); photo("menu")
    if let t = pair(game("JSON.stringify(window.lastTouch || null)")) { if turned { left = x0 - (wide - t.1); top = y0 - t.0 } else { left = x0 - t.0; top = y0 - t.1 }; note("the page begins at \(left), \(top), it is \(wide) wide, turned: \(turned)") } else { note("FAIL a touch does not reach the game") }
    guard let s = middle("[...document.querySelectorAll('button')].find(b => /^start race/i.test(b.textContent.trim()) && b.getBoundingClientRect().width)") else { note("FAIL there is no start button"); return }
    note("pressing Start race at \(s)"); place(s.0, s.1).tap(); if !wait("GP.busy || GP.state !== 'menu'", 30) { note("the press was lost, once more"); place(s.0, s.1).tap() }
    _ = wait("['intro', 'play'].includes(GP.state) && document.getElementById('load').hidden", 240); note("now in \(game("GP.state"))")
    if who.contains("skip") { pause(2); note("a tap skips the film"); place(420, 180).tap() }
    let went = wait("GP.state === 'play' && GP.race.phase === 'race'", 90); note(went ? "ok   the lights are out" : "FAIL the lights never go out: " + game("GP.state + ' ' + GP.race.phase"))
    pause(3); photo("off"); let far = game("GP.race.me.total.toFixed(0)"); pause(3); photo("driving"); note("from \(far) to \(game("GP.race.me.total.toFixed(0)")) metres"); let v = Double(game("GP.race.me.v * 3.6")) ?? 0; note(v > 30 ? "ok   the car drives, \(Int(v)) km/h" : "FAIL the car stands still, \(v) km/h")
    if let l = middle("document.querySelector('#touch [data-t=left]')"), let r = middle("document.querySelector('#touch [data-t=right]')") { note("holding left"); place(l.0, l.1).press(forDuration: 1.5); note("steering was \(game("GP.inp.steer.toFixed(2) + ' ' + JSON.stringify(window.lastTouch)"))"); note("holding right"); place(r.0, r.1).press(forDuration: 1.5) }
    if let b = middle("document.querySelector('#touch [data-t=brake]')") { note("holding the brake"); place(b.0, b.1).press(forDuration: 1.5) }
    pause(4); photo("end"); note("at the end: " + game("GP.state + ', ' + (GP.race.me.v * 3.6).toFixed(0) + ' km/h, ' + GP.fps.toFixed(1) + ' pictures a second'"))
  }

  func eye(_ full: String, _ who: String) { app = XCUIApplication(); app.launchEnvironment = ["ADDRESS": base + "/play/", "FULL": full]; app.launch(); race(who) }
  func test1Chrome() { eye("0", "a view like Chrome's") }
  func test2ChromeFull() { eye("1", "a view like Chrome's that may fill the screen, skip") }
  func test3Safari() {
    app = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari"); app.launch(); pause(3); XCUIDevice.shared.system.open(URL(string: "http://127.0.0.1:8080/play/")!) /* by its name, Safari would ask for an encrypted connection first, and wait */; pause(4); race("Safari")
  }
}
