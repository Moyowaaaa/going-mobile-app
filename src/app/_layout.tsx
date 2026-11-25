import "../../global.css";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
import { SessionProvider, useSession } from "@/context/session";
import { QueryProvider } from "@/lib/query/provider";
import { useFonts } from "expo-font";
import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import { Stack } from "expo-router/stack";
import * as SplashScreen from "expo-splash-screen";
import { useColorScheme } from "nativewind";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { colorScheme } = useColorScheme();
  const [fontsLoaded, fontError] = useFonts([
    {
      fontFamily: "PlusJakartaSans",
      fontDefinitions: [
        {
          path: require("../../assets/fonts/PlusJakartaSans-Variable.ttf"),
          weight: "200 800",
        },
        {
          path: require("../../assets/fonts/PlusJakartaSans-VariableItalic.ttf"),
          weight: "200 800",
          style: "italic",
        },
      ],
    },
  ]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <QueryProvider>
      <SessionProvider>
        <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
          <AnimatedSplashOverlay />
          <RootNavigator />
        </ThemeProvider>
      </SessionProvider>
    </QueryProvider>
  );
}

function RootNavigator() {
  const { access, isHydrating } = useSession();
  const entered = access !== null;
  const signedIn = access === "signed-in";

  // Hold the navigator until the stored session has been read, so a signed-in
  // user never sees the auth screen flash on cold start.
  if (isHydrating) {
    return null;
  }

  return (
    // NOTE: `statusBarStyle` is deliberately not set here. In Expo Go it has no
    // effect (the app's Info.plist locks status bar control) and logs an error
    // on every navigation. Re-add `screenOptions={{ statusBarStyle: ... }}`
    // once the app runs as a dev build, where the setting actually applies.
    <Stack>
      <Stack.Protected guard={entered} redirectTo="/auth">
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="notifications" options={{ headerShown: false }} />
        <Stack.Screen name="orders/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="events/[slug]" options={{ headerShown: false }} />
        <Stack.Protected
          guard={signedIn}
          redirectTo={{ pathname: "/auth", params: { next: "/checkout" } }}
        >
          <Stack.Screen name="checkout" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected
          guard={signedIn}
          redirectTo={{ pathname: "/auth", params: { next: "/events/create" } }}
        >
          <Stack.Screen name="events/create" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack.Protected>
      <Stack.Screen name="auth" options={{ headerShown: false }} />
    </Stack>
  );
}
