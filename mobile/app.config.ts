import type { ExpoConfig } from "expo/config";

// EXPO_PUBLIC_SITE_URL points a test build at a local copy of the site.
const site = process.env.EXPO_PUBLIC_SITE_URL ?? "https://mesto.co.il";
const local = site.startsWith("http://");

const config: ExpoConfig = {
  name: "Mesto",
  slug: "mesto",
  scheme: "mesto",
  version: "1.1.1",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  backgroundColor: "#f3f8fc",
  android: {
    // The address of the app in Google Play; it can never change.
    package: "il.co.mesto.app",
    versionCode: 4,
    adaptiveIcon: {
      backgroundColor: "#f4f4f1",
      foregroundImage: "./assets/icon-foreground.png",
      monochromeImage: "./assets/icon-foreground.png",
    },
    // Sign-in stays on this phone, out of cloud backups.
    allowBackup: false,
    softwareKeyboardLayoutMode: "resize",
    blockedPermissions: [
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
      "android.permission.RECORD_AUDIO",
    ],
    intentFilters: [
      {
        action: "VIEW",
        autoVerify: true,
        category: ["BROWSABLE", "DEFAULT"],
        data: ["/p/", "/ru/p/", "/he/p/"].map((pathPrefix) => ({
          scheme: "https",
          host: "mesto.co.il",
          pathPrefix,
        })),
      },
    ],
  },
  ios: { bundleIdentifier: "il.co.mesto.app", supportsTablet: false },
  web: { bundler: "metro", output: "single" },
  extra: { supportsRTL: true },
  plugins: [
    "expo-router",
    "expo-image",
    "expo-video",
    "expo-web-browser",
    "expo-font",
    [
      "expo-image-picker",
      {
        cameraPermission: false,
        microphonePermission: false,
        photosPermission: "Выберите фото для своей страницы.",
      },
    ],
    ["expo-localization", { supportsRTL: true }],
    [
      "expo-splash-screen",
      {
        image: "./assets/splash.png",
        imageWidth: 160,
        backgroundColor: "#f4f4f1",
        dark: { image: "./assets/splash-dark.png", backgroundColor: "#1c1c1c" },
      },
    ],
    [
      "expo-build-properties",
      { android: { usesCleartextTraffic: local, minSdkVersion: 26 } },
    ],
  ],
  experiments: { typedRoutes: false },
};

export default config;
