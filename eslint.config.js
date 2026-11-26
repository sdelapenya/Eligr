// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    // These resolver-dependent import-plugin rules can block indefinitely on
    // Expo aliases in this Windows workspace. TypeScript remains the source
    // of truth for module resolution, while non-resolver import checks stay on.
    rules: {
      "import/namespace": "off",
      "import/no-duplicates": "off",
      "import/no-unresolved": "off",
      "import/named": "off",
    },
    ignores: ["dist/*"],
  }
]);
