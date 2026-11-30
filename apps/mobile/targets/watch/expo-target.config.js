const fs = require("fs");
const path = require("path");

/**
 * The Apple Watch app (watchOS, SwiftUI). Its version must be the iPhone app's: the Info.plist is written from the
 * app config at each prebuild (the plugin would otherwise leave "1.0").
 * @type {import('@bacons/apple-targets/app.plugin').ConfigFunction}
 */
module.exports = (config) => {
  fs.writeFileSync(
    path.join(__dirname, "Info.plist"),
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleShortVersionString</key>
  <string>${config.version}</string>
  <key>CFBundleDisplayName</key>
  <string>Geardown</string>
  <key>WKApplication</key>
  <true/>
  <key>WKCompanionAppBundleIdentifier</key>
  <string>${config.ios.bundleIdentifier}</string>
  <key>CFBundleLocalizations</key>
  <array><string>en</string><string>fr</string><string>es</string><string>de</string></array>
</dict>
</plist>
`,
  );
  return {
    type: "watch",
    name: "GeardownWatch",
    displayName: "Geardown",
    bundleIdentifier: ".watchkitapp",
    deploymentTarget: "10.0",
    icon: "../../assets/icon.png",
    colors: { $accent: "#22C55E" },
    frameworks: ["SwiftUI", "WatchConnectivity", "WidgetKit"],
    entitlements: { "com.apple.security.application-groups": ["group.app.geardown.logbook.watch"] },
  };
};
