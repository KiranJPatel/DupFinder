// src/components/DirectoryItem.tsx
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { ScanDirectory } from '../types';
import { Colors, Spacing, Radius, Typography } from '../utils/theme';
import { useDirectoryStore } from '../store/useDirectoryStore';
import { CheckBox } from './UI';

interface Props {
  directory: ScanDirectory;
}

export const DirectoryItem: React.FC<Props> = ({ directory }) => {
  const { removeDirectory, toggleReference, toggleExcluded, toggleRecursive } = useDirectoryStore();

  const handleRemove = () => {
    Alert.alert(
      'Remove Directory',
      `Remove "${directory.displayName}" from the scan list?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => removeDirectory(directory.id) },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <FontAwesome
          name={directory.isExcluded ? 'folder-o' : 'folder'}
          size={14}
          color={directory.isExcluded ? Colors.textMuted : Colors.warning}
          style={{ marginRight: 8 }}
        />
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1}>{directory.displayName}</Text>
          <Text style={styles.uri} numberOfLines={1}>{directory.uri}</Text>
        </View>
        <View style={styles.actions}>
          <CheckBox
            value={directory.isReference}
            onValueChange={() => toggleReference(directory.id)}
            label="Ref"
            style={{ marginRight: 8 }}
          />
          <TouchableOpacity onPress={handleRemove} style={styles.removeBtn}>
            <FontAwesome name="times" size={14} color={Colors.danger} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.tags}>
        {directory.isReference && (
          <View style={[styles.tag, { backgroundColor: Colors.accent + '33' }]}>
            <Text style={[styles.tagText, { color: Colors.accent }]}>Reference</Text>
          </View>
        )}
        {directory.isExcluded && (
          <View style={[styles.tag, { backgroundColor: Colors.danger + '33' }]}>
            <Text style={[styles.tagText, { color: Colors.danger }]}>Excluded</Text>
          </View>
        )}
        {directory.recursive && (
          <View style={[styles.tag, { backgroundColor: Colors.success + '22' }]}>
            <Text style={[styles.tagText, { color: Colors.success }]}>Recursive</Text>
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  name: {
    ...Typography.body,
    fontWeight: '500',
  },
  uri: {
    ...Typography.caption,
    marginTop: 2,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  removeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.danger + '22',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '600',
  },
});
