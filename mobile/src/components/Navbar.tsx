import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet, Linking } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { Settings as SettingsIcon, X } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n/I18nContext';
import { useAppState } from '@/context/AppStateContext';
import { FONTS } from '@/theme/tokens';
import { OxiLogoMark } from './Oxi';

function GithubGlyph({ size = 16, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </Svg>
  );
}

interface NavbarProps {
  aboutSection?: 'philosophy' | 'platforms' | 'faq';
}

/**
 * Exact native port of Oxiv's web mobile Navbar & slide-down numbered drawer.
 */
export function Navbar({ aboutSection }: NavbarProps) {
  const { colors } = useTheme();
  const { t, isRTL } = useI18n();
  const { triggerHaptic } = useAppState();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  const navigate = (href: string) => {
    triggerHaptic('light');
    setMenuOpen(false);
    router.replace(href as never);
  };

  const isHome = pathname === '/' || pathname === '/index';
  const isRecents = pathname === '/recents';
  const isAbout = pathname === '/about';
  const isSupport = pathname === '/support';
  const isSettings = pathname === '/settings';

  return (
    <View style={[styles.wrapper, { backgroundColor: colors.canvas }]}>
      {/* Main Sticky Header Bar */}
      <View
        style={[
          styles.bar,
          {
            borderBottomColor: colors.hairline,
            flexDirection: isRTL ? 'row-reverse' : 'row',
          },
        ]}
      >
        {/* Left: Original Web Oxi Logo + Oxiv Wordmark */}
        <Pressable
          onPress={() => navigate('/')}
          style={[styles.brandBtn, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
        >
          <OxiLogoMark size={28} />
          <Text style={[styles.brandWordmark, { color: colors.ink }]}>Oxiv</Text>
        </Pressable>

        {/* Right: Minimal 2-line Hamburger / X Button */}
        <Pressable
          onPress={() => {
            triggerHaptic('light');
            setMenuOpen((prev) => !prev);
          }}
          accessibilityLabel="Menu"
          style={({ pressed }) => [
            styles.menuToggle,
            {
              backgroundColor: menuOpen ? colors.surfaceElevated : 'transparent',
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          {menuOpen ? (
            <X size={21} color={colors.ink} strokeWidth={2} />
          ) : (
            <View style={styles.twoLineIcon}>
              <View style={[styles.hamburgerLine, { backgroundColor: colors.ink }]} />
              <View style={[styles.hamburgerLine, { backgroundColor: colors.ink }]} />
            </View>
          )}
        </Pressable>
      </View>

      {/* Slide-Down Numbered Drawer (Exact match to web mobile) */}
      {menuOpen && (
        <View
          style={[
            styles.drawer,
            {
              backgroundColor: colors.canvas,
              borderBottomColor: colors.hairline,
            },
          ]}
        >
          <View style={styles.navList}>
            {/* 01. Downloader */}
            <Pressable
              onPress={() => navigate('/')}
              style={[
                styles.navItem,
                isHome && { backgroundColor: colors.surfaceElevated },
                { alignItems: isRTL ? 'flex-end' : 'flex-start' },
              ]}
            >
              <Text
                style={[
                  styles.navText,
                  {
                    color: isHome ? colors.ink : colors.body,
                    fontFamily: isHome ? FONTS.monoBold : FONTS.mono,
                  },
                ]}
              >
                01. {t.nav.downloader}
              </Text>
            </Pressable>

            {/* 02. Recents */}
            <Pressable
              onPress={() => navigate('/recents')}
              style={[
                styles.navItem,
                isRecents && { backgroundColor: colors.surfaceElevated },
                { alignItems: isRTL ? 'flex-end' : 'flex-start' },
              ]}
            >
              <Text
                style={[
                  styles.navText,
                  {
                    color: isRecents ? colors.ink : colors.body,
                    fontFamily: isRecents ? FONTS.monoBold : FONTS.mono,
                  },
                ]}
              >
                02. {t.nav.recents}
              </Text>
            </Pressable>

            {/* 03. About */}
            <Pressable
              onPress={() => navigate('/about?tab=philosophy')}
              style={[
                styles.navItem,
                isAbout && { backgroundColor: colors.surfaceElevated },
                { alignItems: isRTL ? 'flex-end' : 'flex-start' },
              ]}
            >
              <Text
                style={[
                  styles.navText,
                  {
                    color: isAbout ? colors.ink : colors.body,
                    fontFamily: isAbout ? FONTS.monoBold : FONTS.mono,
                  },
                ]}
              >
                03. {t.nav.about}
              </Text>
            </Pressable>

            {/* Indented About Sub-links with dashed side guide */}
            <View
              style={[
                styles.subNavGroup,
                isRTL
                  ? {
                      borderRightColor: colors.hairline,
                      borderRightWidth: 1,
                      marginRight: 14,
                      paddingRight: 14,
                      alignItems: 'flex-end',
                    }
                  : {
                      borderLeftColor: colors.hairline,
                      borderLeftWidth: 1,
                      marginLeft: 14,
                      paddingLeft: 14,
                      alignItems: 'flex-start',
                    },
              ]}
            >
              {(
                [
                  { id: 'philosophy', label: t.nav.philosophy },
                  { id: 'platforms', label: t.nav.platforms },
                  { id: 'faq', label: t.nav.faq },
                ] as const
              ).map((sub) => {
                const subActive = isAbout && aboutSection === sub.id;
                return (
                  <Pressable
                    key={sub.id}
                    onPress={() => navigate(`/about?tab=${sub.id}`)}
                    style={[
                      styles.subNavItem,
                      subActive && { backgroundColor: colors.surfaceElevated },
                    ]}
                  >
                    <Text
                      style={[
                        styles.subNavText,
                        {
                          color: subActive ? colors.ink : colors.muted,
                          fontFamily: subActive ? FONTS.monoBold : FONTS.mono,
                        },
                      ]}
                    >
                      ↳ {sub.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* 04. Support */}
            <Pressable
              onPress={() => navigate('/support')}
              style={[
                styles.navItem,
                isSupport && { backgroundColor: colors.surfaceElevated },
                { alignItems: isRTL ? 'flex-end' : 'flex-start' },
              ]}
            >
              <Text
                style={[
                  styles.navText,
                  {
                    color: isSupport ? colors.ink : colors.body,
                    fontFamily: isSupport ? FONTS.monoBold : FONTS.mono,
                  },
                ]}
              >
                04. {t.nav.support}
              </Text>
            </Pressable>
          </View>

          {/* Bottom 2-Column Quick Actions: Settings & Activity */}
          <View
            style={[
              styles.bottomRow,
              {
                borderTopColor: colors.hairline,
                flexDirection: isRTL ? 'row-reverse' : 'row',
              },
            ]}
          >
            <Pressable
              onPress={() => navigate('/settings')}
              style={[
                styles.bottomAction,
                isSettings && { backgroundColor: colors.surfaceElevated },
              ]}
            >
              <SettingsIcon size={16} color={isSettings ? colors.ink : colors.muted} />
              <Text
                style={[
                  styles.bottomActionText,
                  { color: isSettings ? colors.ink : colors.muted },
                ]}
              >
                {t.nav.settings}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                triggerHaptic('light');
                setMenuOpen(false);
                Linking.openURL('https://oxivdl.vercel.app/activity');
              }}
              style={styles.bottomAction}
            >
              <GithubGlyph size={16} color={colors.muted} />
              <Text style={[styles.bottomActionText, { color: colors.muted }]}>
                {t.nav.activity}
              </Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    zIndex: 50,
  },
  bar: {
    height: 60,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderStyle: 'dashed',
  },
  brandBtn: {
    alignItems: 'center',
    gap: 10,
  },
  brandWordmark: {
    fontFamily: FONTS.display,
    fontSize: 23,
    letterSpacing: -0.4,
  },
  menuToggle: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  twoLineIcon: {
    width: 22,
    height: 12,
    justifyContent: 'space-between',
  },
  hamburgerLine: {
    width: 22,
    height: 2,
    borderRadius: 2,
  },
  drawer: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    gap: 12,
  },
  navList: {
    gap: 4,
  },
  navItem: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  navText: {
    fontSize: 13,
    letterSpacing: 0.2,
  },
  subNavGroup: {
    borderStyle: 'dashed',
    marginVertical: 4,
    gap: 4,
  },
  subNavItem: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  subNavText: {
    fontSize: 12,
  },
  bottomRow: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  bottomAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 8,
  },
  bottomActionText: {
    fontFamily: FONTS.mono,
    fontSize: 13,
  },
});
