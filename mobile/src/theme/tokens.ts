export type ThemeMode = 'dark' | 'light';

export interface ThemeColors {
  canvas: string;
  surfaceCard: string;
  surfaceElevated: string;
  hairline: string;
  hairlineStrong: string;
  ink: string;
  body: string;
  muted: string;
  btnPrimaryBg: string;
  btnPrimaryFg: string;
  // Controlled semantic exceptions per Oxiv Monochrome Gridlines spec
  warning: string;
  warningBg: string;
  warningBorder: string;
  error: string;
  errorBg: string;
  errorBorder: string;
  success: string;
  successBg: string;
  overlayDark: string;
  overlayBorder: string;
}

export const DARK_COLORS: ThemeColors = {
  canvas: '#141414',
  surfaceCard: '#1c1c1c',
  surfaceElevated: '#222222',
  hairline: '#333333',
  hairlineStrong: '#454545',
  ink: '#ededed',
  body: '#b4b4b4',
  muted: '#8a8a8a',
  btnPrimaryBg: '#ededed',
  btnPrimaryFg: '#141414',
  warning: '#f59e0b',
  warningBg: 'rgba(245, 158, 11, 0.10)',
  warningBorder: 'rgba(245, 158, 11, 0.25)',
  error: '#f43f5e',
  errorBg: 'rgba(244, 63, 94, 0.10)',
  errorBorder: 'rgba(244, 63, 94, 0.25)',
  success: '#34d399',
  successBg: 'rgba(52, 211, 153, 0.12)',
  overlayDark: 'rgba(0, 0, 0, 0.72)',
  overlayBorder: 'rgba(255, 255, 255, 0.2)',
};

export const LIGHT_COLORS: ThemeColors = {
  canvas: '#f8f8fb',
  surfaceCard: '#ffffff',
  surfaceElevated: '#efeff5',
  hairline: '#dcdce2',
  hairlineStrong: '#bfbfc8',
  ink: '#1a1a1a',
  body: '#555555',
  muted: '#888888',
  btnPrimaryBg: '#1a1a1a',
  btnPrimaryFg: '#f8f8fb',
  warning: '#d97706',
  warningBg: 'rgba(217, 119, 6, 0.10)',
  warningBorder: 'rgba(217, 119, 6, 0.25)',
  error: '#e11d48',
  errorBg: 'rgba(225, 29, 72, 0.10)',
  errorBorder: 'rgba(225, 29, 72, 0.25)',
  success: '#059669',
  successBg: 'rgba(5, 150, 105, 0.10)',
  overlayDark: 'rgba(0, 0, 0, 0.72)',
  overlayBorder: 'rgba(255, 255, 255, 0.22)',
};

export const FONTS = {
  display: 'Newsreader_700Bold',
  displaySemi: 'Newsreader_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
  bodyBold: 'Inter_700Bold',
  mono: 'JetBrainsMono_400Regular',
  monoMedium: 'JetBrainsMono_500Medium',
  monoBold: 'JetBrainsMono_700Bold',
} as const;
