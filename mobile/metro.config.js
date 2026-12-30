/* eslint-disable @typescript-eslint/no-require-imports */
const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const site = path.resolve(__dirname, "../src");
const config = getDefaultConfig(__dirname);

// Texts, palettes, schemas and formatting come straight from the site's code
// ("@/..." is ../src), so the app and the site always say the same thing.
config.watchFolders = [...(config.watchFolders ?? []), site];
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
  return next(context, name, platform);
};

module.exports = config;
