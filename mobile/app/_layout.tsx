import { Rubik_400Regular } from "@expo-google-fonts/rubik/400Regular";
import { Rubik_500Medium } from "@expo-google-fonts/rubik/500Medium";
import { Rubik_600SemiBold } from "@expo-google-fonts/rubik/600SemiBold";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { NavigationBar } from "expo-navigation-bar";
import { useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { setBackgroundColorAsync } from "expo-system-ui";
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { consentMessages } from "@/features/consent/messages";
import { chatMessages } from "@/features/messages/messages";
import { locationMessages } from "@/features/locations/messages";
import { AppStateProvider, useApp } from "~/app-state";
import { hasConsent, useRefreshOnReturn } from "~/data";
import { lockedOptions, photosOptions, screenOptions, Stack } from "~/stack";
import { strings } from "~/strings";
import { useTheme } from "~/theme";
import { Toaster } from "~/toast";
import { Offline } from "~/ui";

void SplashScreen.preventAutoHideAsync();

const queries = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, retry: 1 } },
});

export default function RootLayout() {
  const [stateReady, setStateReady] = useState(false);
  const [fontsLoaded, fontsFailed] = useFonts({
    Rubik_400Regular,
    Rubik_500Medium,
    Rubik_600SemiBold,
  });
  const onReady = useCallback(() => setStateReady(true), []);
  const ready = stateReady && (fontsLoaded || Boolean(fontsFailed));
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queries}>
          <AppStateProvider onReady={onReady}>
            {ready && <Screens />}
          </AppStateProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function Screens() {
  const { colors, dark } = useTheme();
  const { locale, site, retry } = useApp();
  const t = strings[locale];
  useEffect(() => {
    void setBackgroundColorAsync(colors.background);
  }, [colors.background]);
  useRefreshOnReturn();
  if (!site)
    return (
      <View style={{ backgroundColor: colors.background, flex: 1 }}>
        <StatusBar style={dark ? "light" : "dark"} />
        <NavigationBar style={dark ? "light" : "dark"} />
        <Offline onRetry={retry} />
      </View>
    );
  return (
    <>
      <StatusBar style={dark ? "light" : "dark"} />
      <NavigationBar style={dark ? "light" : "dark"} />
      <ConsentGate />
      <Stack screenOptions={screenOptions(colors)}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="city"
          options={{ title: locationMessages[locale].cityOrRegion }}
        />
        <Stack.Screen name="services" options={{ title: t.allServices }} />
        <Stack.Screen
          name="messages/new"
          options={{ title: chatMessages[locale].new }}
        />
        <Stack.Screen
          name="consent"
          options={{ ...lockedOptions, title: consentMessages[locale].title }}
        />
        <Stack.Screen name="photos" options={photosOptions} />
      </Stack>
      <Toaster />
    </>
  );
}

/** An account that has not accepted the current terms does it before going on. */
function ConsentGate() {
  const { site, session } = useApp();
  const router = useRouter();
  const [section] = useSegments() as string[];
  const user = session?.user.id;
  // The documents can be read before the answer.
  const signingIn = ["login", "consent", "legal"].includes(section);
  useEffect(() => {
    if (!site || !user || signingIn) return;
    let active = true;
    void hasConsent(site.client, user, site.config.consentVersion).then(
      (accepted) => {
        if (active && !accepted) router.push("/consent");
      },
    );
    return () => {
      active = false;
    };
  }, [site, user, signingIn, router]);
  return null;
}
