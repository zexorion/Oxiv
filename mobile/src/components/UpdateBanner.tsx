import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import * as Linking from 'expo-linking';
import { ArrowUpCircle, X } from 'lucide-react-native';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n/I18nContext';
import { useAppState } from '@/context/AppStateContext';
import { FONTS } from '@/theme/tokens';
import { GITHUB_RELEASES_PAGE_URL } from '@/services/updateService';

/**
 * Monochrome Gridlines top notification strip shown directly under the Navbar
 * when a newer Oxiv Mobile APK release is published on GitHub.
 */
export function UpdateBanner() {
  const { colors } = useTheme();
  const { t, isRTL } = useI18n();
  const { availableUpdate, updateDismissed, dismissUpdate, triggerHaptic } = useAppState();

  if (!availableUpdate?.hasUpdate || updateDismissed) {
    return null;
  }

  const handleOpenReleases = () => {
    triggerHaptic('light');
    const targetUrl = availableUpdate.releaseUrl || GITHUB_RELEASES_PAGE_URL;
    Linking.openURL(targetUrl).catch(() => {});
  };

  const handleDismiss = () => {
    triggerHaptic('light');
    dismissUpdate();
  };

  return (
    <View style={styles.wrapper}>
      <View
        style={[
          styles.banner,
          {
            backgroundColor: colors.surfaceCard,
            borderColor: colors.hairlineStrong,
            flexDirection: isRTL ? 'row-reverse' : 'row',
          },
        ]}
      >
        <ArrowUpCircle size={14} color={colors.ink} />
        <Text
          numberOfLines={1}
          style={[
            styles.text,
            { color: colors.ink, textAlign: isRTL ? 'right' : 'left' },
          ]}
        >
          {t.update.available(availableUpdate.latestVersion)}
        </Text>
        <Pressable
          onPress={handleOpenReleases}
          style={({ pressed }) => [
            styles.actionBtn,
            {
              backgroundColor: colors.btnPrimaryBg,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Text style={[styles.actionText, { color: colors.btnPrimaryFg }]}>
            {t.update.download}
          </Text>
        </Pressable>
        <Pressable
          onPress={handleDismiss}
          hitSlop={8}
          accessibilityLabel="Dismiss update notice"
        >
          <X size={13} color={colors.muted} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  banner: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  text: {
    flex: 1,
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  actionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  actionText: {
    fontFamily: FONTS.monoBold,
    fontSize: 11,
  },
});
