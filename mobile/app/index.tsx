import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  AppState,
  Keyboard,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform as RNPlatform,
  GestureResponderEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, usePathname } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import {
  Clipboard as ClipboardIcon,
  X,
  CornerDownLeft,
  History,
  ArrowRight,
  Sparkles,
} from 'lucide-react-native';
import {
  ExtractionError,
  ExtractionStatus,
  MediaResult,
  Platform,
  StreamStepState,
} from '@/types';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n/I18nContext';
import { useAppState, sanitizePlatform } from '@/context/AppStateContext';
import { FONTS } from '@/theme/tokens';
import {
  detectPlatform,
  extractFirstUrl,
  getPlatformDisplayName,
  lookupPlatform,
} from '@/lib/platformRegistry';
import { extractMediaFromApi } from '@/api/oxivClient';
import { Navbar } from '@/components/Navbar';
import { UpdateBanner } from '@/components/UpdateBanner';
import { Oxi, TouchPoint } from '@/components/Oxi';
import { PlatformBadges } from '@/components/PlatformBadges';
import { TerminalStream } from '@/components/TerminalStream';
import { DiagnosticCard } from '@/components/DiagnosticCard';
import { MediaPreview } from '@/components/MediaPreview';

export default function DownloaderScreen() {
  const { colors } = useTheme();
  const { t, isRTL } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const isHomeFocused = pathname === '/' || pathname === '/index';
  const {
    settings,
    recents,
    addRecent,
    pendingRequest,
    consumePendingUrl,
    triggerHaptic,
  } = useAppState();

  const [inputUrl, setInputUrl] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [status, setStatus] = useState<ExtractionStatus>('idle');
  const [steps, setSteps] = useState<StreamStepState[]>([]);
  const [result, setResult] = useState<MediaResult | null>(null);
  const [error, setError] = useState<ExtractionError | null>(null);
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);
  const [touchPoint, setTouchPoint] = useState<TouchPoint | null>(null);

  const [clipboardSuggestion, setClipboardSuggestion] = useState<{
    url: string;
    platformName: string;
  } | null>(null);
  const lastDismissedClipboard = useRef<string | null>(null);
  const lastTouchEmitRef = useRef<number>(0);
  const activeExtractSeqRef = useRef<number>(0);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const activePlatform: Platform = detectPlatform(inputUrl);

  const handleScreenTouch = useCallback((e: GestureResponderEvent) => {
    const now = Date.now();
    if (now - lastTouchEmitRef.current < 55) return;
    lastTouchEmitRef.current = now;
    const { pageX, pageY } = e.nativeEvent;
    if (typeof pageX === 'number' && typeof pageY === 'number') {
      setTouchPoint({ x: pageX, y: pageY, ts: now });
    }
  }, []);

  const handleExtract = useCallback(
    async (overrideUrl?: string) => {
      const raw = overrideUrl ?? inputUrl;
      const cleaned = extractFirstUrl(raw);

      if (!cleaned) {
        setInlineNotice(t.hero.invalidUrl);
        triggerHaptic('error');
        return;
      }

      const seq = ++activeExtractSeqRef.current;
      Keyboard.dismiss();
      setInlineNotice(null);
      setInputUrl(cleaned);
      setClipboardSuggestion(null);
      lastDismissedClipboard.current = cleaned;
      setStatus('extracting');
      setResult(null);
      setError(null);
      triggerHaptic('light');

      const lookup = lookupPlatform(cleaned);
      const platformLabel = lookup.platform?.name || 'URL';

      setSteps([
        {
          id: 'resolve',
          label: t.terminal.resolveLabel,
          detail: t.terminal.resolveDetail(platformLabel),
          status: 'done',
          latencyMs: 4,
        },
        {
          id: 'fetch',
          label: t.terminal.fetchLabel,
          detail: t.terminal.fetchDetail,
          status: 'active',
        },
        {
          id: 'ready',
          label: t.terminal.readyLabel,
          detail: '...',
          status: 'pending',
        },
      ]);

      const { response, latencyMs } = await extractMediaFromApi(
        cleaned,
        settings.apiBaseUrl
      );

      // Ignore stale responses if a newer extraction was started
      if (seq !== activeExtractSeqRef.current) return;

      if (response.success) {
        const media = response.data;
        const streamCount = media.items?.length || media.formats.length;

        setSteps([
          {
            id: 'resolve',
            label: t.terminal.resolveLabel,
            detail: t.terminal.resolveDetail(
              getPlatformDisplayName(sanitizePlatform(media.platform))
            ),
            status: 'done',
            latencyMs: 4,
          },
          {
            id: 'fetch',
            label: t.terminal.fetchLabel,
            detail: t.terminal.fetchDetail,
            status: 'done',
            latencyMs,
          },
          {
            id: 'ready',
            label: t.terminal.readyLabel,
            detail: t.terminal.readyDetail(streamCount),
            status: 'done',
          },
        ]);

        setResult(media);
        setStatus('success');
        triggerHaptic('success');

        addRecent({
          url: cleaned,
          title: media.title || media.author.name || cleaned,
          platform: sanitizePlatform(media.platform),
          thumbnail: media.thumbnail,
        });

        setTimeout(() => {
          scrollRef.current?.scrollTo({ y: 420, animated: true });
        }, 200);
      } else {
        setSteps([
          {
            id: 'resolve',
            label: t.terminal.resolveLabel,
            detail: t.terminal.resolveDetail(platformLabel),
            status: 'done',
            latencyMs: 4,
          },
          {
            id: 'fetch',
            label: t.terminal.fetchLabel,
            detail: t.terminal.errorDetail,
            status: 'error',
            latencyMs,
          },
        ]);
        setError(response.error);
        setStatus('error');
        triggerHaptic('error');
      }
    },
    [inputUrl, settings.apiBaseUrl, t, addRecent, triggerHaptic]
  );

  // Consume external URLs from Recents or Native Share Sheet / Deep Links only when home is active
  useEffect(() => {
    if (isHomeFocused && pendingRequest) {
      const { url, id } = pendingRequest;
      consumePendingUrl(id);
      handleExtract(url);
    }
  }, [isHomeFocused, pendingRequest, consumePendingUrl, handleExtract]);

  // Smart Clipboard watcher on mount and foreground
  const checkClipboard = useCallback(async () => {
    if (!settings.autoDetectClipboard || status === 'extracting') return;
    try {
      const hasStr = await Clipboard.hasStringAsync();
      if (!hasStr) return;
      const content = await Clipboard.getStringAsync();
      const candidate = extractFirstUrl(content);
      if (!candidate || candidate === lastDismissedClipboard.current || candidate === inputUrl) {
        return;
      }
      const lookup = lookupPlatform(candidate);
      if (lookup.status === 'live' && lookup.platform) {
        setClipboardSuggestion({
          url: candidate,
          platformName: lookup.platform.name,
        });
      }
    } catch {}
  }, [settings.autoDetectClipboard, status, inputUrl]);

  useEffect(() => {
    checkClipboard();
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        checkClipboard();
      }
    });
    return () => sub.remove();
  }, [checkClipboard]);

  const handlePaste = async () => {
    triggerHaptic('light');
    try {
      const clip = await Clipboard.getStringAsync();
      const cleaned = extractFirstUrl(clip);
      if (cleaned) {
        setInputUrl(cleaned);
        setInlineNotice(null);
        setClipboardSuggestion(null);
        const plat = detectPlatform(cleaned);
        if (plat !== 'unknown') {
          handleExtract(cleaned);
        }
      }
    } catch {}
  };

  const handleReset = () => {
    triggerHaptic('light');
    setInputUrl('');
    setStatus('idle');
    setSteps([]);
    setResult(null);
    setError(null);
    setInlineNotice(null);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const isIdleEmpty = status === 'idle' && steps.length === 0;

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.safe, { backgroundColor: colors.canvas }]}
      onTouchStart={handleScreenTouch}
      onTouchMove={handleScreenTouch}
    >
      {/* Exact Web Mobile Navbar with Slide-Down Drawer */}
      <Navbar />

      {/* Non-intrusive GitHub Release Update Strip */}
      <UpdateBanner />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={RNPlatform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[
            styles.scrollContent,
            isIdleEmpty && styles.scrollContentCentered,
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Smart Clipboard Pill */}
          {clipboardSuggestion && status === 'idle' && (
            <View
              style={[
                styles.clipboardBanner,
                {
                  backgroundColor: colors.surfaceCard,
                  borderColor: colors.hairlineStrong,
                  flexDirection: isRTL ? 'row-reverse' : 'row',
                },
              ]}
            >
              <Sparkles size={13} color={colors.ink} />
              <Text
                numberOfLines={1}
                style={[
                  styles.clipboardText,
                  { color: colors.ink, textAlign: isRTL ? 'right' : 'left' },
                ]}
              >
                {t.hero.clipboardDetected(clipboardSuggestion.platformName)}
              </Text>
              <Pressable
                onPress={() => handleExtract(clipboardSuggestion.url)}
                style={[
                  styles.clipboardActionBtn,
                  { backgroundColor: colors.btnPrimaryBg },
                ]}
              >
                <Text style={[styles.clipboardActionText, { color: colors.btnPrimaryFg }]}>
                  {t.hero.clipboardAction}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  lastDismissedClipboard.current = clipboardSuggestion.url;
                  setClipboardSuggestion(null);
                }}
                hitSlop={8}
              >
                <X size={14} color={colors.muted} />
              </Pressable>
            </View>
          )}

          {/* Hero Composition — Oxi NEVER shrinks on success (matches web 1:1!) */}
          <View style={styles.heroWrap}>
            <View style={styles.mascotWrap}>
              <Oxi
                status={status}
                size={118}
                isFocused={isFocused}
                touchPoint={touchPoint}
                onPress={() => triggerHaptic('light')}
              />
            </View>

            <Text style={[styles.heroTitle, { color: colors.ink }]}>
              {t.hero.title}
            </Text>

            {/* Single-Row Sleek Input Bar */}
            <View
              style={[
                styles.inputBar,
                {
                  backgroundColor: colors.surfaceCard,
                  borderColor: isFocused ? colors.hairlineStrong : colors.hairline,
                  flexDirection: isRTL ? 'row-reverse' : 'row',
                },
              ]}
            >
              <TextInput
                value={inputUrl}
                onChangeText={(txt) => {
                  setInputUrl(txt);
                  if (inlineNotice) setInlineNotice(null);
                }}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
                onSubmitEditing={() => handleExtract()}
                placeholder={t.hero.placeholder}
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                returnKeyType="go"
                editable={status !== 'extracting'}
                style={[
                  styles.textInput,
                  {
                    color: colors.ink,
                    textAlign: isRTL ? 'right' : 'left',
                  },
                ]}
              />

              {inputUrl.length > 0 ? (
                <Pressable
                  onPress={handleReset}
                  disabled={status === 'extracting'}
                  accessibilityLabel="Clear input"
                  style={({ pressed }) => [
                    styles.squareGhostBtn,
                    {
                      backgroundColor: pressed ? colors.surfaceElevated : 'transparent',
                    },
                  ]}
                >
                  <X size={17} color={colors.muted} />
                </Pressable>
              ) : (
                <Pressable
                  onPress={handlePaste}
                  disabled={status === 'extracting'}
                  accessibilityLabel="Paste link"
                  style={({ pressed }) => [
                    styles.squarePasteBtn,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: colors.hairline,
                      opacity: pressed ? 0.75 : 1,
                    },
                  ]}
                >
                  <ClipboardIcon size={16} color={colors.muted} />
                </Pressable>
              )}

              <Pressable
                onPress={() => handleExtract()}
                disabled={status === 'extracting' || !inputUrl.trim()}
                accessibilityLabel="Extract media"
                style={({ pressed }) => [
                  styles.squareExtractBtn,
                  {
                    backgroundColor: colors.btnPrimaryBg,
                    opacity:
                      status === 'extracting' || !inputUrl.trim()
                        ? 0.42
                        : pressed
                          ? 0.85
                          : 1,
                  },
                ]}
              >
                {status === 'extracting' ? (
                  <ActivityIndicator size="small" color={colors.btnPrimaryFg} />
                ) : (
                  <CornerDownLeft size={16} color={colors.btnPrimaryFg} />
                )}
              </Pressable>
            </View>

            {inlineNotice ? (
              <Text style={[styles.inlineNotice, { color: colors.muted }]}>
                ⚠ {inlineNotice}
              </Text>
            ) : null}

            {/* 2-Row Platform Pills */}
            <PlatformBadges activePlatform={activePlatform} />

            {/* Quick Recent Extractions Pill */}
            {status === 'idle' && recents.length > 0 && (
              <Pressable
                onPress={() => {
                  triggerHaptic('light');
                  router.push('/recents');
                }}
                style={({ pressed }) => [
                  styles.recentsPill,
                  {
                    backgroundColor: colors.canvas,
                    borderColor: colors.hairline,
                    opacity: pressed ? 0.75 : 1,
                    flexDirection: isRTL ? 'row-reverse' : 'row',
                  },
                ]}
              >
                <History size={14} color={colors.muted} />
                <Text style={[styles.recentsPillText, { color: colors.muted }]}>
                  {t.hero.recentExtractionsPill(recents.length)}
                </Text>
                <ArrowRight
                  size={13}
                  color={colors.muted}
                  style={isRTL ? { transform: [{ rotate: '180deg' }] } : undefined}
                />
              </Pressable>
            )}
          </View>

          {/* Live Telemetry Terminal */}
          {steps.length > 0 && status !== 'success' && (
            <TerminalStream steps={steps} url={inputUrl} />
          )}

          {/* Diagnostic Error Card */}
          {status === 'error' && error && (
            <DiagnosticCard
              error={error}
              onRetry={() => handleExtract()}
              onReset={handleReset}
            />
          )}

          {/* Media Preview & Native Gallery Download */}
          {status === 'success' && result && (
            <MediaPreview media={result} onNewExtract={handleReset} />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 22,
    paddingBottom: 42,
  },
  scrollContentCentered: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingTop: 12,
    paddingBottom: 48,
  },
  clipboardBanner: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    marginBottom: 18,
  },
  clipboardText: {
    flex: 1,
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  clipboardActionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  clipboardActionText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 11,
  },
  heroWrap: {
    width: '100%',
    alignItems: 'center',
  },
  mascotWrap: {
    marginBottom: 22,
  },
  heroTitle: {
    fontFamily: FONTS.display,
    fontSize: 47,
    lineHeight: 52,
    textAlign: 'center',
    letterSpacing: -1.1,
    marginBottom: 32,
  },
  inputBar: {
    width: '100%',
    borderRadius: 12,
    borderWidth: 1,
    padding: 7,
    alignItems: 'center',
    gap: 7,
  },
  textInput: {
    flex: 1,
    fontFamily: FONTS.mono,
    fontSize: 13,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  squareGhostBtn: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  squarePasteBtn: {
    width: 38,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  squareExtractBtn: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineNotice: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    textAlign: 'center',
    marginTop: 10,
  },
  recentsPill: {
    marginTop: 20,
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  recentsPillText: {
    fontFamily: FONTS.mono,
    fontSize: 12,
  },
});
