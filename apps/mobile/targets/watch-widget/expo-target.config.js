/**
 * Apple Watch complications (WidgetKit): recency, total hours, FTL. They read the snapshot the watch app keeps in
 * their shared app group.
 * @type {import('@bacons/apple-targets/app.plugin').Config}
 */
module.exports = {
  type: "watch-widget",
  name: "GeardownComplications",
  displayName: "Geardown",
  bundleIdentifier: ".watchkitapp.complications",
  deploymentTarget: "10.0",
  colors: { $accent: "#22C55E", $widgetBackground: "#000000" },
  frameworks: ["SwiftUI", "WidgetKit"],
  entitlements: { "com.apple.security.application-groups": ["group.app.geardown.logbook.watch"] },
};
