import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { TriangleAlert, RefreshCw, ArrowLeft } from 'lucide-react-native';
import { ExtractionError } from '@/types';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n/I18nContext';
import { FONTS } from '@/theme/tokens';

interface DiagnosticCardProps {
  error: ExtractionError;
  onRetry: () => void;
  onReset: () => void;
}

export function DiagnosticCard({ error, onRetry, onReset }: DiagnosticCardProps) {
  const { colors } = useTheme();
  const { t, isRTL } = useI18n();

  const isWarning =
    error.code === 'PIPELINE_PENDING' || error.code === 'UNSUPPORTED_PLATFORM';

  const accentColor = isWarning ? colors.warning : colors.error;
  const accentBg = isWarning ? colors.warningBg : colors.errorBg;
  const accentBorder = isWarning ? colors.warningBorder : colors.errorBorder;

  const titleMap: Record<ExtractionError['code'], string> = {
    INVALID_URL: t.diagnostic.invalidTitle,
    UNSUPPORTED_PLATFORM: t.diagnostic.unsupportedTitle,
    PIPELINE_PENDING: t.diagnostic.pendingTitle,
    MEDIA_UNREACHABLE: t.diagnostic.unreachableTitle,
    GATEWAY_TIMEOUT: t.diagnostic.timeoutTitle,
    RATE_LIMITED: t.diagnostic.rateLimitedTitle,
    EXTRACTION_FAILED: t.diagnostic.failedTitle,
  };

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
      <View
        style={[
          styles.header,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
        <View
          style={[
            styles.iconWrap,
            { backgroundColor: accentBg, borderColor: accentBorder },
          ]}
        >
          <TriangleAlert size={18} color={accentColor} />
        </View>
        <View style={[styles.titleWrap, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
          <Text style={[styles.codeBadge, { color: accentColor }]}>{error.code}</Text>
          <Text style={[styles.title, { color: colors.ink }]}>
            {titleMap[error.code] || t.diagnostic.failedTitle}
          </Text>
        </View>
      </View>

      <Text
        style={[
          styles.message,
          { color: colors.body, textAlign: isRTL ? 'right' : 'left' },
        ]}
      >
        {error.message}
      </Text>

      {error.technicalDetail ? (
        <View
          style={[
            styles.detailBox,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.hairline,
            },
          ]}
        >
          <Text
            style={[
              styles.detailText,
              { color: colors.muted, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {error.technicalDetail}
          </Text>
        </View>
      ) : null}

      <View
        style={[
          styles.actions,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
        <Pressable
          onPress={onRetry}
          style={({ pressed }) => [
            styles.primaryBtn,
            {
              backgroundColor: colors.btnPrimaryBg,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <RefreshCw size={14} color={colors.btnPrimaryFg} />
          <Text style={[styles.primaryBtnText, { color: colors.btnPrimaryFg }]}>
            {t.diagnostic.retry}
          </Text>
        </Pressable>

        <Pressable
          onPress={onReset}
          style={({ pressed }) => [
            styles.secondaryBtn,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.hairline,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <ArrowLeft size={14} color={colors.ink} />
          <Text style={[styles.secondaryBtnText, { color: colors.ink }]}>
            {t.diagnostic.newLink}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 18,
    marginTop: 18,
    gap: 12,
  },
  header: {
    alignItems: 'center',
    gap: 12,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    flex: 1,
    gap: 2,
  },
  codeBadge: {
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    letterSpacing: 1,
  },
  title: {
    fontFamily: FONTS.display,
    fontSize: 19,
  },
  message: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 20,
  },
  detailBox: {
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    padding: 10,
  },
  detailText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    lineHeight: 16,
  },
  actions: {
    gap: 10,
    marginTop: 4,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    borderRadius: 8,
  },
  primaryBtnText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 13,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    borderRadius: 8,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 13,
  },
});
