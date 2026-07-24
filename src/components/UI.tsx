// src/components/UI.tsx
import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ActivityIndicator,
  Switch, ViewStyle, TextStyle,
} from 'react-native';
import { Colors, Spacing, Radius, Typography } from '../utils/theme';

// ─── Button ───────────────────────────────────────────────────────────────────
interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
}

export const Button: React.FC<ButtonProps> = ({
  label, onPress, variant = 'primary', size = 'md',
  disabled, loading, icon, style,
}) => {
  const bgMap = {
    primary: Colors.accent,
    secondary: Colors.elevated,
    danger: Colors.danger,
    ghost: 'transparent',
  };
  const textMap = {
    primary: '#fff',
    secondary: Colors.textPrimary,
    danger: '#fff',
    ghost: Colors.textSecondary,
  };
  const padMap = { sm: 8, md: 12, lg: 16 };
  const fontMap = { sm: 12, md: 14, lg: 16 };

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.75}
      style={[
        styles.btn,
        { backgroundColor: bgMap[variant], paddingVertical: padMap[size], paddingHorizontal: padMap[size] + 8 },
        (disabled || loading) && styles.btnDisabled,
        variant === 'ghost' && styles.btnGhost,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={textMap[variant]} />
      ) : (
        <View style={styles.btnInner}>
          {icon && <View style={{ marginRight: 6 }}>{icon}</View>}
          <Text style={[styles.btnText, { color: textMap[variant], fontSize: fontMap[size] }]}>
            {label}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

// ─── Card ─────────────────────────────────────────────────────────────────────
interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  onPress?: () => void;
}
export const Card: React.FC<CardProps> = ({ children, style, onPress }) => {
  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.8} onPress={onPress} style={[styles.card, style]}>
        {children}
      </TouchableOpacity>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
};

// ─── Badge ────────────────────────────────────────────────────────────────────
interface BadgeProps {
  label: string | number;
  color?: string;
  textColor?: string;
  style?: ViewStyle;
}
export const Badge: React.FC<BadgeProps> = ({
  label, color = Colors.accent, textColor = '#fff', style,
}) => (
  <View style={[styles.badge, { backgroundColor: color + '33' }, style]}>
    <Text style={[styles.badgeText, { color }]}>{label}</Text>
  </View>
);

// ─── SectionHeader ───────────────────────────────────────────────────────────
interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}
export const SectionHeader: React.FC<SectionHeaderProps> = ({ title, subtitle, right }) => (
  <View style={styles.sectionHeader}>
    <View style={{ flex: 1 }}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {subtitle && <Text style={styles.sectionSubtitle}>{subtitle}</Text>}
    </View>
    {right}
  </View>
);

// ─── Divider ──────────────────────────────────────────────────────────────────
export const Divider: React.FC<{ style?: ViewStyle }> = ({ style }) => (
  <View style={[styles.divider, style]} />
);

// ─── ToggleRow ────────────────────────────────────────────────────────────────
interface ToggleRowProps {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
}
export const ToggleRow: React.FC<ToggleRowProps> = ({ label, description, value, onValueChange }) => (
  <View style={styles.toggleRow}>
    <View style={{ flex: 1, marginRight: 12 }}>
      <Text style={styles.toggleLabel}>{label}</Text>
      {description && <Text style={styles.toggleDesc}>{description}</Text>}
    </View>
    <Switch
      value={value}
      onValueChange={onValueChange}
      trackColor={{ false: Colors.border, true: Colors.accent }}
      thumbColor={value ? '#fff' : Colors.textSecondary}
    />
  </View>
);

// ─── EmptyState ───────────────────────────────────────────────────────────────
interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}
export const EmptyState: React.FC<EmptyStateProps> = ({ icon, title, subtitle, action }) => (
  <View style={styles.emptyState}>
    {icon && <View style={styles.emptyIcon}>{icon}</View>}
    <Text style={styles.emptyTitle}>{title}</Text>
    {subtitle && <Text style={styles.emptySubtitle}>{subtitle}</Text>}
    {action && <View style={{ marginTop: 16 }}>{action}</View>}
  </View>
);

// ─── ProgressBar ─────────────────────────────────────────────────────────────
interface ProgressBarProps {
  progress: number; // 0–1
  color?: string;
  height?: number;
  style?: ViewStyle;
}
export const ProgressBar: React.FC<ProgressBarProps> = ({
  progress, color = Colors.accent, height = 4, style,
}) => (
  <View style={[styles.progressBg, { height }, style]}>
    <View
      style={[
        styles.progressFill,
        { width: `${Math.min(Math.max(progress * 100, 0), 100)}%`, backgroundColor: color, height },
      ]}
    />
  </View>
);

// ─── Chip ─────────────────────────────────────────────────────────────────────
interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  style?: ViewStyle;
}
export const Chip: React.FC<ChipProps> = ({ label, selected, onPress, style }) => (
  <TouchableOpacity
    onPress={onPress}
    activeOpacity={0.75}
    style={[styles.chip, selected && styles.chipSelected, style]}
  >
    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
  </TouchableOpacity>
);

// ─── StatCard ─────────────────────────────────────────────────────────────────
interface StatCardProps {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
  color?: string;
}
export const StatCard: React.FC<StatCardProps> = ({ label, value, icon, color = Colors.accent }) => (
  <View style={[styles.statCard, { borderLeftColor: color }]}>
    {icon && <View style={[styles.statIcon, { backgroundColor: color + '22' }]}>{icon}</View>}
    <View style={{ flex: 1 }}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  </View>
);

// ─── CheckBox ─────────────────────────────────────────────────────────────────
interface CheckBoxProps {
  value: boolean;
  onValueChange: (v: boolean) => void;
  label?: string;
  style?: ViewStyle;
}
export const CheckBox: React.FC<CheckBoxProps> = ({ value, onValueChange, label, style }) => (
  <TouchableOpacity
    onPress={() => onValueChange(!value)}
    style={[styles.checkboxRow, style]}
    activeOpacity={0.75}
  >
    <View style={[styles.checkbox, value && styles.checkboxChecked]}>
      {value && <Text style={styles.checkmark}>✓</Text>}
    </View>
    {label && <Text style={styles.checkboxLabel}>{label}</Text>}
  </TouchableOpacity>
);

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  btn: {
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnInner: { flexDirection: 'row', alignItems: 'center' },
  btnText: { fontWeight: '600' },
  btnDisabled: { opacity: 0.5 },
  btnGhost: { borderWidth: 1, borderColor: Colors.border },

  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
  },

  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  badgeText: { fontSize: 11, fontWeight: '600' },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  sectionTitle: { ...Typography.h3, marginBottom: 2 },
  sectionSubtitle: { ...Typography.caption },

  divider: { height: 1, backgroundColor: Colors.divider, marginVertical: Spacing.sm },

  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  toggleLabel: { ...Typography.body, marginBottom: 2 },
  toggleDesc: { ...Typography.caption },

  emptyState: { alignItems: 'center', justifyContent: 'center', padding: Spacing.xxl, flex: 1 },
  emptyIcon: { marginBottom: Spacing.lg },
  emptyTitle: { ...Typography.h2, textAlign: 'center', marginBottom: 8 },
  emptySubtitle: { ...Typography.body, color: Colors.textSecondary, textAlign: 'center' },

  progressBg: { backgroundColor: Colors.border, borderRadius: Radius.full, overflow: 'hidden' },
  progressFill: { borderRadius: Radius.full },

  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    marginRight: 8,
  },
  chipSelected: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  chipText: { fontSize: 12, fontWeight: '500', color: Colors.textSecondary },
  chipTextSelected: { color: '#fff' },

  statCard: {
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    padding: Spacing.md,
    borderLeftWidth: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  statIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  statValue: { fontSize: 18, fontWeight: '700' },
  statLabel: { fontSize: 11, color: Colors.textSecondary, marginTop: 2 },

  checkboxRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
  },
  checkboxChecked: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  checkmark: { color: '#fff', fontSize: 12, fontWeight: '700' },
  checkboxLabel: { ...Typography.body },
});
