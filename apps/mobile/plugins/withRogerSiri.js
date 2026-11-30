// "Hey Siri, ask Roger": adds the App Intent (Swift) and its translated phrases (string catalogs) to the iPhone
// app's own target, and declares "Roger" as an alternative name of the app so Siri understands it.
const fs = require("fs");
const path = require("path");
const { IOSConfig, withDangerousMod, withInfoPlist, withXcodeProject } = require("expo/config-plugins");

const FILES = [
  { name: "AskRogerIntent.swift", kind: "source" },
  { name: "AppShortcuts.xcstrings", kind: "resource" },
  { name: "Localizable.xcstrings", kind: "resource" },
];

module.exports = function withRogerSiri(config) {
  config = withInfoPlist(config, (c) => {
    const names = (c.modResults.INAlternativeAppNames ?? []).filter((n) => n.INAlternativeAppName !== "Roger");
    c.modResults.INAlternativeAppNames = [...names, { INAlternativeAppName: "Roger", INAlternativeAppNamePronunciationHint: "Roger" }];
    return c;
  });
  config = withDangerousMod(config, [
    "ios",
    (c) => {
      const target = path.join(c.modRequest.platformProjectRoot, c.modRequest.projectName);
      for (const f of FILES) fs.copyFileSync(path.join(c.modRequest.projectRoot, "native", "siri", f.name), path.join(target, f.name));
      return c;
    },
  ]);
  return withXcodeProject(config, (c) => {
    const project = c.modResults;
    const group = c.modRequest.projectName;
    for (const f of FILES) {
      const filepath = `${group}/${f.name}`;
      if (project.hasFile(filepath)) continue;
      if (f.kind === "source") IOSConfig.XcodeUtils.addBuildSourceFileToGroup({ filepath, groupName: group, project });
      else IOSConfig.XcodeUtils.addResourceFileToGroup({ filepath, groupName: group, project, isBuildFile: true, verbose: false });
    }
    // string catalogs must be compiled (one .strings per language), not copied as they are
    const refs = project.pbxFileReferenceSection();
    for (const [key, ref] of Object.entries(refs)) {
      if (typeof ref === "object" && /\.xcstrings"?$/.test(String(ref.path ?? ""))) ref.lastKnownFileType = "text.json.xcstrings";
    }
    return c;
  });
};
