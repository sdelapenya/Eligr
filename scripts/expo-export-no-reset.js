// React Native's Gradle task injects --reset-cache into every embedded bundle.
// On this Windows workspace that rebuild can stall Metro indefinitely. Keep the
// official Expo CLI and all other arguments, but reuse the normal Metro cache.
process.argv = process.argv.filter((argument) => argument !== "--reset-cache");

require(require.resolve("@expo/cli", { paths: [require.resolve("expo/package.json")] }));
