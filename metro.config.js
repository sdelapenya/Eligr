const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Metro only needs the JavaScript app and its assets. Keeping generated Android
// output, exports and project documentation out of its file map avoids very slow
// cold starts on this Windows workspace.
const projectRootPattern = __dirname.replace(/[\\/]/g, "[\\\\/]");
const ignoredProjectFolders = [
  ".expo",
  ".expo-export-test",
  ".expo-export-test-current",
  ".git",
  ".gradle",
  ".gradle-local",
  ".maestro",
  "android",
  "dist",
  "docs",
  "node_modules\\.eligr-repair-[^\\\\/]+",
  "parked",
].join("|");
const ignoredProjectFiles = new RegExp(`^${projectRootPattern}[\\\\/](?:${ignoredProjectFolders})[\\\\/]`);

config.resolver.blockList = [config.resolver.blockList, ignoredProjectFiles].flat().filter(Boolean);

module.exports = config;
