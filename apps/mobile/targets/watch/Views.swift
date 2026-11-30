import SwiftUI

private let green = Color(red: 0.13, green: 0.77, blue: 0.37)
private let amber = Color(red: 0.96, green: 0.62, blue: 0.04)

private struct NoData: View {
  let text: String
  var body: some View {
    VStack(spacing: 8) {
      Image(systemName: "iphone").font(.title2).foregroundStyle(.secondary)
      Text(text).font(.footnote).multilineTextAlignment(.center).foregroundStyle(.secondary)
    }
  }
}

/** 1. Flying now: one tap per step (off-block, take-off, landing, on-block). */
struct LiveView: View {
  @EnvironmentObject var store: WatchStore
  @State private var confirmUndo = false

  var body: some View {
    let s = store.snapshot ?? Snapshot()
    let l = s.labels
    ScrollView {
      VStack(alignment: .leading, spacing: 6) {
        Text(l.flyingNow.uppercased()).font(.system(size: 11, weight: .bold)).foregroundStyle(.secondary)
        if let live = s.live {
          if !live.route.isEmpty { Text(live.route).font(.headline) }
          if !live.detail.isEmpty { Text(live.detail).font(.caption2).foregroundStyle(.secondary) }
          ForEach(["out", "off", "on", "in"], id: \.self) { step in
            if let at = live.stamps[step] {
              HStack {
                Text(l.steps[step] ?? step).font(.footnote).foregroundStyle(.secondary)
                Spacer()
                Text(at).font(.footnote.monospacedDigit().bold())
              }
            }
          }
          if let next = live.next {
            Button { store.stamp() } label: {
              Text(l.steps[next] ?? next).font(.headline).frame(maxWidth: .infinity)
            }
            .buttonStyle(.borderedProminent)
            .tint(green)
            .padding(.top, 4)
          } else {
            Text(l.done).font(.footnote).foregroundStyle(green)
          }
          if !live.stamps.isEmpty {
            Button(l.undo) { confirmUndo = true }.font(.footnote).buttonStyle(.plain).foregroundStyle(.secondary)
              .confirmationDialog(l.undo, isPresented: $confirmUndo) { Button(l.undo, role: .destructive) { store.stamp(undo: true) } }
          }
        } else {
          Text(l.startOnPhone).font(.footnote).foregroundStyle(.secondary)
          Button { store.stamp() } label: {
            Text(l.steps["out"] ?? "Off-block").font(.headline).frame(maxWidth: .infinity)
          }
          .buttonStyle(.borderedProminent)
          .tint(green)
        }
      }
      .padding(.horizontal, 4)
    }
  }
}

/** 2. Recency: days left per type or class, and night. */
struct RecencyView: View {
  @EnvironmentObject var store: WatchStore

  var body: some View {
    guard let s = store.snapshot, let first = s.recency.first else { return AnyView(NoData(text: (store.snapshot ?? Snapshot()).labels.noData)) }
    return AnyView(
      ScrollView {
        VStack(spacing: 6) {
          Text(s.labels.recency).font(.system(size: 12, weight: .bold)).foregroundStyle(.secondary)
          ZStack {
            Circle().stroke(Color.gray.opacity(0.3), lineWidth: 8)
            Circle().trim(from: 0, to: first.fraction).stroke(first.valid ? green : amber, style: StrokeStyle(lineWidth: 8, lineCap: .round)).rotationEffect(.degrees(-90))
            Text(first.daysLeft.map { "\($0) \(s.labels.days)" } ?? "—").font(.system(size: 20, weight: .heavy, design: .rounded))
          }
          .frame(width: 78, height: 78)
          ForEach(s.recency) { item in
            VStack(spacing: 1) {
              Text(item.title).font(.footnote.bold()).foregroundStyle(item.valid ? green : amber)
              Text(item.line).font(.caption2).foregroundStyle(.secondary).multilineTextAlignment(.center)
            }
          }
        }
      }
    )
  }
}

/** 3. FTL and next duty (Max plan). */
struct FtlView: View {
  @EnvironmentObject var store: WatchStore

  var body: some View {
    guard let s = store.snapshot, !s.ftl.isEmpty || s.nextDuty != nil else { return AnyView(NoData(text: (store.snapshot ?? Snapshot()).labels.noData)) }
    return AnyView(
      ScrollView {
        VStack(alignment: .leading, spacing: 6) {
          Text(s.labels.ftl).font(.system(size: 12, weight: .bold)).foregroundStyle(.secondary)
          ForEach(s.ftl) { bar in
            Text(bar.label.uppercased()).font(.system(size: 10, weight: .bold)).foregroundStyle(.secondary)
            HStack(alignment: .firstTextBaseline, spacing: 3) {
              Text(bar.value).font(.headline.monospacedDigit())
              Text("/ \(bar.limit)").font(.caption2).foregroundStyle(.secondary)
            }
            ProgressView(value: min(bar.fraction, 1)).tint(bar.fraction >= 0.9 ? amber : green)
          }
          if let next = s.nextDuty {
            Text(s.labels.nextDuty.uppercased()).font(.system(size: 10, weight: .bold)).foregroundStyle(.secondary).padding(.top, 4)
            Text(next).font(.footnote.bold())
          }
        }
        .padding(.horizontal, 4)
      }
    )
  }
}

/** 4. Roger by voice: the watch's own dictation (or scribble), answered through the iPhone. */
struct RogerView: View {
  @EnvironmentObject var store: WatchStore
  @State private var question = ""
  @State private var answer: String?
  @State private var asked: String?
  @State private var busy = false

  var body: some View {
    let s = store.snapshot ?? Snapshot()
    let l = s.labels
    ScrollView {
      VStack(alignment: .leading, spacing: 6) {
        Text("Roger").font(.system(size: 12, weight: .bold)).foregroundStyle(.secondary)
        if !s.roger {
          Text(l.rogerOffline).font(.footnote).foregroundStyle(.secondary)
        } else {
          if let q = asked {
            Text(q).font(.footnote).padding(8).frame(maxWidth: .infinity, alignment: .leading).background(Color.gray.opacity(0.25), in: RoundedRectangle(cornerRadius: 12))
          }
          if busy {
            Text(l.rogerThinking).font(.footnote).foregroundStyle(.secondary)
          } else if let a = answer {
            Text(a).font(.footnote).padding(8).frame(maxWidth: .infinity, alignment: .leading).background(green.opacity(0.18), in: RoundedRectangle(cornerRadius: 12))
          } else if asked == nil {
            Text(l.rogerHint).font(.footnote).foregroundStyle(.secondary)
          }
          TextField(l.ask, text: $question)
            .submitLabel(.send)
            .onSubmit(send)
        }
      }
      .padding(.horizontal, 4)
    }
  }

  private func send() {
    let q = question.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !q.isEmpty, !busy else { return }
    let l = (store.snapshot ?? Snapshot()).labels
    asked = q
    question = ""
    answer = nil
    busy = true
    store.ask(q) { text, error in
      busy = false
      answer = text ?? (error == "phone_app_closed" || error == "unreachable" ? l.rogerOffline : error)
    }
  }
}
