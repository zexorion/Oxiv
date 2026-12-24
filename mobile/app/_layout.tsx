import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Linking from 'expo-linking';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  useFonts,
  Newsreader_600SemiBold,
  Newsreader_700Bold,
} from '@expo-google-fonts/newsreader';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import {
  JetBrainsMono_400Regular,
  JetBrainsMono_500Medium,
  JetBrainsMono_700Bold,
} from '@expo-google-fonts/jetbrains-mono';
import { ThemeProvider, useTheme } from '@/theme/ThemeContext';
import { I18nProvider } from '@/i18n/I18nContext';
import { AppStateProvider, useAppState } from '@/context/AppStateContext';
import { extractFirstUrl, lookupPlatform } from '@/lib/platformRegistry';

SplashScreen.preventAutoHideAsync().catch(() => {});

function extractUrlFromDeepLink(rawUrl: string | null): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = Linking.parse(rawUrl);
    const paramUrl = parsed.queryParams?.url;
    if (typeof paramUrl === 'string' && paramUrl.trim()) {
      return extractFirstUrl(paramUrl);
    }
    const candidate = extractFirstUrl(rawUrl);
    const lookup = lookupPlatform(candidate);
    if (lookup.status === 'live') {
      return candidate;
    }
  } catch {}
  return null;
}

function RootNavigator() {
  const { isDark, colors } = useTheme();
  const { queueExternalUrl } = useAppState();

  useEffect(() => {
    Linking.getInitialURL()
      .then((initial) => {
        const extracted = extractUrlFromDeepLink(initial);
        if (extracted) queueExternalUrl(extracted);
      })
      .catch(() => {});

    const sub = Linking.addEventListener('url', ({ url }) => {
      const extracted = extractUrlFromDeepLink(url);
      if (extracted) queueExternalUrl(extracted);
    });

    return () => sub.remove();
  }, [queueExternalUrl]);

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          contentStyle: { backgroundColor: colors.canvas },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="recents" />
        <Stack.Screen name="about" />
        <Stack.Screen name="support" />
        <Stack.Screen name="settings" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Newsreader_600SemiBold,
    Newsreader_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
    JetBrainsMono_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <I18nProvider>
          <AppStateProvider>
            <RootNavigator />
          </AppStateProvider>
        </I18nProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
