// src/components/ScanProgressOverlay.tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { Colors, Spacing, Radius, Typography } from '../utils/theme';
import { ProgressBar, Button } from './UI';
import { formatBytes, truncatePath } from '../utils/formatters';
import { ScanProgress } from '../types';

interface Props {
  progress: ScanProgress;
  isScanning: boolean;
  isPaused: boolean;
  onPause: () => void;
  onResume: () => void;
  onCancel: () => void;
}

const PHASE_LABELS: Record<string, string> = {
  idle:      'Idle',
  scanning:  'Scanning files...',
  hashing:   'Computing hashes...',
  grouping:  'Building groups...',
  complete:  'Scan complete',
  paused:    'Paused',
  cancelled: 'Cancelled',
  error:     'Error',
};

export const ScanProgressOverlay: React.FC<Props> = ({
  progress, isScanning, isPaused, onPause, onResume, onCancel,
}) => {
  const { phase, totalFiles, processedFiles, hashedFiles, currentPath, duplicatesFound, groupsFound, spaceSaveable } = progress;

  const scanProgress = totalFiles > 0 ? processedFiles / totalFiles : 0;
  const hashProgress = processedFiles > 0 ? hashedFiles / processedFiles : 0;

  const phaseColor =
    phase === 'complete' ? Colors.success :
    phase === 'error' || phase === 'cancelled' ? Colors.danger :
    phase === 'paused' ? Colors.warning :
    Colors.accent;

  return (
    <View style={styles.container}>
      {/* Phase indicator */}
      <View style={styles.phaseRow}>
        {isScanning && (
          <View style={[styles.pulseDot, { backgroundColor: phaseColor }]} />
        )}
        <Text style={[styles.phaseText, { color: phaseColor }]}>
          {PHASE_LABELS[phase] ?? phase}
        </Text>
      </View>

      {/* Current path */}
      {isScanning && currentPath ? (
        <Text style={styles.currentPath} numberOfLines={1}>
          {truncatePath(currentPath, 50)}
        </Text>
      ) : null}

      {/* Scan progress bar */}
      {totalFiles > 0 && (
        <View style={styles.progressSection}>
          <View style={styles.progressLabel}>
            <Text style={styles.progressText}>Files scanned</Text>
            <Text style={styles.progressText}>{processedFiles} / {totalFiles}</Text>
          </View>
          <ProgressBar progress={scanProgress} color={Colors.accent} height={6} />
        </View>
      )}

      {/* Hash progress bar */}
      {(phase === 'hashing') && hashedFiles > 0 && (
        <View style={styles.progressSection}>
          <View style={styles.progressLabel}>
            <Text style={styles.progressText}>Hashed</Text>
            <Text style={styles.progressText}>{hashedFiles} / {processedFiles}</Text>
          </View>
          <ProgressBar progress={hashProgress} color={Colors.warning} height={4} />
        </View>
      )}

      {/* Stats */}
      {(phase === 'complete' || groupsFound > 0) && (
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={[styles.statValue, { color: Colors.danger }]}>{groupsFound}</Text>
            <Text style={styles.statLabel}>Groups</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={[styles.statValue, { color: Colors.warning }]}>{duplicatesFound}</Text>
            <Text style={styles.statLabel}>Duplicates</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={[styles.statValue, { color: Colors.success }]}>{formatBytes(spaceSaveable)}</Text>
            <Text style={styles.statLabel}>Saveable</Text>
          </View>
        </View>
      )}

      {/* Controls */}
      {isScanning && (
        <View style={styles.controls}>
          {isPaused ? (
            <Button label="Resume" onPress={onResume} variant="primary" size="sm"
              icon={<FontAwesome name="play" size={11} color="#fff" />} />
          ) : (
            <Button label="Pause" onPress={onPause} variant="secondary" size="sm"
              icon={<FontAwesome name="pause" size={11} color={Colors.textPrimary} />} />
          )}
          <Button label="Cancel" onPress={onCancel} variant="danger" size="sm"
            icon={<FontAwesome name="times" size={11} color="#fff" />} />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 12,
  },
  phaseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  phaseText: {
    ...Typography.h3,
  },
  currentPath: {
    ...Typography.caption,
    color: Colors.textMuted,
    fontFamily: 'monospace',
  },
  progressSection: { gap: 6 },
  progressLabel: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressText: { ...Typography.caption },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.elevated,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 18, fontWeight: '700', marginBottom: 2 },
  statLabel: { ...Typography.caption, textAlign: 'center' },
  statDivider: { width: 1, height: 32, backgroundColor: Colors.border },
  controls: {
    flexDirection: 'row',
    gap: 10,
  },
});
