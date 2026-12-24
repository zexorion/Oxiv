import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Platform } from '@/types';
import { getPlatformDisplayName } from '@/lib/platformRegistry';
import { useTheme } from '@/theme/ThemeContext';
import { FONTS } from '@/theme/tokens';
import { PlatformIcon } from './PlatformIcon';

interface PlatformBadgesProps {
  activePlatform: Platform;
}

const ROW_1: Platform[] = ['tiktok', 'instagram'];
const ROW_2: Platform[] = ['pinterest', 'facebook', 'x'];

/**
 * Matches the exact 2-row rhythm (TikTok + Instagram / Pinterest + Facebook + X)
 * from oxivdl.vercel.app mobile hero.
 */
export function PlatformBadges({ activePlatform }: PlatformBadgesProps) {
  const { colors } = useTheme();

  const renderPill = (slug: Platform) => {
    const isActive = activePlatform === slug;
    return (
      <View
        key={slug}
        style={[
          styles.pill,
          {
            backgroundColor: isActive ? colors.ink : colors.surfaceCard,
            borderColor: isActive ? colors.ink : colors.hairline,
            borderStyle: isActive ? 'solid' : 'dashed',
          },
        ]}
      >
        <PlatformIcon
          platform={slug}
          size={13}
          color={isActive ? colors.canvas : colors.muted}
        />
        <Text
          style={[
            styles.label,
            {
              color: isActive ? colors.canvas : colors.muted,
              fontFamily: isActive ? FONTS.monoBold : FONTS.mono,
            },
          ]}
        >
          {getPlatformDisplayName(slug)}
        </Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.row}>{ROW_1.map(renderPill)}</View>
      <View style={styles.row}>{ROW_2.map(renderPill)}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: 10,
    marginTop: 24,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  label: {
    fontSize: 12,
    letterSpacing: 0.2,
  },
});
