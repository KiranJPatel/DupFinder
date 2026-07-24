// src/screens/ScanScreen.tsx
import React, { useEffect, useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, Platform, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FontAwesome } from '@expo/vector-icons';
import * as MediaLibrary from 'expo-media-library';

import { Colors, Spacing, Radius, Typography } from '../utils/theme';
import { useDirectoryStore } from '../store/useDirectoryStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useScanStore } from '../store/useScanStore';
import { useScanner } from '../hooks/useScanner';
import { ScanModeSidebar } from '../components/ScanModeSidebar';
import { DirectoryItem } from '../components/DirectoryItem';
import { ScanProgressOverlay } from '../components/ScanProgressOverlay';
import { Button, Chip, Divider, ToggleRow } from '../components/UI';
import { ScanMode, SCAN_MODE_INFO } from '../types';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { RootTabParamList } from '../navigation/Navigator';

type Props = BottomTabScreenProps<RootTabParamList, 'Scan'>;

export const ScanScreen: React.FC<Props> = ({ navigation }) => {
  const { directories, addDirectory, removeDirectory, loadDirectories } = useDirectoryStore();
  const { settings, setCheckMethod, setHashType, setRecursive } = useSettingsStore();
  const { progress, isScanning, isPaused, activeScanMode, setActiveScanMode } = useScanStore();
  const { startNewScan, pauseScan, resumeScan, cancelScan } = useScanner();
  const [isLoadingAlbums, setIsLoadingAlbums] = useState(false);

  useEffect(() => {
    loadDirectories();
  }, []);

  // ─── Add directory via MediaLibrary album picker (Android-safe) ────────────
  const handleAddDirectory = useCallback(async () => {
    setIsLoadingAlbums(true);
    try {
      // Always use MediaLibrary albums — this works correctly on both Android & iOS
      const { status } = await MediaLibrary.getPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permission Required',
          'Media library permission is needed to browse albums.',
          [{ text: 'OK' }]
        );
        setIsLoadingAlbums(false);
        return;
      }

      const albums = await MediaLibrary.getAlbumsAsync({ includeSmartAlbums: true });
      setIsLoadingAlbums(false);

      if (albums.length === 0) {
        // No albums — add the catch-all media source
        Alert.alert('No Albums Found', 'No media albums found. Adding all media library as scan source.', [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Add All Media',
            onPress: () => addDirectory({
              uri: 'media://all',
              displayName: 'All Media Library',
              isReference: false,
              isExcluded: false,
              recursive: true,
            }),
          },
        ]);
        return;
      }

      // Sort albums by asset count descending
      const sorted = [...albums].sort((a, b) => (b.assetCount ?? 0) - (a.assetCount ?? 0));

      // Build alert options (max 7 specific albums + All Media + Cancel)
      const albumOptions = sorted.slice(0, 7).map(album => ({
        text: `📁 ${album.title} (${album.assetCount ?? '?'} files)`,
        onPress: () => {
          addDirectory({
            uri: `album://${album.id}`,
            displayName: album.title,
            isReference: false,
            isExcluded: false,
            recursive: settings.recursive,
          });
        },
      }));

      Alert.alert(
        'Select Source to Scan',
        `Found ${albums.length} album(s). Choose which to scan:`,
        [
          {
            text: '📷 All Media Library',
            onPress: () => addDirectory({
              uri: 'media://all',
              displayName: 'All Media Library',
              isReference: false,
              isExcluded: false,
              recursive: true,
            }),
          },
          ...albumOptions,
          { text: 'Cancel', style: 'cancel' },
        ]
      );
    } catch (e: any) {
      setIsLoadingAlbums(false);
      Alert.alert('Error', `Failed to load albums: ${e?.message ?? 'Unknown error'}`);
    }
  }, [settings.recursive, addDirectory]);

  const handleScan = useCallback(async () => {
    if (isScanning) return;
    startNewScan(activeScanMode);
    // Navigate to results
    setTimeout(() => navigation.navigate('Results'), 600);
  }, [isScanning, startNewScan, activeScanMode, navigation]);

  const handleModeSelect = (mode: ScanMode) => {
    setActiveScanMode(mode);
  };

  const modeInfo = SCAN_MODE_INFO[activeScanMode];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* ── Top toolbar ── */}
      <View style={styles.toolbar}>
        <View style={styles.toolbarLeft}>
          <Text style={styles.appTitle}>DupFinder</Text>
          <View style={styles.versionBadge}>
            <Text style={styles.appVersion}>v1.0</Text>
          </View>
        </View>
        <Text style={styles.modeLabel}>{modeInfo.label}</Text>
      </View>

      {/* ── Tab strip ── */}
      <View style={styles.tabRow}>
        <View style={[styles.tab, styles.tabActive]}>
          <Text style={styles.tabTextActive}>Included Directories</Text>
        </View>
        <View style={styles.tab}>
          <Text style={styles.tabText}>Excluded</Text>
        </View>
        <View style={styles.tab}>
          <Text style={styles.tabText}>Config</Text>
        </View>
      </View>

      {/* ── Body: sidebar + main panel ── */}
      <View style={styles.body}>
        <ScanModeSidebar onSelect={handleModeSelect} />

        <View style={styles.mainPanel}>
          {/* Directory action buttons */}
          <View style={styles.dirToolbar}>
            <TouchableOpacity
              style={styles.dirBtn}
              onPress={handleAddDirectory}
              disabled={isLoadingAlbums}
            >
              {isLoadingAlbums
                ? <ActivityIndicator size="small" color={Colors.success} />
                : <FontAwesome name="plus-circle" size={13} color={Colors.success} />}
              <Text style={styles.dirBtnText}>Add</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.dirBtn}
              onPress={() => {
                if (directories.length === 0) {
                  Alert.alert('No Directories', 'Add a directory first.');
                  return;
                }
                Alert.alert(
                  'Remove Directory',
                  'Which directory would you like to remove?',
                  [
                    ...directories.map(d => ({
                      text: d.displayName,
                      onPress: () => removeDirectory(d.id),
                    })),
                    { text: 'Cancel', style: 'cancel' as const },
                  ]
                );
              }}
            >
              <FontAwesome name="minus-circle" size={13} color={Colors.danger} />
              <Text style={styles.dirBtnText}>Remove</Text>
            </TouchableOpacity>
          </View>

          <Divider />

          {/* Column headers */}
          <View style={styles.dirHeader}>
            <Text style={styles.dirHeaderText}>Folders to Search</Text>
            <Text style={styles.dirHeaderText}>Reference</Text>
          </View>

          {/* Directory list */}
          <ScrollView
            style={styles.dirList}
            contentContainerStyle={{ padding: Spacing.sm, paddingBottom: Spacing.xl }}
            showsVerticalScrollIndicator={false}
          >
            {directories.length === 0 ? (
              <View style={styles.emptyDirs}>
                <FontAwesome name="folder-open-o" size={40} color={Colors.textMuted} />
                <Text style={styles.emptyDirsText}>No directories added</Text>
                <Text style={styles.emptyDirsSubtext}>
                  Tap Add to choose albums from your media library
                </Text>
                <TouchableOpacity
                  style={styles.quickAddBtn}
                  onPress={() => addDirectory({
                    uri: 'media://all',
                    displayName: 'All Media Library',
                    isReference: false,
                    isExcluded: false,
                    recursive: true,
                  })}
                >
                  <FontAwesome name="photo" size={13} color={Colors.accent} />
                  <Text style={styles.quickAddBtnText}>Quick Add — All Media</Text>
                </TouchableOpacity>
              </View>
            ) : (
              directories.map(dir => (
                <DirectoryItem key={dir.id} directory={dir} />
              ))
            )}
          </ScrollView>

          <Divider />

          {/* ── Check method ── */}
          <View style={styles.methodRow}>
            <Text style={styles.methodLabel}>Check method</Text>
            <View style={styles.chips}>
              {(['hash', 'size', 'name'] as const).map(m => (
                <Chip
                  key={m}
                  label={m.charAt(0).toUpperCase() + m.slice(1)}
                  selected={settings.checkMethod === m}
                  onPress={() => setCheckMethod(m)}
                />
              ))}
            </View>
          </View>

          {/* ── Hash type (only when hash method selected) ── */}
          {settings.checkMethod === 'hash' && (
            <View style={styles.methodRow}>
              <Text style={styles.methodLabel}>Hash type</Text>
              <View style={styles.chips}>
                {(['blake3', 'crc32', 'xxh3'] as const).map(h => (
                  <Chip
                    key={h}
                    label={h.toUpperCase()}
                    selected={settings.hashType === h}
                    onPress={() => setHashType(h)}
                  />
                ))}
              </View>
            </View>
          )}

          <ToggleRow
            label="Recursive"
            description="Include sub-albums"
            value={settings.recursive}
            onValueChange={setRecursive}
          />

          {/* ── Scan progress overlay ── */}
          {(isScanning || progress.phase === 'complete' || progress.phase === 'paused') && (
            <View style={{ padding: Spacing.md }}>
              <ScanProgressOverlay
                progress={progress}
                isScanning={isScanning}
                isPaused={isPaused}
                onPause={pauseScan}
                onResume={resumeScan}
                onCancel={cancelScan}
              />
            </View>
          )}
        </View>
      </View>

      {/* ── Bottom search bar ── */}
      <View style={styles.bottomBar}>
        <View style={styles.bottomLeft}>
          <FontAwesome name="info-circle" size={12} color={Colors.textMuted} />
          <Text style={styles.bottomHint}>
            {directories.length === 0
              ? 'Add a source then press Search'
              : `${directories.length} source(s) selected`}
          </Text>
        </View>
        <Button
          label={isScanning ? 'Scanning…' : 'Search'}
          onPress={handleScan}
          variant={directories.length === 0 ? 'secondary' : 'primary'}
          loading={isScanning && !isPaused}
          disabled={isScanning || directories.length === 0}
          icon={<FontAwesome name="search" size={13} color="#fff" />}
          style={{ paddingHorizontal: 24 }}
        />
      </View>
    </SafeAreaView>
  );
};


// use inline require so hook rules are not broken

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  toolbarLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  appTitle: { ...Typography.h2, color: Colors.accent },
  versionBadge: {
    backgroundColor: Colors.accent + '22',
    borderRadius: Radius.full,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  appVersion: { fontSize: 10, color: Colors.accent, fontWeight: '600' },
  modeLabel: { ...Typography.caption, color: Colors.textSecondary },
  tabRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  tab: { paddingHorizontal: 14, paddingVertical: 10 },
  tabActive: { borderBottomWidth: 2, borderBottomColor: Colors.accent },
  tabText: { ...Typography.caption, color: Colors.textSecondary },
  tabTextActive: { ...Typography.caption, color: Colors.accent, fontWeight: '600' },
  body: { flex: 1, flexDirection: 'row' },
  mainPanel: { flex: 1 },
  dirToolbar: {
    flexDirection: 'row',
    padding: Spacing.sm,
    gap: 6,
    backgroundColor: Colors.surface,
  },
  dirBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Radius.sm,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    minWidth: 72,
    justifyContent: 'center',
  },
  dirBtnText: { fontSize: 12, color: Colors.textPrimary, fontWeight: '500' },
  dirHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.elevated,
  },
  dirHeaderText: { ...Typography.caption, fontWeight: '600', color: Colors.textSecondary },
  dirList: { flex: 1 },
  emptyDirs: {
    alignItems: 'center',
    paddingVertical: Spacing.xxl,
    gap: 8,
  },
  emptyDirsText: { ...Typography.body, color: Colors.textSecondary, marginTop: 8 },
  emptyDirsSubtext: { ...Typography.caption, textAlign: 'center', paddingHorizontal: Spacing.lg },
  quickAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radius.md,
    backgroundColor: Colors.accent + '22',
    borderWidth: 1,
    borderColor: Colors.accent + '44',
  },
  quickAddBtnText: { color: Colors.accent, fontSize: 13, fontWeight: '600' },
  methodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: 8,
    flexWrap: 'wrap',
  },
  methodLabel: { ...Typography.caption, minWidth: 88 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  bottomLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bottomHint: { ...Typography.caption, color: Colors.textMuted },
});
