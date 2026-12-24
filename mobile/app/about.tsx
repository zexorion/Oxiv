import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { Plus, Minus } from 'lucide-react-native';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n/I18nContext';
import { useAppState } from '@/context/AppStateContext';
import { FONTS } from '@/theme/tokens';
import { Navbar } from '@/components/Navbar';
import { PlatformIcon } from '@/components/PlatformIcon';
import { PLATFORM_REGISTRY } from '@/lib/platformRegistry';
import { normalizeBaseUrl } from '@/api/oxivClient';
import { Platform } from '@/types';

type AboutTab = 'philosophy' | 'platforms' | 'faq';

export default function AboutScreen() {
  const { colors } = useTheme();
  const { t, isRTL } = useI18n();
  const { settings, triggerHaptic } = useAppState();
  const params = useLocalSearchParams<{ tab?: string }>();

  const initialTab: AboutTab =
    params.tab === 'platforms' || params.tab === 'faq' ? params.tab : 'philosophy';

  const [activeTab, setActiveTab] = useState<AboutTab>(initialTab);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [serverLiveIds, setServerLiveIds] = useState<Set<string> | null>(null);

  useEffect(() => {
    if (params.tab === 'philosophy' || params.tab === 'platforms' || params.tab === 'faq') {
      setActiveTab(params.tab);
    }
  }, [params.tab]);

  // Query live engine status when viewing Platforms tab so broken/offline extractors reflect accurately
  useEffect(() => {
    if (activeTab !== 'platforms') return;
    const base = normalizeBaseUrl(settings.apiBaseUrl);
    fetch(`${base}/api/extract`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { supportedLive?: string[] } | null) => {
        if (data && Array.isArray(data.supportedLive)) {
          setServerLiveIds(new Set(data.supportedLive));
        }
      })
      .catch(() => {});
  }, [activeTab, settings.apiBaseUrl]);

  const livePlatforms = PLATFORM_REGISTRY.filter((p) => p.status === 'live');

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.safe, { backgroundColor: colors.canvas }]}
    >
      <Navbar aboutSection={activeTab} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
          <Text style={[styles.title, { color: colors.ink }]}>{t.about.title}</Text>
          <Text
            style={[
              styles.subtitle,
              { color: colors.body, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t.about.subtitle}
          </Text>
        </View>

        {/* Sub-nav Tabs (Philosophy | Platforms | FAQ) */}
        <View
          style={[
            styles.tabRow,
            {
              borderTopColor: colors.hairline,
              borderBottomColor: colors.hairline,
              flexDirection: isRTL ? 'row-reverse' : 'row',
            },
          ]}
        >
          {(
            [
              { id: 'philosophy', label: t.nav.philosophy },
              { id: 'platforms', label: t.nav.platforms },
              { id: 'faq', label: t.nav.faq },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => {
                  triggerHaptic('light');
                  setActiveTab(tab.id);
                }}
                style={[
                  styles.tabPill,
                  active
                    ? { backgroundColor: colors.ink, borderColor: colors.ink }
                    : { backgroundColor: colors.surfaceCard, borderColor: colors.hairline },
                ]}
              >
                <Text
                  style={[
                    styles.tabText,
                    {
                      color: active ? colors.canvas : colors.muted,
                      fontFamily: active ? FONTS.monoBold : FONTS.mono,
                    },
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* TAB 1: PHILOSOPHY */}
        {activeTab === 'philosophy' && (
          <View style={styles.section}>
            <Text
              style={[
                styles.sectionTitle,
                { color: colors.ink, textAlign: isRTL ? 'right' : 'left' },
              ]}
            >
              {t.about.philosophyHeading}
            </Text>
            <Text
              style={[
                styles.bodyText,
                { color: colors.body, textAlign: isRTL ? 'right' : 'left' },
              ]}
            >
              {t.about.philosophyBody}
            </Text>

            <View style={styles.cardsStack}>
              {t.about.guarantees.map((g, i) => (
                <View
                  key={i}
                  style={[
                    styles.card,
                    {
                      backgroundColor: colors.surfaceCard,
                      borderColor: colors.hairline,
                      alignItems: isRTL ? 'flex-end' : 'flex-start',
                    },
                  ]}
                >
                  <Text style={[styles.cardIndex, { color: colors.muted }]}>
                    0{i + 1}.
                  </Text>
                  <Text style={[styles.cardTitle, { color: colors.ink }]}>{g.title}</Text>
                  <Text
                    style={[
                      styles.cardDesc,
                      { color: colors.body, textAlign: isRTL ? 'right' : 'left' },
                    ]}
                  >
                    {g.desc}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* TAB 2: PLATFORMS */}
        {activeTab === 'platforms' && (
          <View style={styles.section}>
            <Text
              style={[
                styles.sectionTitle,
                { color: colors.ink, textAlign: isRTL ? 'right' : 'left' },
              ]}
            >
              {t.about.platformsHeading}
            </Text>
            <Text
              style={[
                styles.bodyText,
                { color: colors.muted, textAlign: isRTL ? 'right' : 'left' },
              ]}
            >
              {t.about.platformsSubtitle}
            </Text>

            <View style={styles.cardsStack}>
              {livePlatforms.map((plat) => {
                const isLive = serverLiveIds ? serverLiveIds.has(plat.id) : plat.status === 'live';
                return (
                  <View
                    key={plat.id}
                    style={[
                      styles.card,
                      {
                        backgroundColor: colors.surfaceCard,
                        borderColor: colors.hairline,
                        opacity: isLive ? 1 : 0.65,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.platHeader,
                        { flexDirection: isRTL ? 'row-reverse' : 'row' },
                      ]}
                    >
                      <View
                        style={[
                          styles.platTitleWrap,
                          { flexDirection: isRTL ? 'row-reverse' : 'row' },
                        ]}
                      >
                        <PlatformIcon
                          platform={plat.id as Platform}
                          size={16}
                          color={isLive ? colors.ink : colors.muted}
                        />
                        <Text
                          style={[
                            styles.cardTitle,
                            { color: isLive ? colors.ink : colors.muted },
                          ]}
                        >
                          {plat.name}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.livePill,
                          {
                            backgroundColor: isLive ? colors.surfaceElevated : colors.canvas,
                            borderColor: isLive ? colors.hairlineStrong : colors.hairline,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.liveDot,
                            {
                              backgroundColor: isLive ? colors.ink : colors.muted,
                              opacity: isLive ? 1 : 0.35,
                            },
                          ]}
                        />
                        <Text
                          style={[
                            styles.livePillText,
                            {
                              color: isLive ? colors.ink : colors.muted,
                              opacity: isLive ? 1 : 0.7,
                            },
                          ]}
                        >
                          {isLive ? 'LIVE' : 'BROKEN'}
                        </Text>
                      </View>
                    </View>
                    {plat.formats ? (
                      <Text
                        style={[
                          styles.cardDesc,
                          { color: colors.body, textAlign: isRTL ? 'right' : 'left' },
                        ]}
                      >
                        {plat.formats}
                      </Text>
                    ) : null}
                    <Text
                      style={[
                        styles.domainsText,
                        { color: colors.muted, textAlign: isRTL ? 'right' : 'left' },
                      ]}
                    >
                      {plat.domains.slice(0, 4).join(' • ')}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* TAB 3: FAQ */}
        {activeTab === 'faq' && (
          <View style={styles.section}>
            <Text
              style={[
                styles.sectionTitle,
                { color: colors.ink, textAlign: isRTL ? 'right' : 'left' },
              ]}
            >
              {t.about.faqHeading}
            </Text>

            <View style={styles.cardsStack}>
              {t.about.faqs.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <Pressable
                    key={idx}
                    onPress={() => {
                      triggerHaptic('light');
                      setOpenFaq(isOpen ? null : idx);
                    }}
                    style={[
                      styles.card,
                      { backgroundColor: colors.surfaceCard, borderColor: colors.hairline },
                    ]}
                  >
                    <View
                      style={[
                        styles.faqRow,
                        { flexDirection: isRTL ? 'row-reverse' : 'row' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.faqQuestion,
                          { color: colors.ink, textAlign: isRTL ? 'right' : 'left' },
                        ]}
                      >
                        {item.q}
                      </Text>
                      {isOpen ? (
                        <Minus size={16} color={colors.muted} />
                      ) : (
                        <Plus size={16} color={colors.muted} />
                      )}
                    </View>
                    {isOpen && (
                      <Text
                        style={[
                          styles.cardDesc,
                          {
                            color: colors.body,
                            textAlign: isRTL ? 'right' : 'left',
                            paddingTop: 8,
                          },
                        ]}
                      >
                        {item.a}
                      </Text>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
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
    gap: 18,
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
  tabRow: {
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    gap: 8,
  },
  tabPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  tabText: {
    fontSize: 12,
  },
  section: {
    gap: 12,
  },
  sectionTitle: {
    fontFamily: FONTS.display,
    fontSize: 23,
  },
  bodyText: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 21,
  },
  cardsStack: {
    gap: 12,
    marginTop: 4,
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    gap: 6,
  },
  cardIndex: {
    fontFamily: FONTS.monoBold,
    fontSize: 11,
  },
  cardTitle: {
    fontFamily: FONTS.display,
    fontSize: 19,
  },
  cardDesc: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 19,
  },
  platHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  platTitleWrap: {
    alignItems: 'center',
    gap: 8,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  livePillText: {
    fontFamily: FONTS.monoBold,
    fontSize: 9,
  },
  domainsText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    marginTop: 4,
  },
  faqRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  faqQuestion: {
    flex: 1,
    fontFamily: FONTS.displaySemi,
    fontSize: 17,
    lineHeight: 22,
  },
});
