// Metro configuration for the pnpm monorepo.
// Expo's default config already detects workspaces; we make the monorepo settings explicit
// so that the TypeScript sources of packages/* (symlinked by pnpm) are watched and transformed.
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

config.watchFolders = [...new Set([...(config.watchFolders ?? []), workspaceRoot])];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];
// Symlinks (pnpm isolated node_modules) and package "exports" are resolved by Metro by default.

module.exports = config;
const stub = (f) => ({ type: "sourceFile", filePath: path.join(__dirname, "webstubs", f) });
const prev = config.resolver.resolveRequest;
config.resolver.resolveRequest = (ctx, name, platform) => {
  if (name === "expo-sqlite/kv-store") return stub("kv.js");
  if (/^(expo-widgets|@expo\/ui|react-native-maps|react-native-purchases|expo-speech-recognition|expo-dev-client)(\/|$)/.test(name)) return stub("empty.js");
  if (/^expo-file-system/.test(name)) return stub("fs.js");
  if (name === "expo-document-picker") return stub("picker.js");
  if (name === "expo-apple-authentication") return stub("apple.js");
  if (/NativeSafeAreaProvider$/.test(name)) return stub("insets.js");
  if (name === "tslib") return { type: "sourceFile", filePath: path.join(path.dirname(require.resolve("tslib", { paths: [ctx.originModulePath] })), "tslib.es6.js") };
  return (prev ?? ctx.resolveRequest)(ctx, name, platform);
};
