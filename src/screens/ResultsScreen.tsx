// src/screens/ResultsScreen.tsx
import React, { useState, useMemo, useCallback } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity, Alert,
} from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FontAwesome } from '@expo/vector-icons';

import { Colors, Spacing, Radius, Typography } from '../utils/theme';
import { useScanStore } from '../store/useScanStore';
import { DuplicateGroupItem } from '../components/DuplicateGroupItem';
import { MusicGroupItem } from '../components/MusicGroupItem';
import { ScanProgressOverlay } from '../components/ScanProgressOverlay';
import { EmptyState, Button, Badge, Chip } from '../components/UI';
import { formatBytes, pluralize } from '../utils/formatters';
import { DuplicateGroup, MusicDuplicateGroup } from '../types';
import { deleteFiles } from '../services/FileActions';
import { useScanner } from '../hooks/useScanner';

type FilterType = 'all' | 'photo' | 'video' | 'audio';
type SortType = 'wasted' | 'count' | 'size';

export const ResultsScreen: React.FC = () => {
  const {
    currentResult, progress, isScanning, isPaused,
    selectedFiles, selectSmartKeepNewest, selectSmartKeepOldest,
    selectSmartKeepReference, clearSelection,
    removeFilesFromGroup, activeScanMode,
  } = useScanStore();
  const { pauseScan, resumeScan, cancelScan } = useScanner();

  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');
  const [sort, setSort] = useState<SortType>('wasted');
  const [isDeleting, setIsDeleting] = useState(false);

  const isMusicMode = activeScanMode === 'musicDuplicates';

  // Filter & sort duplicate groups
  const filteredGroups = useMemo(() => {
    if (!currentResult) return [];
    let groups = currentResult.duplicateGroups;

    // Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      groups = groups.filter(g =>
        g.files.some(f => f.filename.toLowerCase().includes(q) || f.uri.toLowerCase().includes(q))
      );
    }

    // Media type filter
    if (filter !== 'all') {
      groups = groups.filter(g => g.files.some(f => f.mediaType === filter));
    }

    // Sort
    switch (sort) {
      case 'wasted': return [...groups].sort((a, b) => b.wastedSpace - a.wastedSpace);
      case 'count':  return [...groups].sort((a, b) => b.files.length - a.files.length);
      case 'size':   return [...groups].sort((a, b) => b.size - a.size);
      default:       return groups;
    }
  }, [currentResult, searchQuery, filter, sort]);

  const filteredMusicGroups = useMemo(() => {
    if (!currentResult) return [];
    let groups = currentResult.musicDuplicateGroups;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      groups = groups.filter(g =>
        g.files.some(f =>
          f.filename.toLowerCase().includes(q) ||
          f.title?.toLowerCase().includes(q) ||
          f.artist?.toLowerCase().includes(q)
        )
      );
    }
    return groups;
  }, [currentResult, searchQuery]);

  const totalSelected = selectedFiles.size;

  const handleDeleteSelected = useCallback(async (group?: DuplicateGroup) => {
    const filesToDelete = group
      ? group.files.filter(f => selectedFiles.has(f.id))
      : currentResult?.duplicateGroups.flatMap(g => g.files.filter(f => selectedFiles.has(f.id))) ?? [];

    if (filesToDelete.length === 0) {
      Alert.alert('No Files Selected', 'Tap duplicate files to select them for deletion.');
      return;
    }

    const totalSize = filesToDelete.reduce((acc, f) => acc + f.size, 0);

    Alert.alert(
      'Delete Files',
      `Delete ${filesToDelete.length} file${filesToDelete.length !== 1 ? 's' : ''} (${formatBytes(totalSize)})?\n\nThis action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setIsDeleting(true);
            const result = await deleteFiles(filesToDelete);
            setIsDeleting(false);

            // Remove deleted files from store
            if (currentResult && group) {
              removeFilesFromGroup(group.id, filesToDelete.map(f => f.id));
            } else if (currentResult) {
              for (const g of currentResult.duplicateGroups) {
                const deletedInGroup = g.files.filter(f => selectedFiles.has(f.id)).map(f => f.id);
                if (deletedInGroup.length > 0) removeFilesFromGroup(g.id, deletedInGroup);
              }
            }
            clearSelection();

            Alert.alert(
              'Done',
              `Deleted ${result.deletedCount} file(s), freed ${formatBytes(result.spaceFreed)}.` +
              (result.failedCount > 0 ? ` ${result.failedCount} failed.` : ''),
            );
          },
        },
      ]
    );
  }, [selectedFiles, currentResult, removeFilesFromGroup, clearSelection]);

  const handleMusicDeleteSelected = useCallback(async (group: MusicDuplicateGroup) => {
    const filesToDelete = group.files.filter(f => selectedFiles.has(f.id));
    if (filesToDelete.length === 0) return;
    const totalSize = filesToDelete.reduce((acc, f) => acc + f.size, 0);
    Alert.alert(
      'Delete Music Files',
      `Delete ${filesToDelete.length} file(s) (${formatBytes(totalSize)})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setIsDeleting(true);
            await deleteFiles(filesToDelete);
            setIsDeleting(false);
            clearSelection();
          },
        },
      ]
    );
  }, [selectedFiles, clearSelection]);

  const renderDuplicateGroup = useCallback(({ item }: { item: DuplicateGroup }) => (
    <DuplicateGroupItem group={item} onDeleteSelected={handleDeleteSelected} />
  ), [handleDeleteSelected]);

  const renderMusicGroup = useCallback(({ item }: { item: MusicDuplicateGroup }) => (
    <MusicGroupItem
      group={item}
      onDeleteSelected={handleMusicDeleteSelected}
      selectedFiles={selectedFiles}
      onToggleFile={(id) => useScanStore.getState().toggleFileSelection(id, item.id)}
    />
  ), [handleMusicDeleteSelected, selectedFiles]);

  // Empty / scanning state
  if (isScanning || progress.phase === 'paused') {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <Text style={styles.title}>Results</Text>
        </View>
        <View style={{ padding: Spacing.lg }}>
          <ScanProgressOverlay
            progress={progress}
            isScanning={isScanning}
            isPaused={isPaused}
            onPause={pauseScan}
            onResume={resumeScan}
            onCancel={cancelScan}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (!currentResult) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <Text style={styles.title}>Results</Text>
        </View>
        <EmptyState
          icon={<FontAwesome name="search" size={48} color={Colors.textMuted} />}
          title="No scan results yet"
          subtitle="Go to the Scan tab and press Search to find duplicate files."
        />
      </SafeAreaView>
    );
  }

  const hasResults = isMusicMode
    ? filteredMusicGroups.length > 0
    : filteredGroups.length > 0;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Results</Text>
          <Text style={styles.subtitle}>
            {isMusicMode
              ? `${currentResult.musicDuplicateGroups.length} music groups · ${formatBytes(currentResult.totalWastedSpace)} saveable`
              : `${currentResult.totalGroups} groups · ${currentResult.totalDuplicates} duplicates · ${formatBytes(currentResult.totalWastedSpace)} saveable`}
          </Text>
        </View>
        {totalSelected > 0 && (
          <Badge label={`${totalSelected} selected`} color={Colors.accent} />
        )}
      </View>

      {/* Search */}
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <FontAwesome name="search" size={13} color={Colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by filename..."
            placeholderTextColor={Colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <FontAwesome name="times-circle" size={14} color={Colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Filter chips */}
      {!isMusicMode && (
        <View style={styles.filterRow}>
          {(['all', 'photo', 'video', 'audio'] as FilterType[]).map(f => (
            <Chip key={f} label={f.charAt(0).toUpperCase() + f.slice(1)} selected={filter === f} onPress={() => setFilter(f)} />
          ))}
          <View style={{ flex: 1 }} />
          {(['wasted', 'count', 'size'] as SortType[]).map(s => (
            <Chip key={s} label={s.charAt(0).toUpperCase() + s.slice(1)} selected={sort === s} onPress={() => setSort(s)} />
          ))}
        </View>
      )}

      {/* Smart selection toolbar */}
      <View style={styles.smartRow}>
        <Text style={styles.smartLabel}>Smart Select:</Text>
        <TouchableOpacity onPress={selectSmartKeepNewest} style={styles.smartBtn}>
          <Text style={styles.smartBtnText}>Newest</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={selectSmartKeepOldest} style={styles.smartBtn}>
          <Text style={styles.smartBtnText}>Oldest</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={clearSelection} style={styles.smartBtn}>
          <Text style={styles.smartBtnText}>Clear</Text>
        </TouchableOpacity>
      </View>

      {/* Results list */}
      {hasResults ? (
        isMusicMode ? (
          <FlashList
            data={filteredMusicGroups}
            renderItem={renderMusicGroup}
            estimatedItemSize={150}
            contentContainerStyle={styles.list}
            keyExtractor={item => item.id}
          />
        ) : (
          <FlashList
            data={filteredGroups}
            renderItem={renderDuplicateGroup}
            estimatedItemSize={200}
            contentContainerStyle={styles.list}
            keyExtractor={item => item.id}
          />
        )
      ) : (
        <EmptyState
          icon={<FontAwesome name="check-circle" size={48} color={Colors.success} />}
          title="No duplicates found"
          subtitle="Your files are all unique for the selected filter."
        />
      )}

      {/* Bottom action bar */}
      {totalSelected > 0 && (
        <View style={styles.actionBar}>
          <Text style={styles.actionBarText}>
            {pluralize(totalSelected, 'file')} selected ·{' '}
            {formatBytes(
              (currentResult.duplicateGroups.flatMap(g => g.files.filter(f => selectedFiles.has(f.id))))
                .reduce((acc, f) => acc + f.size, 0)
            )}
          </Text>
          <Button
            label={isDeleting ? 'Deleting...' : 'Delete Selected'}
            onPress={() => handleDeleteSelected()}
            variant="danger"
            size="sm"
            loading={isDeleting}
            icon={<FontAwesome name="trash" size={12} color="#fff" />}
          />
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  title: { ...Typography.h2 },
  subtitle: { ...Typography.caption, marginTop: 2 },
  searchRow: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  searchInput: {
    flex: 1,
    ...Typography.body,
    color: Colors.textPrimary,
    height: 22,
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
    flexWrap: 'wrap',
    gap: 4,
  },
  smartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
    gap: 6,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  smartLabel: { ...Typography.caption, marginRight: 4 },
  smartBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    backgroundColor: Colors.elevated,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  smartBtnText: { fontSize: 11, color: Colors.textSecondary, fontWeight: '500' },
  list: { padding: Spacing.md },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  actionBarText: { ...Typography.caption },
});
