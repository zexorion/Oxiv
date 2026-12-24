import React, { useState, useMemo } from 'react';
import { View, Text, Pressable, FlatList, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import {
  Trash2,
  Copy,
  Check,
  CornerDownLeft,
  Filter,
  AlertTriangle,
} from 'lucide-react-native';
import { Platform, RecentExtraction } from '@/types';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n/I18nContext';
import { useAppState } from '@/context/AppStateContext';
import { FONTS } from '@/theme/tokens';
import { Navbar } from '@/components/Navbar';
import { PlatformIcon } from '@/components/PlatformIcon';
import { Oxi } from '@/components/Oxi';
import { getPlatformDisplayName } from '@/lib/platformRegistry';

type PlatformFilter = 'all' | Platform;

/**
 * Exact native recreation of Oxiv's web mobile Recents ledger (Brave Screenshot 3).
 */
export default function RecentsScreen() {
  const { colors } = useTheme();
  const { t, isRTL } = useI18n();
  const { recents, removeRecent, clearRecents, queueExternalUrl, triggerHaptic } =
    useAppState();
  const router = useRouter();

  const [activeFilter, setActiveFilter] = useState<PlatformFilter>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const availablePlatforms = useMemo(() => {
    const set = new Set<Platform>();
    recents.forEach((item) => {
      if (item.platform && item.platform !== 'unknown') {
        set.add(item.platform);
      }
    });
    return Array.from(set);
  }, [recents]);

  const filteredItems = useMemo(() => {
    if (activeFilter === 'all') return recents;
    return recents.filter((item) => item.platform === activeFilter);
  }, [recents, activeFilter]);

  const formatRelativeTime = (ts: number) => {
    const diffMin = Math.floor((Date.now() - ts) / 60000);
    if (diffMin < 1) return t.recents.justNow;
    if (diffMin < 60) return t.recents.minutesAgo(diffMin);
    const diffHrs = Math.floor(diffMin / 60);
    if (diffHrs < 24) return t.recents.hoursAgo(diffHrs);
    return t.recents.daysAgo(Math.floor(diffHrs / 24));
  };

  const navigateHome = () => {
    if (router.canDismiss()) {
      router.dismissAll();
    } else {
      router.replace('/');
    }
  };

  const handleReExtract = (url: string) => {
    triggerHaptic('light');
    queueExternalUrl(url);
    navigateHome();
  };

  const handleCopy = async (item: RecentExtraction) => {
    triggerHaptic('light');
    try {
      await Clipboard.setStringAsync(item.url);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {}
  };

  const renderHeader = () => (
    <View style={styles.listHeader}>
      {/* Title & Subtitle */}
      <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
        <Text style={[styles.title, { color: colors.ink }]}>{t.recents.title}</Text>
        <Text
          style={[
            styles.subtitle,
            { color: colors.body, textAlign: isRTL ? 'right' : 'left' },
          ]}
        >
          {t.recents.subtitle}
        </Text>
      </View>

      {/* Telemetry Count & Clear All Cluster */}
      {recents.length > 0 && (
        <View
          style={[
            styles.counterRow,
            { flexDirection: isRTL ? 'row-reverse' : 'row' },
          ]}
        >
          <Text style={[styles.counterText, { color: colors.muted }]}>
            [{recents.length} / 50 {t.recents.itemsCount}]
          </Text>

          {showClearConfirm ? (
            <View
              style={[
                styles.confirmBar,
                { backgroundColor: colors.surfaceCard, borderColor: colors.hairline },
              ]}
            >
              <AlertTriangle size={13} color={colors.error} />
              <Text style={[styles.confirmLabel, { color: colors.error }]}>
                {t.recents.confirmClear}
              </Text>
              <Pressable
                onPress={() => {
                  triggerHaptic('medium');
                  clearRecents();
                  setShowClearConfirm(false);
                }}
                style={[styles.confirmYesBtn, { backgroundColor: colors.error }]}
              >
                <Text style={styles.confirmYesText}>{t.recents.clearAll}</Text>
              </Pressable>
              <Pressable
                onPress={() => setShowClearConfirm(false)}
                style={styles.confirmCancelBtn}
              >
                <Text style={[styles.confirmCancelText, { color: colors.muted }]}>
                  {t.recents.cancel}
                </Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={() => {
                triggerHaptic('light');
                setShowClearConfirm(true);
              }}
              style={({ pressed }) => [
                styles.clearAllBtn,
                {
                  backgroundColor: colors.surfaceCard,
                  borderColor: colors.hairline,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <Trash2 size={13} color={colors.muted} />
              <Text style={[styles.clearAllText, { color: colors.muted }]}>
                {t.recents.clearAll}
              </Text>
            </Pressable>
          )}
        </View>
      )}

      {/* Dashed Divider & Platform Filter Pills */}
      {recents.length > 0 && availablePlatforms.length > 0 && (
        <View
          style={[
            styles.filterWrap,
            {
              borderTopColor: colors.hairline,
              flexDirection: isRTL ? 'row-reverse' : 'row',
            },
          ]}
        >
          <View style={styles.filterIcon}>
            <Filter size={13} color={colors.muted} />
          </View>

          <Pressable
            onPress={() => {
              triggerHaptic('light');
              setActiveFilter('all');
            }}
            style={[
              styles.filterPill,
              activeFilter === 'all'
                ? { backgroundColor: colors.ink, borderColor: colors.ink }
                : { backgroundColor: colors.surfaceCard, borderColor: colors.hairline },
            ]}
          >
            <Text
              style={[
                styles.filterPillText,
                {
                  color: activeFilter === 'all' ? colors.canvas : colors.muted,
                  fontFamily: activeFilter === 'all' ? FONTS.monoBold : FONTS.mono,
                },
              ]}
            >
              {t.recents.filterAll} ({recents.length})
            </Text>
          </Pressable>

          {availablePlatforms.map((plat) => {
            const count = recents.filter((r) => r.platform === plat).length;
            const isSelected = activeFilter === plat;
            return (
              <Pressable
                key={plat}
                onPress={() => {
                  triggerHaptic('light');
                  setActiveFilter(plat);
                }}
                style={[
                  styles.filterPill,
                  isSelected
                    ? { backgroundColor: colors.ink, borderColor: colors.ink }
                    : { backgroundColor: colors.surfaceCard, borderColor: colors.hairline },
                ]}
              >
                <PlatformIcon
                  platform={plat}
                  size={12}
                  color={isSelected ? colors.canvas : colors.muted}
                />
                <Text
                  style={[
                    styles.filterPillText,
                    {
                      color: isSelected ? colors.canvas : colors.muted,
                      fontFamily: isSelected ? FONTS.monoBold : FONTS.mono,
                    },
                  ]}
                >
                  {getPlatformDisplayName(plat)} ({count})
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.safe, { backgroundColor: colors.canvas }]}
    >
      <Navbar />

      {recents.length === 0 ? (
        <View style={styles.emptyContainer}>
          {renderHeader()}
          <View style={styles.emptyBody}>
            <Oxi size={86} status="idle" />
            <Text style={[styles.emptyTitle, { color: colors.ink }]}>
              {t.recents.emptyTitle}
            </Text>
            <Text style={[styles.emptyDesc, { color: colors.muted }]}>
              {t.recents.emptyDesc}
            </Text>
            <Pressable
              onPress={navigateHome}
              style={({ pressed }) => [
                styles.emptyBtn,
                { backgroundColor: colors.btnPrimaryBg, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <CornerDownLeft size={14} color={colors.btnPrimaryFg} />
              <Text style={[styles.emptyBtnText, { color: colors.btnPrimaryFg }]}>
                {t.recents.extractNow}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <FlatList
          data={filteredItems}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={renderHeader}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          renderItem={({ item }) => {
            const isCopied = copiedId === item.id;
            return (
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.surfaceCard,
                    borderColor: colors.hairline,
                  },
                ]}
              >
                {/* Top Row: Platform Tag + Title & URL + Relative Time */}
                <Pressable
                  onPress={() => handleReExtract(item.url)}
                  style={({ pressed }) => [
                    styles.cardTop,
                    {
                      flexDirection: isRTL ? 'row-reverse' : 'row',
                      opacity: pressed ? 0.75 : 1,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.platBadge,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.hairline,
                      },
                    ]}
                  >
                    <PlatformIcon platform={item.platform} size={13} color={colors.ink} />
                    <Text style={[styles.platBadgeText, { color: colors.ink }]}>
                      {getPlatformDisplayName(item.platform).toUpperCase()}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.cardInfo,
                      { alignItems: isRTL ? 'flex-end' : 'flex-start' },
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.cardTitle,
                        { color: colors.ink, textAlign: isRTL ? 'right' : 'left' },
                      ]}
                    >
                      {item.title}
                    </Text>
                    <View
                      style={[
                        styles.urlRow,
                        { flexDirection: isRTL ? 'row-reverse' : 'row' },
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        ellipsizeMode="tail"
                        style={[styles.cardUrl, { color: colors.muted }]}
                      >
                        {item.url}
                      </Text>
                      <Text style={[styles.cardTime, { color: colors.muted }]}>
                        • {formatRelativeTime(item.timestamp)}
                      </Text>
                    </View>
                  </View>
                </Pressable>

                {/* Bottom Action Row: Copy + Solid White Re-extract + Delete (no nested Pressables!) */}
                <View
                  style={[
                    styles.cardActions,
                    { justifyContent: isRTL ? 'flex-start' : 'flex-end' },
                  ]}
                >
                  <Pressable
                    onPress={() => handleCopy(item)}
                    accessibilityLabel="Copy link"
                    hitSlop={6}
                    style={({ pressed }) => [
                      styles.copyBtn,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: isCopied ? colors.success : colors.hairline,
                        opacity: pressed ? 0.75 : 1,
                      },
                    ]}
                  >
                    {isCopied ? (
                      <Check size={15} color={colors.success} />
                    ) : (
                      <Copy size={15} color={colors.muted} />
                    )}
                  </Pressable>

                  <Pressable
                    onPress={() => handleReExtract(item.url)}
                    hitSlop={6}
                    style={({ pressed }) => [
                      styles.reExtractBtn,
                      {
                        backgroundColor: colors.btnPrimaryBg,
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <CornerDownLeft size={13} color={colors.btnPrimaryFg} />
                    <Text style={[styles.reExtractText, { color: colors.btnPrimaryFg }]}>
                      {t.recents.reExtract}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      triggerHaptic('light');
                      removeRecent(item.id);
                    }}
                    accessibilityLabel="Remove item"
                    hitSlop={8}
                    style={styles.deleteBtn}
                  >
                    <Trash2 size={16} color={colors.muted} />
                  </Pressable>
                </View>
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 18,
    paddingTop: 22,
    paddingBottom: 40,
  },
  listHeader: {
    marginBottom: 18,
    gap: 14,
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
  counterRow: {
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
    marginTop: 2,
  },
  counterText: {
    fontFamily: FONTS.mono,
    fontSize: 13,
  },
  clearAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  clearAllText: {
    fontFamily: FONTS.mono,
    fontSize: 12,
  },
  confirmBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  confirmLabel: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  confirmYesBtn: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 5,
  },
  confirmYesText: {
    fontFamily: FONTS.monoBold,
    fontSize: 11,
    color: '#ffffff',
  },
  confirmCancelBtn: {
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  confirmCancelText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  filterWrap: {
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    paddingTop: 14,
    borderTopWidth: 1,
    borderStyle: 'dashed',
  },
  filterIcon: {
    marginRight: 2,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterPillText: {
    fontSize: 12,
  },
  emptyContainer: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 22,
  },
  emptyBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingBottom: 60,
  },
  emptyTitle: {
    fontFamily: FONTS.display,
    fontSize: 22,
    marginTop: 6,
  },
  emptyDesc: {
    fontFamily: FONTS.body,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 9,
    marginTop: 8,
  },
  emptyBtnText: {
    fontFamily: FONTS.monoBold,
    fontSize: 12,
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 15,
    gap: 14,
  },
  cardTop: {
    alignItems: 'flex-start',
    gap: 12,
  },
  platBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 7,
    borderWidth: 1,
  },
  platBadgeText: {
    fontFamily: FONTS.monoBold,
    fontSize: 11,
    letterSpacing: 0.6,
  },
  cardInfo: {
    flex: 1,
    gap: 4,
  },
  cardTitle: {
    fontFamily: FONTS.bodySemi,
    fontSize: 14,
  },
  urlRow: {
    alignItems: 'center',
    gap: 6,
  },
  cardUrl: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    flexShrink: 1,
  },
  cardTime: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  copyBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reExtractBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 8,
  },
  reExtractText: {
    fontFamily: FONTS.monoBold,
    fontSize: 12,
  },
  deleteBtn: {
    width: 32,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
