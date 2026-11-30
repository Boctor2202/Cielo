import SwiftUI

@main
struct GeardownWatchApp: App {
  @StateObject private var store = WatchStore()

  var body: some Scene {
    WindowGroup {
      TabView {
        LiveView()
        RecencyView()
        FtlView()
        RogerView()
      }
      .tabViewStyle(.verticalPage)
      .environmentObject(store)
    }
  }
}
