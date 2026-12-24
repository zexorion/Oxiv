import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { Terminal, Check, AlertCircle } from 'lucide-react-native';
import { StreamStepState } from '@/types';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n/I18nContext';
import { FONTS } from '@/theme/tokens';

interface TerminalStreamProps {
  steps: StreamStepState[];
  url: string;
}

export function TerminalStream({ steps, url }: TerminalStreamProps) {
  const { colors } = useTheme();
  const { t, isRTL } = useI18n();

  if (steps.length === 0) return null;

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
          styles.topBar,
          {
            borderBottomColor: colors.hairline,
            flexDirection: isRTL ? 'row-reverse' : 'row',
          },
        ]}
      >
        <View style={[styles.topLeft, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <Terminal size={13} color={colors.muted} />
          <Text style={[styles.topTitle, { color: colors.muted }]}>{t.terminal.title}</Text>
        </View>
        <Text
          numberOfLines={1}
          ellipsizeMode="middle"
          style={[styles.urlPreview, { color: colors.muted }]}
        >
          {url}
        </Text>
      </View>

      <View style={styles.body}>
        {steps.map((step) => {
          const isDone = step.status === 'done';
          const isError = step.status === 'error';
          const isActive = step.status === 'active';

          return (
            <View
              key={step.id}
              style={[
                styles.row,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <View style={styles.statusIcon}>
                {isActive && <ActivityIndicator size="small" color={colors.ink} />}
                {isDone && <Check size={14} color={colors.success} strokeWidth={2.5} />}
                {isError && <AlertCircle size={14} color={colors.error} strokeWidth={2.2} />}
                {step.status === 'pending' && (
                  <View style={[styles.pendingDot, { backgroundColor: colors.hairlineStrong }]} />
                )}
              </View>

              <View style={[styles.stepContent, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
                <View
                  style={[
                    styles.stepHeader,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  ]}
                >
                  <Text
                    style={[
                      styles.stepLabel,
                      {
                        color: isError
                          ? colors.error
                          : isDone || isActive
                            ? colors.ink
                            : colors.muted,
                      },
                    ]}
                  >
                    {step.label}
                  </Text>
                  {typeof step.latencyMs === 'number' && (
                    <Text style={[styles.latency, { color: colors.muted }]}>
                      {step.latencyMs}ms
                    </Text>
                  )}
                </View>
                <Text
                  style={[
                    styles.stepDetail,
                    {
                      color: isError ? colors.error : colors.body,
                      textAlign: isRTL ? 'right' : 'left',
                    },
                  ]}
                >
                  {step.detail}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    marginTop: 18,
  },
  topBar: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    gap: 10,
  },
  topLeft: {
    alignItems: 'center',
    gap: 6,
  },
  topTitle: {
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    letterSpacing: 1.1,
  },
  urlPreview: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    maxWidth: '48%',
  },
  body: {
    padding: 14,
    gap: 12,
  },
  row: {
    alignItems: 'flex-start',
    gap: 10,
  },
  statusIcon: {
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  pendingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  stepContent: {
    flex: 1,
    gap: 2,
  },
  stepHeader: {
    alignItems: 'center',
    gap: 8,
  },
  stepLabel: {
    fontFamily: FONTS.monoBold,
    fontSize: 11,
    letterSpacing: 0.7,
  },
  latency: {
    fontFamily: FONTS.mono,
    fontSize: 10,
  },
  stepDetail: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    lineHeight: 16,
  },
});
