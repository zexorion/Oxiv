import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { Coffee, ExternalLink, Globe, Copy, Check } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n/I18nContext';
import { useAppState } from '@/context/AppStateContext';
import { FONTS } from '@/theme/tokens';
import { Navbar } from '@/components/Navbar';
import { Oxi } from '@/components/Oxi';

const BMC_URL = 'https://buymeacoffee.com/zexorion';
const BMC_LABEL = 'buymeacoffee.com/zexorion';

function GithubMark({ size = 18, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </Svg>
  );
}

export default function SupportScreen() {
  const { colors } = useTheme();
  const { t, isRTL } = useI18n();
  const { triggerHaptic } = useAppState();
  const [bmcCopied, setBmcCopied] = useState(false);

  const handleCopyBmc = async () => {
    triggerHaptic('light');
    try {
      await Clipboard.setStringAsync(BMC_URL);
      setBmcCopied(true);
      setTimeout(() => setBmcCopied(false), 2000);
    } catch {}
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
        {/* Mascot Hero */}
        <View style={styles.hero}>
          <Oxi size={92} status="idle" onPress={() => triggerHaptic('light')} />
          <Text style={[styles.title, { color: colors.ink }]}>{t.support.title}</Text>
          <Text style={[styles.subtitle, { color: colors.body }]}>
            {t.support.subtitle}
          </Text>
        </View>

        {/* Direct Buy Me a Coffee Card (matches web BuyMeCoffeeCard.tsx) */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surfaceCard, borderColor: colors.hairline },
          ]}
        >
          <View
            style={[
              styles.cardTop,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <Coffee size={18} color={colors.ink} />
            <Text style={[styles.cardTitle, { color: colors.ink }]}>
              {t.support.bmcTitle}
            </Text>
          </View>
          <Text
            style={[
              styles.cardDesc,
              { color: colors.body, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t.support.bmcDesc}
          </Text>
          <Pressable
            onPress={() => {
              triggerHaptic('light');
              Linking.openURL(BMC_URL);
            }}
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: colors.btnPrimaryBg, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <Text style={[styles.primaryBtnText, { color: colors.btnPrimaryFg }]}>
              {t.support.bmcBtn}
            </Text>
            <ExternalLink size={14} color={colors.btnPrimaryFg} />
          </Pressable>

          <Pressable
            onPress={handleCopyBmc}
            style={[
              styles.copyLinkBar,
              { borderColor: colors.hairline },
            ]}
          >
            <Text style={[styles.copyLinkText, { color: colors.muted }]}>{BMC_LABEL}</Text>
            <View style={styles.copyBadge}>
              {bmcCopied ? (
                <Check size={13} color={colors.success} />
              ) : (
                <Copy size={13} color={colors.muted} />
              )}
              <Text
                style={[
                  styles.copyBadgeText,
                  { color: bmcCopied ? colors.success : colors.muted },
                ]}
              >
                {bmcCopied ? t.settings.endpointSaved : 'Copy'}
              </Text>
            </View>
          </Pressable>
        </View>

        {/* GitHub Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surfaceCard, borderColor: colors.hairline },
          ]}
        >
          <View
            style={[
              styles.cardTop,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <GithubMark size={18} color={colors.ink} />
            <Text style={[styles.cardTitle, { color: colors.ink }]}>
              {t.support.githubTitle}
            </Text>
          </View>
          <Text
            style={[
              styles.cardDesc,
              { color: colors.body, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t.support.githubDesc}
          </Text>
          <Pressable
            onPress={() => {
              triggerHaptic('light');
              Linking.openURL('https://github.com/zexorion/Oxiv');
            }}
            style={({ pressed }) => [
              styles.secondaryBtn,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.hairline,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Text style={[styles.secondaryBtnText, { color: colors.ink }]}>
              {t.support.githubBtn}
            </Text>
            <ExternalLink size={14} color={colors.muted} />
          </Pressable>
        </View>

        {/* Web App Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surfaceCard, borderColor: colors.hairline },
          ]}
        >
          <View
            style={[
              styles.cardTop,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <Globe size={18} color={colors.ink} />
            <Text style={[styles.cardTitle, { color: colors.ink }]}>
              {t.support.webTitle}
            </Text>
          </View>
          <Text
            style={[
              styles.cardDesc,
              { color: colors.body, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t.support.webDesc}
          </Text>
          <Pressable
            onPress={() => {
              triggerHaptic('light');
              Linking.openURL('https://oxivdl.vercel.app');
            }}
            style={({ pressed }) => [
              styles.secondaryBtn,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.hairline,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Text style={[styles.secondaryBtnText, { color: colors.ink }]}>
              {t.support.webBtn}
            </Text>
            <ExternalLink size={14} color={colors.muted} />
          </Pressable>
        </View>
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
    paddingTop: 28,
    paddingBottom: 42,
    gap: 14,
  },
  hero: {
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  title: {
    fontFamily: FONTS.display,
    fontSize: 34,
    textAlign: 'center',
    marginTop: 6,
  },
  subtitle: {
    fontFamily: FONTS.body,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 300,
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  cardTop: {
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontFamily: FONTS.display,
    fontSize: 20,
  },
  cardDesc: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 19,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 9,
    marginTop: 4,
  },
  primaryBtnText: {
    fontFamily: FONTS.monoBold,
    fontSize: 12,
  },
  copyLinkBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  copyLinkText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  copyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  copyBadgeText: {
    fontFamily: FONTS.monoBold,
    fontSize: 11,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 9,
    borderWidth: 1,
    marginTop: 4,
  },
  secondaryBtnText: {
    fontFamily: FONTS.monoBold,
    fontSize: 12,
  },
});
