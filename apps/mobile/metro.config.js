const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const path = require("node:path");
const config = getDefaultConfig(__dirname);

// NativeWind's Babel preset imports this runtime from app files. Resolve its own
// dependency explicitly: pnpm does not expose transitive packages at the app root.
const nativeWindDirectory = path.dirname(require.resolve("nativewind/package.json"));
const interopDirectory = path.dirname(
  require.resolve("react-native-css-interop/package.json", {
    paths: [nativeWindDirectory],
  }),
);
config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  "react-native-css-interop": interopDirectory,
};

module.exports = withNativeWind(config, { input: "./src/global.css" });
