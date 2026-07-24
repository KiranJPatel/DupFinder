// src/screens/CleanupScreen.tsx
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Alert, TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FontAwesome } from '@expo/vector-icons';
import { Colors, Spacing, Radius, Typography } from '../utils/theme';
import { useScanStore } from '../store/useScanStore';
import { useDirectoryStore } from '../store/useDirectoryStore';
import { Button, Card, StatCard, Divider, EmptyState } from '../components/UI';
import { formatBytes, formatDate, pluralize } from '../utils/formatters';
import { deleteFiles, clearTrash, getTrashSize } from '../services/FileActions';
import { getCleanupHistory } from '../db/database';
import { CleanupAction } from '../types';

export const CleanupScreen: React.FC = () => {
  const { currentResult, selectedFiles, clearSelection, selectSmartKeepNewest, selectSmartKeepOldest, selectSmartKeepReference } = useScanStore();
  const { getReferenceDirectories } = useDirectoryStore();
  const [cleanupHistory, setCleanupHistory] = useState<CleanupAction[]>([]);
  const [trashSize, setTrashSize] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    const [history, trash] = await Promise.all([
      getCleanupHistory(),
      getTrashSize(),
    ]);
    setCleanupHistory(history);
    setTrashSize(trash);
  };

  const totalSelected = selectedFiles.size;
  const groups = currentResult?.duplicateGroups ?? [];
  const totalGroups = groups.length;
  const totalDuplicates = groups.reduce((acc, g) => acc + g.files.length - 1, 0);
  const totalWastedSpace = groups.reduce((acc, g) => acc + g.wastedSpace, 0);
  const selectedSize = groups
    .flatMap(g => g.files.filter(f => selectedFiles.has(f.id)))
    .reduce((acc, f) => acc + f.size, 0);

  const handleBulkDelete = useCallback(async () => {
    if (totalSelected === 0) {
      Alert.alert('No Selection', 'Use Smart Select or tap files in Results to select them.');
      return;
    }

    const filesToDelete = groups.flatMap(g => g.files.filter(f => selectedFiles.has(f.id)));

    Alert.alert(
      'Confirm Delete',
      `Permanently delete ${totalSelected} files (${formatBytes(selectedSize)})?\n\nThis cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setIsProcessing(true);
            const result = await deleteFiles(filesToDelete);
            setIsProcessing(false);
            clearSelection();
            await loadData();
            Alert.alert(
              'Cleanup Complete',
              `✓ Deleted: ${result.deletedCount} files\n` +
              `✓ Freed: ${formatBytes(result.spaceFreed)}` +
              (result.failedCount > 0 ? `\n⚠ Failed: ${result.failedCount}` : '')
            );
          },
        },
      ]
    );
  }, [totalSelected, selectedSize, groups, selectedFiles, clearSelection]);

  const handleSmartSelectAndDelete = async (strategy: 'newest' | 'oldest' | 'reference') => {
    switch (strategy) {
      case 'newest': selectSmartKeepNewest(); break;
      case 'oldest': selectSmartKeepOldest(); break;
      case 'reference':
        const refs = getReferenceDirectories().map(d => d.uri);
        selectSmartKeepReference(refs);
        break;
    }
    Alert.alert('Smart Selection', `Files selected. Review in Results tab, then return here to delete.`);
  };

  const handleClearTrash = async () => {
    Alert.alert('Clear Trash', `Delete ${formatBytes(trashSize)} from trash?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear',
        style: 'destructive',
        onPress: async () => {
          await clearTrash();
          setTrashSize(0);
          Alert.alert('Done', 'Trash cleared.');
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Cleanup</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Stats overview */}
        {currentResult ? (
          <View style={styles.statsGrid}>
            <StatCard
              label="Duplicate Groups"
              value={totalGroups}
              color={Colors.accent}
              icon={<FontAwesome name="copy" size={14} color={Colors.accent} />}
            />
            <StatCard
              label="Duplicate Files"
              value={totalDuplicates}
              color={Colors.warning}
              icon={<FontAwesome name="files-o" size={14} color={Colors.warning} />}
            />
            <StatCard
              label="Space to Recover"
              value={formatBytes(totalWastedSpace)}
              color={Colors.success}
              icon={<FontAwesome name="hdd-o" size={14} color={Colors.success} />}
            />
            {totalSelected > 0 && (
              <StatCard
                label="Selected to Delete"
                value={`${totalSelected} (${formatBytes(selectedSize)})`}
                color={Colors.danger}
                icon={<FontAwesome name="trash" size={14} color={Colors.danger} />}
              />
            )}
          </View>
        ) : (
          <EmptyState
            icon={<FontAwesome name="trash-o" size={40} color={Colors.textMuted} />}
            title="No scan results"
            subtitle="Run a scan to find duplicates to clean up"
          />
        )}

        {currentResult && (
          <>
            <Divider style={{ marginVertical: Spacing.md }} />

            {/* Smart Selection */}
            <Text style={styles.sectionTitle}>Smart Selection</Text>
            <Card style={styles.actionCard}>
              <Text style={styles.actionDesc}>
                Automatically select which files to delete based on a strategy,
                keeping the "best" copy of each group.
              </Text>
              <View style={styles.actionBtns}>
                <TouchableOpacity
                  style={styles.strategyBtn}
                  onPress={() => handleSmartSelectAndDelete('newest')}
                >
                  <FontAwesome name="clock-o" size={16} color={Colors.accent} />
                  <Text style={styles.strategyBtnTitle}>Keep Newest</Text>
                  <Text style={styles.strategyBtnDesc}>Delete older duplicates</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.strategyBtn}
                  onPress={() => handleSmartSelectAndDelete('oldest')}
                >
                  <FontAwesome name="history" size={16} color={Colors.warning} />
                  <Text style={styles.strategyBtnTitle}>Keep Oldest</Text>
                  <Text style={styles.strategyBtnDesc}>Delete newer duplicates</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.strategyBtn}
                  onPress={() => handleSmartSelectAndDelete('reference')}
                >
                  <FontAwesome name="star" size={16} color={Colors.success} />
                  <Text style={styles.strategyBtnTitle}>Keep Reference</Text>
                  <Text style={styles.strategyBtnDesc}>Protect reference folders</Text>
                </TouchableOpacity>
              </View>
            </Card>

            <Divider style={{ marginVertical: Spacing.md }} />

            {/* Delete actions */}
            <Text style={styles.sectionTitle}>Delete Actions</Text>
            <Card style={{ gap: 10 }}>
              <Button
                label={`Delete ${totalSelected > 0 ? `${totalSelected} Selected Files` : 'Selected Files'}`}
                onPress={handleBulkDelete}
                variant={totalSelected > 0 ? 'danger' : 'secondary'}
                loading={isProcessing}
                disabled={totalSelected === 0 || isProcessing}
                icon={<FontAwesome name="trash" size={14} color={totalSelected > 0 ? '#fff' : Colors.textMuted} />}
              />
              {totalSelected > 0 && (
                <Text style={styles.selectionInfo}>
                  {pluralize(totalSelected, 'file')} · {formatBytes(selectedSize)} will be freed
                </Text>
              )}
              <Button
                label="Clear Selection"
                onPress={clearSelection}
                variant="ghost"
                size="sm"
                disabled={totalSelected === 0}
              />
            </Card>
          </>
        )}

        {/* Trash */}
        {trashSize > 0 && (
          <>
            <Divider style={{ marginVertical: Spacing.md }} />
            <Text style={styles.sectionTitle}>Trash</Text>
            <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
              <FontAwesome name="trash-o" size={20} color={Colors.warning} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.trashTitle}>Files in trash</Text>
                <Text style={styles.trashSize}>{formatBytes(trashSize)}</Text>
              </View>
              <Button label="Clear" onPress={handleClearTrash} variant="danger" size="sm" />
            </Card>
          </>
        )}

        {/* Cleanup history */}
        {cleanupHistory.length > 0 && (
          <>
            <Divider style={{ marginVertical: Spacing.md }} />
            <Text style={styles.sectionTitle}>Cleanup History</Text>
            {cleanupHistory.map(action => (
              <Card key={action.id} style={styles.historyItem}>
                <View style={styles.historyRow}>
                  <FontAwesome
                    name={action.action === 'trash' ? 'trash-o' : 'times-circle'}
                    size={14}
                    color={Colors.danger}
                  />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={styles.historyTitle}>
                      {action.action === 'trash' ? 'Moved to Trash' : 'Deleted'} · {pluralize(action.fileCount, 'file')}
                    </Text>
                    <Text style={styles.historyMeta}>
                      {formatBytes(action.spaceFreed)} freed · {formatDate(action.timestamp)}
                    </Text>
                  </View>
                  {action.undone && (
                    <View style={styles.undoneBadge}>
                      <Text style={styles.undoneText}>Undone</Text>
                    </View>
                  )}
                </View>
              </Card>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  title: { ...Typography.h2 },
  content: { padding: Spacing.lg, gap: Spacing.sm },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  sectionTitle: { ...Typography.label, marginBottom: Spacing.sm, marginTop: Spacing.sm },
  actionCard: { gap: 16 },
  actionDesc: { ...Typography.body, color: Colors.textSecondary, lineHeight: 20 },
  actionBtns: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  strategyBtn: {
    flex: 1,
    minWidth: 90,
    backgroundColor: Colors.elevated,
    borderRadius: Radius.md,
    padding: Spacing.md,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  strategyBtnTitle: { ...Typography.body, fontWeight: '600', textAlign: 'center' },
  strategyBtnDesc: { ...Typography.caption, textAlign: 'center' },
  selectionInfo: { ...Typography.caption, color: Colors.textSecondary, textAlign: 'center' },
  trashTitle: { ...Typography.body, fontWeight: '500' },
  trashSize: { ...Typography.caption, color: Colors.warning },
  historyItem: { marginBottom: Spacing.sm, padding: Spacing.md },
  historyRow: { flexDirection: 'row', alignItems: 'center' },
  historyTitle: { ...Typography.body, fontWeight: '500' },
  historyMeta: { ...Typography.caption, marginTop: 2 },
  undoneBadge: {
    backgroundColor: Colors.textMuted + '33',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  undoneText: { fontSize: 10, color: Colors.textMuted },
});
