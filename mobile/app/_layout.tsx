import React, { useEffect, useState, useRef } from 'react';
import { View } from 'react-native';
import { Stack, useRouter, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Linking from 'expo-linking';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { ShareIntentProvider, useShareIntentContext } from 'expo-share-intent';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Newsreader_600SemiBold } from '@expo-google-fonts/newsreader/600SemiBold';
import { Newsreader_700Bold } from '@expo-google-fonts/newsreader/700Bold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { JetBrainsMono_400Regular } from '@expo-google-fonts/jetbrains-mono/400Regular';
import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono/500Medium';
import { JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono/700Bold';
import { ThemeProvider, useTheme } from '@/theme/ThemeContext';
import { I18nProvider } from '@/i18n/I18nContext';
import { AppStateProvider, useAppState } from '@/context/AppStateContext';
import { DownloadProvider } from '@/context/DownloadContext';
import { extractFirstUrl, lookupPlatform } from '@/lib/platformRegistry';
import { OxiSplash } from '@/components/OxiSplash';

SplashScreen.preventAutoHideAsync().catch(() => {});

const IS_EXPO_GO = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

function extractUrlFromDeepLink(rawUrl: string | null): string | null {
  if (!rawUrl || rawUrl.includes('dataUrl=')) return null;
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

function RootNavigator({ fontsLoaded }: { fontsLoaded: boolean }) {
  const { isDark, colors } = useTheme();
  const { queueExternalUrl } = useAppState();
  const router = useRouter();
  const pathname = usePathname();
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();

  const [showAnimatedSplash, setShowAnimatedSplash] = useState(true);
  const lastHandledShareRef = useRef<string | null>(null);

  // Hide static OS splash immediately once fonts load and display animated Oxi eye-scan splash briefly
  useEffect(() => {
    if (!fontsLoaded) return;
    SplashScreen.hideAsync().catch(() => {});
    const timer = setTimeout(() => {
      setShowAnimatedSplash(false);
    }, 850);
    return () => clearTimeout(timer);
  }, [fontsLoaded]);

  // 1. Native Share Sheet (Android SEND intent / iOS Share Extension — handles Cold & Warm Start!)
  useEffect(() => {
    if (!hasShareIntent || !fontsLoaded) return;
    const rawShared = shareIntent.webUrl || shareIntent.text || '';
    const extracted = extractFirstUrl(rawShared);

    if (extracted && extracted !== lastHandledShareRef.current) {
      lastHandledShareRef.current = extracted;
      queueExternalUrl(extracted);
      setShowAnimatedSplash(false);
      if (pathname !== '/' && pathname !== '/index') {
        if (router.canDismiss()) {
          router.dismissAll();
        } else {
          router.replace('/');
        }
      }
      // Reset after navigation & state commit so Cold Start never drops the URL
      setTimeout(() => {
        resetShareIntent();
        lastHandledShareRef.current = null;
      }, 450);
    } else if (!extracted) {
      resetShareIntent();
    }
  }, [hasShareIntent, shareIntent, fontsLoaded, pathname, queueExternalUrl, resetShareIntent, router]);

  // 2. Custom URL Scheme Deep Links (oxiv://extract?url=...)
  useEffect(() => {
    if (!fontsLoaded) return;

    Linking.getInitialURL()
      .then((initial) => {
        const extracted = extractUrlFromDeepLink(initial);
        if (extracted) {
          queueExternalUrl(extracted);
          setShowAnimatedSplash(false);
          if (pathname !== '/' && pathname !== '/index') {
            if (router.canDismiss()) {
              router.dismissAll();
            } else {
              router.replace('/');
            }
          }
        }
      })
      .catch(() => {});

    const sub = Linking.addEventListener('url', ({ url }) => {
      const extracted = extractUrlFromDeepLink(url);
      if (extracted) {
        queueExternalUrl(extracted);
        if (pathname !== '/' && pathname !== '/index') {
          if (router.canDismiss()) {
            router.dismissAll();
          } else {
            router.replace('/');
          }
        }
      }
    });

    return () => sub.remove();
  }, [fontsLoaded, pathname, queueExternalUrl, router]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {fontsLoaded ? (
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
      ) : null}

      {/* Animated Oxi Eye-Scan Splash matching web OxiHeroLoader */}
      <OxiSplash visible={!fontsLoaded || showAnimatedSplash} />
    </View>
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

  return (
    <ShareIntentProvider
      options={{
        disabled: IS_EXPO_GO,
        resetOnBackground: false,
        scheme: 'oxiv',
      }}
    >
      <SafeAreaProvider>
        <ThemeProvider>
          <I18nProvider>
            <AppStateProvider>
              <DownloadProvider>
                <RootNavigator fontsLoaded={fontsLoaded} />
              </DownloadProvider>
            </AppStateProvider>
          </I18nProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </ShareIntentProvider>
  );
}
