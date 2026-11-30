// "Hey Siri, ask Roger": adds the App Intent (Swift) to the iPhone app's own target with its phrases and texts in
// four languages (one <lang>.lproj/AppShortcuts.strings and Localizable.strings per language: string catalogs need
// iOS 17, the app supports 16.4), and declares "Roger" as an alternative name of the app so Siri understands it.
const fs = require("fs");
const path = require("path");
const { IOSConfig, withDangerousMod, withInfoPlist, withXcodeProject } = require("expo/config-plugins");

const SRC = (root) => path.join(root, "native", "siri");
const SWIFT = "AskRogerIntent.swift";

/** "key" = "value"; lines of a .strings file. */
const strings = (map) => Object.entries(map).map(([k, v]) => `"${k.replace(/"/g, '\\"')}" = "${String(v).replace(/"/g, '\\"')}";`).join("\n") + "\n";

module.exports = function withRogerSiri(config) {
  config = withInfoPlist(config, (c) => {
    const names = (c.modResults.INAlternativeAppNames ?? []).filter((n) => n.INAlternativeAppName !== "Roger");
    c.modResults.INAlternativeAppNames = [...names, { INAlternativeAppName: "Roger", INAlternativeAppNamePronunciationHint: "Roger" }];
    return c;
  });
  config = withDangerousMod(config, [
    "ios",
    (c) => {
      fs.copyFileSync(path.join(SRC(c.modRequest.projectRoot), SWIFT), path.join(c.modRequest.platformProjectRoot, c.modRequest.projectName, SWIFT));
      return c;
    },
  ]);
  return withXcodeProject(config, (c) => {
    const project = c.modResults;
    const name = c.modRequest.projectName;
    const swift = `${name}/${SWIFT}`;
    if (!project.hasFile(swift)) IOSConfig.XcodeUtils.addBuildSourceFileToGroup({ filepath: swift, groupName: name, project });
    // texts.json: { "AppShortcuts": { "fr": { phrase: translation } }, "Localizable": { … } }
    const texts = JSON.parse(fs.readFileSync(path.join(SRC(c.modRequest.projectRoot), "texts.json"), "utf8"));
    const supporting = path.join(c.modRequest.platformProjectRoot, name, "Supporting");
    for (const [table, byLang] of Object.entries(texts)) {
      for (const [lang, map] of Object.entries(byLang)) {
        const dir = path.join(supporting, `${lang}.lproj`);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, `${table}.strings`), strings(map));
        const groupName = `${name}/Supporting/${lang}.lproj`;
        const group = IOSConfig.XcodeUtils.ensureGroupRecursively(project, groupName);
        if (!group?.children.some(({ comment }) => comment === `${table}.strings`)) {
          IOSConfig.XcodeUtils.addResourceFileToGroup({ filepath: path.join(`${lang}.lproj`, `${table}.strings`), groupName, project, isBuildFile: true, verbose: false });
        }
      }
    }
    return c;
  });
};
