/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("node:fs");
const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const site = path.resolve(__dirname, "../src");
const config = getDefaultConfig(__dirname);

// Texts, palettes, schemas and formatting come straight from the site's code
// ("@/..." is ../src), so the app and the site always say the same thing.
config.watchFolders = [...(config.watchFolders ?? []), site];
// What the navigator asks of a swipe is replaced: see src/swipe-start.ts.
const swipeStart = path.join(
  path.dirname(require.resolve("expo-router/package.json")),
  "build/react-navigation/stack/utils/gestureActivationCriteria.js",
);
if (!fs.existsSync(swipeStart))
  throw new Error(`The swipe back needs another look: no ${swipeStart}`);
const resolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, name, platform) => {
  const next = resolve ?? context.resolveRequest;
  // The site's files must use the packages installed for the app.
  if (context.originModulePath.startsWith(site) && !/^[.@]\/?/.test(name))
    return next(
      { ...context, originModulePath: path.join(__dirname, "index.js") },
      name,
      platform,
    );
  const found = next(context, name, platform);
  return found.filePath === swipeStart
    ? { ...found, filePath: path.join(__dirname, "src/swipe-start.ts") }
    : found;
};

module.exports = config;
