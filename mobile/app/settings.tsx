import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Switch,
  TextInput,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import {
  Sun,
  Moon,
  Languages,
  HardDrive,
  Smartphone,
  Server,
  Trash2,
  Check,
  RotateCcw,
  ArrowUpCircle,
  ExternalLink,
  RefreshCw,
} from 'lucide-react-native';
import {
  GITHUB_RELEASES_PAGE_URL,
  getInstalledAppVersion,
} from '@/services/updateService';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n/I18nContext';
import { useAppState } from '@/context/AppStateContext';
import { FONTS } from '@/theme/tokens';
import { Navbar } from '@/components/Navbar';

/**
 * Exact native counterpart to Oxiv web SettingsContent.tsx + native mobile toggles.
 */
export default function SettingsScreen() {
  const { colors, theme, setTheme } = useTheme();
  const { t, locale, setLocale, isRTL } = useI18n();
  const {
    settings,
    updateSettings,
    resetApiBaseUrl,
    clearRecents,
    recents,
    triggerHaptic,
    availableUpdate,
    checkUpdates,
  } = useAppState();

  const [endpointDraft, setEndpointDraft] = useState(settings.apiBaseUrl);
  const [endpointSaved, setEndpointSaved] = useState(false);
  const [historyCleared, setHistoryCleared] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateCheckStatus, setUpdateCheckStatus] = useState<
    'idle' | 'up-to-date' | 'available' | 'failed'
  >('idle');
  const installedVersion = getInstalledAppVersion();

  const handleCheckUpdates = async () => {
    triggerHaptic('light');
    setCheckingUpdate(true);
    setUpdateCheckStatus('idle');
    const info = await checkUpdates(true);
    setCheckingUpdate(false);
    if (!info) {
      setUpdateCheckStatus('failed');
      return;
    }
    if (info.hasUpdate) {
      triggerHaptic('success');
      setUpdateCheckStatus('available');
    } else {
      triggerHaptic('light');
      setUpdateCheckStatus('up-to-date');
    }
  };

  const handleOpenReleases = () => {
    triggerHaptic('light');
    const url = availableUpdate?.releaseUrl || GITHUB_RELEASES_PAGE_URL;
    Linking.openURL(url).catch(() => {});
  };

  useEffect(() => {
    setEndpointDraft(settings.apiBaseUrl);
  }, [settings.apiBaseUrl]);

  const handleSaveEndpoint = () => {
    triggerHaptic('success');
    updateSettings({ apiBaseUrl: endpointDraft.trim() || 'https://oxivdl.vercel.app' });
    setEndpointSaved(true);
    setTimeout(() => setEndpointSaved(false), 1800);
  };

  const handleClearHistory = () => {
    triggerHaptic('medium');
    clearRecents();
    setHistoryCleared(true);
    setTimeout(() => setHistoryCleared(false), 2200);
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.safe, { backgroundColor: colors.canvas }]}
    >
      <Navbar />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Page Header */}
        <View
          style={[
            styles.pageHeader,
            {
              borderBottomColor: colors.hairline,
              alignItems: isRTL ? 'flex-end' : 'flex-start',
            },
          ]}
        >
          <Text style={[styles.title, { color: colors.ink }]}>{t.settings.title}</Text>
          <Text
            style={[
              styles.subtitle,
              { color: colors.body, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t.settings.subtitle}
          </Text>
        </View>

        {/* SECTION 1: APPEARANCE & LANGUAGE (Exact web 2-card square button grid) */}
        <View style={styles.section}>
          <View
            style={[
              styles.sectionHeadRow,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <Sun size={18} color={colors.muted} />
            <Text style={[styles.sectionTitle, { color: colors.ink }]}>
              {t.settings.appearanceTitle}
            </Text>
          </View>
          <Text
            style={[
              styles.sectionDesc,
              { color: colors.muted, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t.settings.appearanceDesc}
          </Text>

          {/* Theme Card */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surfaceCard, borderColor: colors.hairline },
            ]}
          >
            <View
              style={[
                styles.cardHeaderRow,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <Text style={[styles.cardLabel, { color: colors.ink }]}>
                {t.settings.themeLabel.toUpperCase()}
              </Text>
              <Text style={[styles.cardValue, { color: colors.muted }]}>
                {theme === 'dark' ? t.settings.themeDark : t.settings.themeLight}
              </Text>
            </View>

            <View style={styles.squareGrid}>
              <Pressable
                onPress={() => {
                  triggerHaptic('light');
                  setTheme('dark');
                }}
                style={[
                  styles.squareOption,
                  theme === 'dark'
                    ? { backgroundColor: colors.ink, borderColor: colors.ink }
                    : { backgroundColor: colors.surfaceElevated, borderColor: colors.hairline },
                ]}
              >
                <Moon size={16} color={theme === 'dark' ? colors.canvas : colors.body} />
                <Text
                  style={[
                    styles.squareOptionText,
                    { color: theme === 'dark' ? colors.canvas : colors.body },
                  ]}
                >
                  {t.settings.themeDark}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  triggerHaptic('light');
                  setTheme('light');
                }}
                style={[
                  styles.squareOption,
                  theme === 'light'
                    ? { backgroundColor: colors.ink, borderColor: colors.ink }
                    : { backgroundColor: colors.surfaceElevated, borderColor: colors.hairline },
                ]}
              >
                <Sun size={16} color={theme === 'light' ? colors.canvas : colors.body} />
                <Text
                  style={[
                    styles.squareOptionText,
                    { color: theme === 'light' ? colors.canvas : colors.body },
                  ]}
                >
                  {t.settings.themeLight}
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Language Card */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surfaceCard, borderColor: colors.hairline },
            ]}
          >
            <View
              style={[
                styles.cardHeaderRow,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <Text style={[styles.cardLabel, { color: colors.ink }]}>
                {t.settings.languageLabel.toUpperCase()}
              </Text>
              <Text style={[styles.cardValue, { color: colors.muted }]}>
                {locale === 'en' ? t.settings.languageEn : t.settings.languageAr}
              </Text>
            </View>

            <View style={styles.squareGrid}>
              <Pressable
                onPress={() => {
                  triggerHaptic('light');
                  setLocale('en');
                }}
                style={[
                  styles.squareOption,
                  locale === 'en'
                    ? { backgroundColor: colors.ink, borderColor: colors.ink }
                    : { backgroundColor: colors.surfaceElevated, borderColor: colors.hairline },
                ]}
              >
                <Languages size={16} color={locale === 'en' ? colors.canvas : colors.body} />
                <Text
                  style={[
                    styles.squareOptionText,
                    { color: locale === 'en' ? colors.canvas : colors.body },
                  ]}
                >
                  English
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  triggerHaptic('light');
                  setLocale('ar');
                }}
                style={[
                  styles.squareOption,
                  locale === 'ar'
                    ? { backgroundColor: colors.ink, borderColor: colors.ink }
                    : { backgroundColor: colors.surfaceElevated, borderColor: colors.hairline },
                ]}
              >
                <Languages size={16} color={locale === 'ar' ? colors.canvas : colors.body} />
                <Text
                  style={[
                    styles.squareOptionText,
                    { color: locale === 'ar' ? colors.canvas : colors.body },
                  ]}
                >
                  العربية
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* SECTION 2: NATIVE MOBILE BEHAVIOR */}
        <View style={[styles.section, styles.sectionBorderTop, { borderTopColor: colors.hairline }]}>
          <View
            style={[
              styles.sectionHeadRow,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <Smartphone size={18} color={colors.muted} />
            <Text style={[styles.sectionTitle, { color: colors.ink }]}>
              {t.settings.behaviorTitle}
            </Text>
          </View>
          <Text
            style={[
              styles.sectionDesc,
              { color: colors.muted, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t.settings.behaviorDesc}
          </Text>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.surfaceCard, borderColor: colors.hairline },
            ]}
          >
            <View
              style={[
                styles.switchRow,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                <Text style={[styles.rowLabel, { color: colors.ink }]}>
                  {t.settings.clipboardLabel}
                </Text>
                <Text
                  style={[
                    styles.rowDesc,
                    { color: colors.muted, textAlign: isRTL ? 'right' : 'left' },
                  ]}
                >
                  {t.settings.clipboardDesc}
                </Text>
              </View>
              <Switch
                value={settings.autoDetectClipboard}
                onValueChange={(val) => {
                  triggerHaptic('light');
                  updateSettings({ autoDetectClipboard: val });
                }}
                trackColor={{ false: colors.hairline, true: colors.ink }}
                thumbColor={colors.canvas}
              />
            </View>

            <View style={[styles.dashedDivider, { borderBottomColor: colors.hairline }]} />

            <View
              style={[
                styles.switchRow,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                <Text style={[styles.rowLabel, { color: colors.ink }]}>
                  {t.settings.hapticsLabel}
                </Text>
                <Text
                  style={[
                    styles.rowDesc,
                    { color: colors.muted, textAlign: isRTL ? 'right' : 'left' },
                  ]}
                >
                  {t.settings.hapticsDesc}
                </Text>
              </View>
              <Switch
                value={settings.hapticsEnabled}
                onValueChange={(val) => updateSettings({ hapticsEnabled: val })}
                trackColor={{ false: colors.hairline, true: colors.ink }}
                thumbColor={colors.canvas}
              />
            </View>
          </View>
        </View>

        {/* SECTION 3: EXTRACTION SERVER */}
        <View style={[styles.section, styles.sectionBorderTop, { borderTopColor: colors.hairline }]}>
          <View
            style={[
              styles.sectionHeadRow,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <Server size={18} color={colors.muted} />
            <Text style={[styles.sectionTitle, { color: colors.ink }]}>
              {t.settings.endpointSection}
            </Text>
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.surfaceCard, borderColor: colors.hairline },
            ]}
          >
            <Text
              style={[
                styles.rowDesc,
                { color: colors.body, textAlign: isRTL ? 'right' : 'left' },
              ]}
            >
              {t.settings.endpointDesc}
            </Text>

            <TextInput
              value={endpointDraft}
              onChangeText={setEndpointDraft}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              style={[
                styles.endpointInput,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.hairline,
                  color: colors.ink,
                },
              ]}
            />

            <View style={styles.endpointActions}>
              <Pressable
                onPress={() => {
                  triggerHaptic('light');
                  resetApiBaseUrl();
                }}
                style={[
                  styles.secondaryBtn,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.hairline },
                ]}
              >
                <RotateCcw size={13} color={colors.ink} />
                <Text style={[styles.secondaryBtnText, { color: colors.ink }]}>
                  {t.settings.endpointReset}
                </Text>
              </Pressable>

              <Pressable
                onPress={handleSaveEndpoint}
                style={[styles.primaryBtn, { backgroundColor: colors.btnPrimaryBg }]}
              >
                {endpointSaved && <Check size={13} color={colors.btnPrimaryFg} />}
                <Text style={[styles.primaryBtnText, { color: colors.btnPrimaryFg }]}>
                  {endpointSaved ? t.settings.endpointSaved : t.preview.saveToGallery}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* SECTION 4: ZERO-RETENTION LOCAL STORAGE */}
        <View style={[styles.section, styles.sectionBorderTop, { borderTopColor: colors.hairline }]}>
          <View
            style={[
              styles.sectionHeadRow,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <HardDrive size={18} color={colors.muted} />
            <Text style={[styles.sectionTitle, { color: colors.ink }]}>
              {t.settings.storageTitle}
            </Text>
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.surfaceCard, borderColor: colors.hairline },
            ]}
          >
            <View
              style={[
                styles.cardHeaderRow,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <Text style={[styles.cardLabel, { color: colors.ink }]}>
                {t.settings.storageTitle}
              </Text>
              <View
                style={[
                  styles.zeroBadge,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.hairline },
                ]}
              >
                <Text style={[styles.zeroBadgeText, { color: colors.muted }]}>
                  {t.settings.zeroRetentionBadge}
                </Text>
              </View>
            </View>

            <Text
              style={[
                styles.rowDesc,
                { color: colors.body, textAlign: isRTL ? 'right' : 'left' },
              ]}
            >
              {t.settings.storageDesc}
            </Text>

            <View style={[styles.dashedDivider, { borderBottomColor: colors.hairline }]} />

            <View
              style={[
                styles.storageFooter,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <Text style={[styles.cardValue, { color: colors.muted }]}>
                {recents.length > 0
                  ? t.settings.itemsCached(recents.length)
                  : t.settings.noItemsCached}
              </Text>

              <Pressable
                onPress={handleClearHistory}
                disabled={historyCleared || recents.length === 0}
                style={[
                  styles.clearHistoryBtn,
                  {
                    backgroundColor: historyCleared
                      ? colors.successBg
                      : colors.surfaceElevated,
                    borderColor: historyCleared ? colors.success : colors.hairline,
                    opacity: !historyCleared && recents.length === 0 ? 0.5 : 1,
                  },
                ]}
              >
                {historyCleared ? (
                  <Check size={13} color={colors.success} />
                ) : (
                  <Trash2 size={13} color={colors.muted} />
                )}
                <Text
                  style={[
                    styles.secondaryBtnText,
                    { color: historyCleared ? colors.success : colors.ink },
                  ]}
                >
                  {historyCleared ? t.settings.historyCleared : t.settings.clearHistoryBtn}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* SECTION 5: APP UPDATES (GITHUB RELEASES) */}
        <View style={[styles.section, styles.sectionBorderTop, { borderTopColor: colors.hairline }]}>
          <View
            style={[
              styles.sectionHeadRow,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <ArrowUpCircle size={18} color={colors.muted} />
            <Text style={[styles.sectionTitle, { color: colors.ink }]}>
              {t.update.sectionTitle}
            </Text>
          </View>
          <Text
            style={[
              styles.sectionDesc,
              { color: colors.muted, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t.update.sectionDesc}
          </Text>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.surfaceCard, borderColor: colors.hairline },
            ]}
          >
            <View
              style={[
                styles.cardHeaderRow,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <Text style={[styles.cardLabel, { color: colors.ink }]}>
                {t.update.currentVersionLabel(installedVersion)}
              </Text>
              {availableUpdate?.hasUpdate ? (
                <View
                  style={[
                    styles.zeroBadge,
                    { backgroundColor: colors.surfaceElevated, borderColor: colors.hairlineStrong },
                  ]}
                >
                  <Text style={[styles.zeroBadgeText, { color: colors.ink }]}>
                    v{availableUpdate.latestVersion}
                  </Text>
                </View>
              ) : null}
            </View>

            {availableUpdate?.hasUpdate ? (
              <Text
                style={[
                  styles.rowDesc,
                  { color: colors.ink, textAlign: isRTL ? 'right' : 'left' },
                ]}
              >
                {t.update.updateReady(availableUpdate.latestVersion)}
              </Text>
            ) : updateCheckStatus === 'up-to-date' ? (
              <Text
                style={[
                  styles.rowDesc,
                  { color: colors.success, textAlign: isRTL ? 'right' : 'left' },
                ]}
              >
                {t.update.upToDate}
              </Text>
            ) : updateCheckStatus === 'failed' ? (
              <Text
                style={[
                  styles.rowDesc,
                  { color: colors.muted, textAlign: isRTL ? 'right' : 'left' },
                ]}
              >
                {t.update.checkFailed}
              </Text>
            ) : null}

            <View style={styles.endpointActions}>
              <Pressable
                onPress={handleCheckUpdates}
                disabled={checkingUpdate}
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.hairline,
                    opacity: pressed || checkingUpdate ? 0.75 : 1,
                  },
                ]}
              >
                {checkingUpdate ? (
                  <ActivityIndicator size="small" color={colors.ink} />
                ) : (
                  <RefreshCw size={13} color={colors.ink} />
                )}
                <Text style={[styles.secondaryBtnText, { color: colors.ink }]}>
                  {checkingUpdate ? t.update.checking : t.update.checkNow}
                </Text>
              </Pressable>

              {availableUpdate?.hasUpdate && (
                <Pressable
                  onPress={handleOpenReleases}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    {
                      backgroundColor: colors.btnPrimaryBg,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <ExternalLink size={13} color={colors.btnPrimaryFg} />
                  <Text style={[styles.primaryBtnText, { color: colors.btnPrimaryFg }]}>
                    {t.update.openReleases}
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>

        <Text style={[styles.footerSpec, { color: colors.muted }]}>
          {t.settings.versionLabel}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 22,
    paddingBottom: 42,
    gap: 22,
  },
  pageHeader: {
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderStyle: 'dashed',
  },
  title: {
    fontFamily: FONTS.display,
    fontSize: 36,
    letterSpacing: -0.6,
  },
  subtitle: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 6,
  },
  section: {
    gap: 12,
  },
  sectionBorderTop: {
    paddingTop: 20,
    borderTopWidth: 1,
    borderStyle: 'dashed',
  },
  sectionHeadRow: {
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontFamily: FONTS.display,
    fontSize: 22,
  },
  sectionDesc: {
    fontFamily: FONTS.body,
    fontSize: 12,
    marginTop: -6,
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cardHeaderRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardLabel: {
    fontFamily: FONTS.monoBold,
    fontSize: 11,
    letterSpacing: 0.7,
  },
  cardValue: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  squareGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  squareOption: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  squareOptionText: {
    fontFamily: FONTS.monoBold,
    fontSize: 12,
  },
  switchRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rowLabel: {
    fontFamily: FONTS.bodySemi,
    fontSize: 13,
  },
  rowDesc: {
    fontFamily: FONTS.body,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 2,
  },
  dashedDivider: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
  },
  endpointInput: {
    fontFamily: FONTS.mono,
    fontSize: 12,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  endpointActions: {
    flexDirection: 'row',
    gap: 8,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 8,
  },
  primaryBtnText: {
    fontFamily: FONTS.monoBold,
    fontSize: 12,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontFamily: FONTS.monoBold,
    fontSize: 12,
  },
  zeroBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 5,
    borderWidth: 1,
  },
  zeroBadgeText: {
    fontFamily: FONTS.mono,
    fontSize: 9,
    letterSpacing: 0.6,
  },
  storageFooter: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  clearHistoryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  footerSpec: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    textAlign: 'center',
    marginTop: 8,
    letterSpacing: 0.7,
  },
});
