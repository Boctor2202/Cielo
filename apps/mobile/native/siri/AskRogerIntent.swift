import AppIntents
import UIKit

/**
 * "Hey Siri, ask Roger": Siri asks for the question, then opens Geardown on the Roger screen with it; the answer
 * is shown and read aloud. "Roger" is declared as an alternative name of the app (INAlternativeAppNames), so the
 * app's name can be said either way.
 */
@available(iOS 16.0, *)
struct AskRogerIntent: AppIntent {
  static var title: LocalizedStringResource = "Ask Roger"
  static var description = IntentDescription("Ask Roger, Geardown's assistant, about your logbook, your roster or aviation.")
  static var openAppWhenRun: Bool = true

  @Parameter(title: "Question", requestValueDialog: IntentDialog("What do you want to ask Roger?"))
  var question: String

  @MainActor
  func perform() async throws -> some IntentResult {
    var c = URLComponents()
    c.scheme = "geardown"
    c.host = "roger"
    c.queryItems = [URLQueryItem(name: "q", value: question), URLQueryItem(name: "voice", value: "1")]
    if let url = c.url { await UIApplication.shared.open(url) }
    return .result()
  }
}

@available(iOS 16.0, *)
struct GeardownShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: AskRogerIntent(),
      phrases: [
        "Ask \(.applicationName)",
        "Hey \(.applicationName)",
        "Ask Roger in \(.applicationName)",
        "Ask \(.applicationName) a question",
      ],
      shortTitle: "Ask Roger",
      systemImageName: "bubble.left.and.text.bubble.right"
    )
  }
}
