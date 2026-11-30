import ExpoModulesCore
import WatchConnectivity

/**
 * The iPhone side of the Apple Watch link.
 * - The app pushes a snapshot (recency, FTL, totals, flight in progress, labels) with `updateContext`.
 * - The watch sends its taps (flight stamps) with transferUserInfo: they are queued here, even when the app's
 *   JavaScript is not running, and the app takes them with `takePending` (an "onWatch" {type: "pending"} event says
 *   there are some).
 * - The watch asks Roger with sendMessage: the question goes to JavaScript ("onWatch" {type: "message"}), which
 *   answers with `reply`. Without the app running, the watch is told to open it.
 */
public class WatchBridgeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WatchBridge")
    Events("onWatch")

    OnCreate {
      WatchBridge.shared.module = self
      WatchBridge.shared.activate()
    }
    OnDestroy {
      WatchBridge.shared.module = nil
    }

    Function("isSupported") { () -> Bool in
      WCSession.isSupported()
    }
    Function("isPaired") { () -> Bool in
      WCSession.isSupported() && WCSession.default.activationState == .activated && WCSession.default.isPaired
    }
    Function("isWatchAppInstalled") { () -> Bool in
      WCSession.isSupported() && WCSession.default.activationState == .activated && WCSession.default.isWatchAppInstalled
    }
    Function("updateContext") { (json: String) in
      WatchBridge.shared.updateContext(json)
    }
    Function("takePending") { () -> [String] in
      WatchBridge.shared.takePending()
    }
    Function("reply") { (id: String, json: String) in
      WatchBridge.shared.reply(id: id, json: json)
    }
  }

  func emit(_ body: [String: Any]) {
    sendEvent("onWatch", body)
  }
}

final class WatchBridge: NSObject, WCSessionDelegate {
  static let shared = WatchBridge()
  weak var module: WatchBridgeModule?
  private var handlers: [String: ([String: Any]) -> Void] = [:]
  private var lastContext: String?
  private let queueKey = "geardown.watch.pending"

  func activate() {
    guard WCSession.isSupported() else { return }
    let session = WCSession.default
    if session.delegate == nil { session.delegate = self }
    if session.activationState == .notActivated { session.activate() }
  }

  func updateContext(_ json: String) {
    lastContext = json
    guard WCSession.isSupported(), WCSession.default.activationState == .activated else { return }
    try? WCSession.default.updateApplicationContext(["snapshot": json])
  }

  func takePending() -> [String] {
    let defaults = UserDefaults.standard
    let items = defaults.stringArray(forKey: queueKey) ?? []
    defaults.removeObject(forKey: queueKey)
    return items
  }

  func reply(id: String, json: String) {
    DispatchQueue.main.async {
      if let handler = self.handlers.removeValue(forKey: id) { handler(["payload": json]) }
    }
  }

  // MARK: WCSessionDelegate

  func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
    if activationState == .activated, let json = lastContext {
      try? session.updateApplicationContext(["snapshot": json])
    }
  }

  func sessionDidBecomeInactive(_ session: WCSession) {}

  func sessionDidDeactivate(_ session: WCSession) {
    session.activate()
  }

  func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
    guard let json = userInfo["payload"] as? String else { return }
    DispatchQueue.main.async {
      let defaults = UserDefaults.standard
      var items = defaults.stringArray(forKey: self.queueKey) ?? []
      items.append(json)
      defaults.set(items, forKey: self.queueKey)
      self.module?.emit(["type": "pending"])
    }
  }

  func session(_ session: WCSession, didReceiveMessage message: [String: Any], replyHandler: @escaping ([String: Any]) -> Void) {
    guard let json = message["payload"] as? String, let id = message["id"] as? String else {
      replyHandler(["error": "bad_request"])
      return
    }
    DispatchQueue.main.async {
      guard let module = self.module else {
        replyHandler(["error": "phone_app_closed"])
        return
      }
      self.handlers[id] = replyHandler
      module.emit(["type": "message", "id": id, "payload": json])
      DispatchQueue.main.asyncAfter(deadline: .now() + 45) {
        if let handler = self.handlers.removeValue(forKey: id) { handler(["error": "timeout"]) }
      }
    }
  }
}

/** Activates the link as soon as the app starts (also when the watch wakes it in the background). */
public class WatchBridgeAppDelegate: ExpoAppDelegateSubscriber {
  public func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    WatchBridge.shared.activate()
    return true
  }
}
