// src/screens/SettingsScreen.tsx
import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FontAwesome } from '@expo/vector-icons';
import { Colors, Spacing, Radius, Typography } from '../utils/theme';
import { useSettingsStore } from '../store/useSettingsStore';
import { useScanStore } from '../store/useScanStore';
import { useDirectoryStore } from '../store/useDirectoryStore';
import { Button, Card, Divider, ToggleRow, SectionHeader, CheckBox, Chip } from '../components/UI';
import { clearAllData } from '../db/database';

export const SettingsScreen: React.FC = () => {
  const { settings, updateSettings, updateMusicFields, resetSettings } = useSettingsStore();
  const { clearResults, clearHistory } = useScanStore();
  const { clearDirectories } = useDirectoryStore();
  const [bigFilesInput, setBigFilesInput] = useState(String(settings.bigFilesThresholdMB));
  const [minSizeInput, setMinSizeInput] = useState(String(settings.minFileSizeKB));
  const [maxSizeInput, setMaxSizeInput] = useState(String(settings.maxFileSizeKB));

  const handleResetAll = () => {
    Alert.alert(
      'Reset All Settings',
      'This will reset all settings to defaults and clear scan history. Directories will also be cleared.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            await resetSettings();
            await clearAllData();
            clearResults();
            clearHistory();
            await clearDirectories();
            Alert.alert('Done', 'All settings and data have been reset.');
          },
        },
      ]
    );
  };

  const handleSizeSave = () => {
    const big = parseFloat(bigFilesInput);
    const min = parseFloat(minSizeInput);
    const max = parseFloat(maxSizeInput);
    if (!isNaN(big) && big > 0) updateSettings({ bigFilesThresholdMB: big });
    if (!isNaN(min) && min >= 0) updateSettings({ minFileSizeKB: min });
    if (!isNaN(max) && max >= 0) updateSettings({ maxFileSizeKB: max });
    Alert.alert('Saved', 'Size settings updated.');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Settings</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>

        {/* Scan Settings */}
        <Text style={styles.sectionLabel}>SCAN SETTINGS</Text>
        <Card style={{ gap: 0, padding: 0, overflow: 'hidden' }}>
          <ToggleRow
            label="Recursive Scanning"
            description="Include subdirectories"
            value={settings.recursive}
            onValueChange={(v) => updateSettings({ recursive: v })}
          />
          <Divider style={{ marginVertical: 0 }} />
          <ToggleRow
            label="Include Hidden Files"
            description="Files starting with '.'"
            value={settings.includeHidden}
            onValueChange={(v) => updateSettings({ includeHidden: v })}
          />
          <Divider style={{ marginVertical: 0 }} />
          <ToggleRow
            label="Approximate Matching"
            description="For music: fuzzy title/artist match"
            value={settings.approximateMatching}
            onValueChange={(v) => updateSettings({ approximateMatching: v })}
          />
        </Card>

        {/* File Size Filters */}
        <Text style={[styles.sectionLabel, { marginTop: Spacing.xl }]}>FILE SIZE FILTERS</Text>
        <Card style={{ gap: Spacing.md }}>
          <View style={styles.inputRow}>
            <Text style={styles.inputLabel}>Min Size (KB, 0 = none)</Text>
            <TextInput
              style={styles.input}
              value={minSizeInput}
              onChangeText={setMinSizeInput}
              keyboardType="numeric"
              placeholderTextColor={Colors.textMuted}
              placeholder="0"
            />
          </View>
          <View style={styles.inputRow}>
            <Text style={styles.inputLabel}>Max Size (KB, 0 = none)</Text>
            <TextInput
              style={styles.input}
              value={maxSizeInput}
              onChangeText={setMaxSizeInput}
              keyboardType="numeric"
              placeholderTextColor={Colors.textMuted}
              placeholder="0"
            />
          </View>
          <View style={styles.inputRow}>
            <Text style={styles.inputLabel}>Big Files Threshold (MB)</Text>
            <TextInput
              style={styles.input}
              value={bigFilesInput}
              onChangeText={setBigFilesInput}
              keyboardType="numeric"
              placeholderTextColor={Colors.textMuted}
              placeholder="50"
            />
          </View>
          <Button label="Save Size Settings" onPress={handleSizeSave} variant="secondary" size="sm" />
        </Card>

        {/* Music Search Fields */}
        <Text style={[styles.sectionLabel, { marginTop: Spacing.xl }]}>MUSIC DUPLICATE FIELDS</Text>
        <Card style={{ gap: Spacing.sm }}>
          <Text style={styles.inputLabel}>Match music duplicates using:</Text>
          <View style={styles.checkGrid}>
            {(Object.keys(settings.musicFields) as Array<keyof typeof settings.musicFields>).map(field => (
              <CheckBox
                key={field}
                value={settings.musicFields[field]}
                onValueChange={(v) => updateMusicFields({ [field]: v })}
                label={field.charAt(0).toUpperCase() + field.slice(1)}
                style={styles.checkItem}
              />
            ))}
          </View>
        </Card>

        {/* Default Hash Type */}
        <Text style={[styles.sectionLabel, { marginTop: Spacing.xl }]}>DEFAULT HASH ALGORITHM</Text>
        <Card>
          <View style={styles.chipRow}>
            {(['blake3', 'crc32', 'xxh3'] as const).map(h => (
              <Chip
                key={h}
                label={h.toUpperCase()}
                selected={settings.hashType === h}
                onPress={() => updateSettings({ hashType: h })}
              />
            ))}
          </View>
          <Text style={[styles.hint, { marginTop: 10 }]}>
            Blake3 = balanced speed/security · CRC32 = fastest · XXH3 = very fast with strong hashing
          </Text>
        </Card>

        {/* Temporary File Extensions */}
        <Text style={[styles.sectionLabel, { marginTop: Spacing.xl }]}>TEMPORARY FILE EXTENSIONS</Text>
        <Card>
          <Text style={styles.hint}>
            {settings.tempFileExtensions.join(', ')}
          </Text>
        </Card>

        {/* Data Management */}
        <Text style={[styles.sectionLabel, { marginTop: Spacing.xl }]}>DATA MANAGEMENT</Text>
        <Card style={{ gap: Spacing.md }}>
          <Button
            label="Clear Scan History"
            onPress={() => {
              clearHistory();
              Alert.alert('Done', 'Scan history cleared.');
            }}
            variant="secondary"
            size="sm"
            icon={<FontAwesome name="history" size={13} color={Colors.textPrimary} />}
          />
          <Button
            label="Reset All Settings & Data"
            onPress={handleResetAll}
            variant="danger"
            size="sm"
            icon={<FontAwesome name="warning" size={13} color="#fff" />}
          />
        </Card>

        {/* About */}
        <Text style={[styles.sectionLabel, { marginTop: Spacing.xl }]}>ABOUT</Text>
        <Card style={{ gap: 6 }}>
          <Text style={styles.aboutTitle}>DupFinder</Text>
          <Text style={styles.aboutText}>Version 1.0.0</Text>
          <Text style={styles.aboutText}>Inspired by Czkawka / Hiccup</Text>
          <Text style={styles.aboutText}>Built with Expo · React Native · TypeScript</Text>
          <Divider />
          <Text style={styles.hint}>
            Supported hash algorithms: Blake3 (SHA-256 proxy), CRC32, XXH3 (SHA-512 proxy).
            Full native Blake3/XXH3 support requires native modules.
          </Text>
        </Card>

        <View style={{ height: Spacing.xxl }} />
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
  content: { padding: Spacing.lg },
  sectionLabel: { ...Typography.label, marginBottom: Spacing.sm },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inputLabel: { ...Typography.body, color: Colors.textSecondary, flex: 1 },
  input: {
    backgroundColor: Colors.elevated,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
    color: Colors.textPrimary,
    width: 90,
    textAlign: 'right',
    borderWidth: 1,
    borderColor: Colors.border,
    fontSize: 14,
  },
  checkGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  checkItem: { width: '45%' },
  chipRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  hint: { ...Typography.caption, lineHeight: 18 },
  aboutTitle: { ...Typography.h3 },
  aboutText: { ...Typography.body, color: Colors.textSecondary },
});
