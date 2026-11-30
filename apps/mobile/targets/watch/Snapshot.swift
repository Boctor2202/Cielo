import Foundation

/** What the iPhone sends: already computed and already translated (the watch does no logbook maths). */
struct Snapshot: Codable, Equatable {
  struct Labels: Codable, Equatable {
    var flyingNow: String = "Flying now"
    var startOnPhone: String = "Start a flight on your iPhone, or tap Off-block."
    var steps: [String: String] = ["out": "Off-block", "off": "Take-off", "on": "Landing", "in": "On-block"]
    var done: String = "Flight complete: save it on your iPhone."
    var recency: String = "Recency"
    var ftl: String = "FTL"
    var nextDuty: String = "Next duty"
    var noData: String = "Open Geardown on your iPhone."
    var ask: String = "Ask"
    var rogerHint: String = "Ask Roger about your logbook, a METAR, a rule."
    var rogerOffline: String = "Open Geardown on your iPhone to ask Roger."
    var rogerThinking: String = "Roger is checking…"
    var days: String = "d"
    var undo: String = "Undo"
  }
  struct Live: Codable, Equatable {
    var route: String
    var detail: String
    /** "out" | "off" | "on" | "in" stamped times, HH:mm UTC */
    var stamps: [String: String]
    /** the step the next tap stamps; nil once on-block is stamped */
    var next: String?
  }
  struct RecencyItem: Codable, Equatable, Identifiable {
    var id: String { key }
    var key: String
    var title: String
    var line: String
    var valid: Bool
    var daysLeft: Int?
    /** 0…1, for the ring (days left over 90) */
    var fraction: Double
  }
  struct Bar: Codable, Equatable, Identifiable {
    var id: String { label }
    var label: String
    var value: String
    var limit: String
    var fraction: Double
  }
  var v: Int = 1
  var updatedAt: String = ""
  var labels = Labels()
  var live: Live?
  var recency: [RecencyItem] = []
  var ftl: [Bar] = []
  var nextDuty: String?
  var totalHours: String?
  var roger: Bool = false

  static let appGroup = "group.app.geardown.logbook.watch"
  static let key = "snapshot"

  static func load() -> Snapshot? {
    guard let raw = UserDefaults(suiteName: appGroup)?.string(forKey: key), let data = raw.data(using: .utf8) else { return nil }
    return try? JSONDecoder().decode(Snapshot.self, from: data)
  }
}
