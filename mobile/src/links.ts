import { Linking, Share } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { SITE, siteUrl } from "./site";

/** A page that the app does not draw itself. */
export const openSite = (path: string) =>
  void WebBrowser.openBrowserAsync(siteUrl(path)).catch(() => undefined);
export const openLink = (url: string) =>
  void Linking.openURL(url).catch(() => undefined);

export function shareMaster(slug: string, name: string) {
  const url = `${SITE}/p/${slug}`;
  void Share.share({ title: `${name} | Mesto`, message: url }).catch(
    () => undefined,
  );
}

export const shareLink = (url: string) =>
  void Share.share({ message: url }).catch(() => undefined);
