import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { FONTS } from '@/theme/tokens';
import { Oxi } from './Oxi';

interface OxiSplashProps {
  visible: boolean;
  label?: string;
}

/**
 * Animated Oxi Splash / Page Loader matching web's OxiHeroLoader.tsx.
 * Oxi scans its eyes left & right smoothly during startup & loading states.
 */
export function OxiSplash({ visible, label }: OxiSplashProps) {
  const { colors } = useTheme();
  const opacity = useRef(new Animated.Value(1)).current;
  const [mounted, setMounted] = React.useState(visible);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      opacity.setValue(1);
    } else {
      Animated.timing(opacity, {
        toValue: 0,
        duration: 280,
        useNativeDriver: true,
      }).start(() => setMounted(false));
    }
  }, [visible, opacity]);

  if (!mounted) return null;

  return (
    <Animated.View
      pointerEvents={visible ? 'auto' : 'none'}
      style={[
        styles.overlay,
        {
          backgroundColor: colors.canvas,
          opacity,
        },
      ]}
    >
      <Oxi status="extracting" interactive={false} size={118} />
      {label ? (
        <Text style={[styles.label, { color: colors.muted }]}>{label}</Text>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 999,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  label: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
});
