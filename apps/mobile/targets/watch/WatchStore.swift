import Foundation
import WatchConnectivity
import WidgetKit

/** The watch's link to the iPhone: receives the snapshot, sends the stamps and Roger's questions. */
final class WatchStore: NSObject, ObservableObject, WCSessionDelegate {
  @Published var snapshot: Snapshot? = Snapshot.load()
  @Published var reachable = false

  override init() {
    super.init()
    if WCSession.isSupported() {
      WCSession.default.delegate = self
      WCSession.default.activate()
    }
  }

  private func apply(_ raw: String) {
    guard let data = raw.data(using: .utf8), let s = try? JSONDecoder().decode(Snapshot.self, from: data) else { return }
    UserDefaults(suiteName: Snapshot.appGroup)?.set(raw, forKey: Snapshot.key)
    DispatchQueue.main.async {
      self.snapshot = s
      WidgetCenter.shared.reloadAllTimelines()
    }
  }

  /** A tap on the flight screen: queued for the iPhone (delivered even if it is out of reach for now). */
  func stamp(undo: Bool = false) {
    let body: [String: Any] = ["kind": undo ? "undo" : "stamp", "at": ISO8601DateFormatter().string(from: Date())]
    guard let data = try? JSONSerialization.data(withJSONObject: body), let json = String(data: data, encoding: .utf8) else { return }
    WCSession.default.transferUserInfo(["payload": json])
    // shown at once on the watch; the iPhone's next snapshot confirms it
    if var s = snapshot, !undo {
      let f = DateFormatter()
      f.dateFormat = "HH:mm"
      f.timeZone = TimeZone(identifier: "UTC")
      var live = s.live ?? Snapshot.Live(route: "", detail: "", stamps: [:], next: "out")
      if let step = live.next {
        live.stamps[step] = f.string(from: Date())
        let order = ["out", "off", "on", "in"]
        if let i = order.firstIndex(of: step) { live.next = i + 1 < order.count ? order[i + 1] : nil }
      }
      s.live = live
      snapshot = s
    }
  }

  /** A question for Roger, through the iPhone (which holds the logbook and the account). */
  func ask(_ question: String, completion: @escaping (String?, String?) -> Void) {
    guard WCSession.default.isReachable else { return completion(nil, "unreachable") }
    let body: [String: Any] = ["kind": "roger", "question": question]
    guard let data = try? JSONSerialization.data(withJSONObject: body), let json = String(data: data, encoding: .utf8) else { return completion(nil, "bad") }
    WCSession.default.sendMessage(["id": UUID().uuidString, "payload": json], replyHandler: { reply in
      DispatchQueue.main.async {
        if let p = reply["payload"] as? String, let d = p.data(using: .utf8), let o = try? JSONSerialization.jsonObject(with: d) as? [String: Any] {
          completion(o["text"] as? String, o["error"] as? String)
        } else {
          completion(nil, reply["error"] as? String ?? "error")
        }
      }
    }, errorHandler: { _ in DispatchQueue.main.async { completion(nil, "unreachable") } })
  }

  // MARK: WCSessionDelegate

  func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
    if let raw = session.receivedApplicationContext["snapshot"] as? String { apply(raw) }
    DispatchQueue.main.async { self.reachable = session.isReachable }
  }

  func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
    if let raw = applicationContext["snapshot"] as? String { apply(raw) }
  }

  func sessionReachabilityDidChange(_ session: WCSession) {
    DispatchQueue.main.async { self.reachable = session.isReachable }
  }
}
