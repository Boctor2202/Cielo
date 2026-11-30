import SwiftUI
import WidgetKit

struct Entry: TimelineEntry {
  let date: Date
  let snapshot: Snapshot?
}

struct Provider: TimelineProvider {
  func placeholder(in context: Context) -> Entry { Entry(date: Date(), snapshot: nil) }
  func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) { completion(Entry(date: Date(), snapshot: Snapshot.load())) }
  func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
    // refreshed by the watch app when the iPhone sends new data; otherwise hourly (days left change at midnight)
    completion(Timeline(entries: [Entry(date: Date(), snapshot: Snapshot.load())], policy: .after(Date().addingTimeInterval(3600))))
  }
}

private let green = Color(red: 0.13, green: 0.77, blue: 0.37)
private let amber = Color(red: 0.96, green: 0.62, blue: 0.04)

struct ComplicationView: View {
  @Environment(\.widgetFamily) var family
  let entry: Entry

  var body: some View {
    let first = entry.snapshot?.recency.first
    let days = first?.daysLeft.map { "\($0)" } ?? "—"
    let ok = first?.valid ?? false
    switch family {
    case .accessoryCircular:
      Gauge(value: first?.fraction ?? 0) {
        Image(systemName: "airplane")
      } currentValueLabel: {
        Text(days).font(.system(size: 15, weight: .heavy, design: .rounded))
      }
      .gaugeStyle(.accessoryCircular)
      .tint(ok ? green : amber)
    case .accessoryCorner:
      Text(days).font(.system(size: 16, weight: .heavy, design: .rounded))
        .widgetLabel { Text(first?.title ?? "Geardown") }
    case .accessoryInline:
      Text([entry.snapshot?.totalHours.map { "\($0) h" }, first.map { "\($0.title) \(days)" }].compactMap { $0 }.joined(separator: " · "))
    default:
      VStack(alignment: .leading, spacing: 2) {
        Text("GEARDOWN").font(.system(size: 11, weight: .heavy)).foregroundStyle(green)
        if let f = first {
          Text("\(f.title) · \(days) \(entry.snapshot?.labels.days ?? "d")").font(.system(size: 14, weight: .bold)).foregroundStyle(ok ? .primary : amber)
        }
        if let bar = entry.snapshot?.ftl.first {
          Text("\(bar.label) \(bar.value) / \(bar.limit)").font(.system(size: 12)).foregroundStyle(.secondary)
        } else if let total = entry.snapshot?.totalHours {
          Text("\(total) h").font(.system(size: 12)).foregroundStyle(.secondary)
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    }
  }
}

@main
struct GeardownComplications: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "GeardownComplications", provider: Provider()) { entry in
      ComplicationView(entry: entry).containerBackground(.black, for: .widget)
    }
    .configurationDisplayName("Geardown")
    .description("Recency, hours and FTL.")
    .supportedFamilies([.accessoryCircular, .accessoryCorner, .accessoryInline, .accessoryRectangular])
  }
}
