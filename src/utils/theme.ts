// src/utils/theme.ts

export const Colors = {
  // Backgrounds — matches Czkawka dark theme
  bg: '#1a1a2e',
  surface: '#16213e',
  card: '#1f2b47',
  elevated: '#243356',

  // Borders
  border: '#2d3a52',
  divider: '#263044',

  // Accent
  accent: '#4a9eff',
  accentDim: '#2d6bc7',
  success: '#4caf50',
  warning: '#ff9800',
  danger: '#f44336',
  dangerDim: '#b71c1c',

  // Text
  textPrimary: '#e8eaf6',
  textSecondary: '#8fa3c0',
  textMuted: '#4a5568',
  textOnAccent: '#ffffff',

  // File type colors
  photo: '#4CAF50',
  video: '#2196F3',
  audio: '#FF9800',
  document: '#9C27B0',
  other: '#607D8B',

  // Scan mode sidebar colors
  sidebarActive: '#4a9eff22',
  sidebarHover: '#ffffff08',

  // Selection
  selected: '#4a9eff33',
  selectedBorder: '#4a9eff',
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const Radius = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 20,
  full: 9999,
};

export const Typography = {
  h1: { fontSize: 24, fontWeight: '700' as const, color: Colors.textPrimary },
  h2: { fontSize: 20, fontWeight: '600' as const, color: Colors.textPrimary },
  h3: { fontSize: 16, fontWeight: '600' as const, color: Colors.textPrimary },
  body: { fontSize: 14, fontWeight: '400' as const, color: Colors.textPrimary },
  caption: { fontSize: 12, fontWeight: '400' as const, color: Colors.textSecondary },
  label: { fontSize: 11, fontWeight: '500' as const, color: Colors.textMuted, textTransform: 'uppercase' as const, letterSpacing: 0.8 },
};
