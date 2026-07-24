// src/components/MusicGroupItem.tsx
import React, { useState, memo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { MusicDuplicateGroup, MusicFileInfo } from '../types';
import { Colors, Spacing, Radius, Typography } from '../utils/theme';
import { formatBytes, formatSeconds, truncatePath } from '../utils/formatters';

interface Props {
  group: MusicDuplicateGroup;
  onDeleteSelected: (group: MusicDuplicateGroup) => void;
  selectedFiles: Set<string>;
  onToggleFile: (fileId: string) => void;
}

const MusicRow: React.FC<{
  file: MusicFileInfo;
  isFirst: boolean;
  isSelected: boolean;
  onToggle: () => void;
}> = memo(({ file, isFirst, isSelected, onToggle }) => (
  <TouchableOpacity
    onPress={() => !isFirst && onToggle()}
    activeOpacity={isFirst ? 1 : 0.8}
    style={[styles.row, isSelected && styles.rowSelected, isFirst && styles.rowFirst]}
  >
    <View style={[styles.musicIcon, isFirst && styles.musicIconFirst]}>
      <FontAwesome name="music" size={14} color={isFirst ? Colors.warning : Colors.audio} />
    </View>
    <View style={{ flex: 1, marginLeft: 10 }}>
      {isFirst && (
        <View style={styles.originalBadge}>
          <Text style={styles.originalBadgeText}>ORIGINAL</Text>
        </View>
      )}
      <Text style={styles.title} numberOfLines={1}>{file.title ?? file.filename}</Text>
      <View style={styles.meta}>
        {file.artist && <Text style={styles.metaText}>{file.artist}</Text>}
        {file.album && <><Text style={styles.dot}>·</Text><Text style={styles.metaText}>{file.album}</Text></>}
        {file.duration && <><Text style={styles.dot}>·</Text><Text style={styles.metaText}>{formatSeconds(file.duration)}</Text></>}
      </View>
      <View style={styles.meta}>
        <Text style={styles.metaSmall}>{formatBytes(file.size)}</Text>
        <Text style={styles.dot}>·</Text>
        <Text style={styles.metaSmall} numberOfLines={1}>{truncatePath(file.uri, 28)}</Text>
      </View>
    </View>
    {!isFirst && (
      <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
        {isSelected && <FontAwesome name="check" size={10} color="#fff" />}
      </View>
    )}
  </TouchableOpacity>
));

export const MusicGroupItem: React.FC<Props> = memo(({ group, onDeleteSelected, selectedFiles, onToggleFile }) => {
  const [expanded, setExpanded] = useState(true);
  const selectedCount = group.files.slice(1).filter(f => selectedFiles.has(f.id)).length;
  const isApproximate = group.matchKey.startsWith('~');

  return (
    <View style={styles.container}>
      <TouchableOpacity onPress={() => setExpanded(e => !e)} style={styles.header} activeOpacity={0.75}>
        <View style={styles.headerLeft}>
          <FontAwesome name={expanded ? 'chevron-down' : 'chevron-right'} size={12} color={Colors.textSecondary} />
          <View style={{ marginLeft: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={styles.count}>{group.files.length} copies</Text>
              {isApproximate && (
                <View style={styles.approxBadge}>
                  <Text style={styles.approxText}>APPROX</Text>
                </View>
              )}
            </View>
            <Text style={styles.wasted}>Save {formatBytes(group.wastedSpace)}</Text>
          </View>
        </View>
        {selectedCount > 0 && (
          <TouchableOpacity onPress={() => onDeleteSelected(group)} style={styles.deleteBtn}>
            <FontAwesome name="trash" size={13} color={Colors.danger} />
            <Text style={styles.deleteBtnText}>{selectedCount}</Text>
          </TouchableOpacity>
        )}
      </TouchableOpacity>

      {expanded && (
        <View style={styles.files}>
          {group.files.map((file, idx) => (
            <MusicRow
              key={file.id}
              file={file}
              isFirst={idx === 0}
              isSelected={selectedFiles.has(file.id)}
              onToggle={() => onToggleFile(file.id)}
            />
          ))}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    backgroundColor: Colors.elevated,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  count: { ...Typography.body, fontWeight: '600' },
  wasted: { ...Typography.caption, color: Colors.warning },
  approxBadge: { backgroundColor: Colors.warning + '33', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4 },
  approxText: { color: Colors.warning, fontSize: 9, fontWeight: '700' },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.danger + '22',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  deleteBtnText: { color: Colors.danger, fontSize: 12, fontWeight: '600' },
  files: { paddingBottom: Spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  rowSelected: { backgroundColor: Colors.selected },
  rowFirst: { borderTopColor: Colors.border },
  musicIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.audio + '22',
    alignItems: 'center',
    justifyContent: 'center',
  },
  musicIconFirst: { backgroundColor: Colors.warning + '22' },
  title: { ...Typography.body, fontWeight: '500', marginBottom: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { ...Typography.caption },
  metaSmall: { fontSize: 11, color: Colors.textMuted },
  dot: { color: Colors.textMuted, fontSize: 10 },
  originalBadge: { backgroundColor: Colors.success + '22', paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4, alignSelf: 'flex-start', marginBottom: 3 },
  originalBadgeText: { color: Colors.success, fontSize: 9, fontWeight: '700' },
  checkbox: {
    width: 22, height: 22, borderRadius: 5, borderWidth: 2,
    borderColor: Colors.border, alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.surface, marginLeft: 8,
  },
  checkboxSelected: { backgroundColor: Colors.accent, borderColor: Colors.accent },
});
