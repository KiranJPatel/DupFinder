// src/components/ScanModeSidebar.tsx
import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { ScanMode, SCAN_MODE_INFO } from '../types';
import { Colors, Spacing, Radius, Typography } from '../utils/theme';
import { useScanStore } from '../store/useScanStore';

interface Props {
  onSelect: (mode: ScanMode) => void;
}

const MODES: ScanMode[] = [
  'duplicateFiles',
  'emptyDirectories',
  'bigFiles',
  'emptyFiles',
  'temporaryFiles',
  'similarImages',
  'similarVideos',
  'musicDuplicates',
  'brokenFiles',
];

const MODE_COLORS: Record<ScanMode, string> = {
  duplicateFiles:   Colors.accent,
  emptyDirectories: '#9E9E9E',
  bigFiles:         Colors.warning,
  emptyFiles:       '#607D8B',
  temporaryFiles:   '#FF5722',
  similarImages:    Colors.photo,
  similarVideos:    Colors.video,
  musicDuplicates:  Colors.audio,
  brokenFiles:      Colors.danger,
};

export const ScanModeSidebar: React.FC<Props> = ({ onSelect }) => {
  const { activeScanMode, setActiveScanMode, currentResult } = useScanStore();

  const handleSelect = (mode: ScanMode) => {
    setActiveScanMode(mode);
    onSelect(mode);
  };

  // Count results per mode
  const getResultCount = (mode: ScanMode): number | null => {
    if (!currentResult || currentResult.scanMode !== mode) return null;
    return mode === 'musicDuplicates'
      ? currentResult.musicDuplicateGroups.length
      : currentResult.totalGroups;
  };

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {MODES.map(mode => {
          const info = SCAN_MODE_INFO[mode];
          const isActive = activeScanMode === mode;
          const count = getResultCount(mode);
          const color = MODE_COLORS[mode];

          return (
            <TouchableOpacity
              key={mode}
              onPress={() => handleSelect(mode)}
              style={[styles.item, isActive && styles.itemActive]}
              activeOpacity={0.75}
            >
              {isActive && <View style={[styles.activeBar, { backgroundColor: color }]} />}
              <FontAwesome
                name={info.icon as any}
                size={14}
                color={isActive ? color : Colors.textMuted}
                style={{ width: 18 }}
              />
              <Text
                style={[styles.label, isActive && { color: Colors.textPrimary }]}
                numberOfLines={1}
              >
                {info.label}
              </Text>
              {count !== null && count > 0 && (
                <View style={[styles.countBadge, { backgroundColor: color + '33' }]}>
                  <Text style={[styles.countText, { color }]}>{count}</Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: 150,
    backgroundColor: Colors.surface,
    borderRightWidth: 1,
    borderRightColor: Colors.border,
    paddingVertical: Spacing.sm,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    marginHorizontal: Spacing.sm,
    marginVertical: 1,
    borderRadius: Radius.sm,
    gap: 8,
    position: 'relative',
  },
  itemActive: {
    backgroundColor: Colors.sidebarActive,
  },
  activeBar: {
    position: 'absolute',
    left: -8,
    top: 6,
    bottom: 6,
    width: 3,
    borderRadius: 2,
  },
  label: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
    color: Colors.textSecondary,
  },
  countBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 8,
  },
  countText: {
    fontSize: 10,
    fontWeight: '700',
  },
});
