// src/components/DuplicateGroupItem.tsx
import React, { useState, memo } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Image, Alert,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { DuplicateGroup, FileInfo } from '../types';
import { Colors, Spacing, Radius, Typography } from '../utils/theme';
import { formatBytes, formatDate, truncatePath } from '../utils/formatters';
import { useScanStore } from '../store/useScanStore';
import { getFileTypeColor, getMediaTypeIcon } from '../utils/fileUtils';

interface Props {
  group: DuplicateGroup;
  onDeleteSelected: (group: DuplicateGroup) => void;
}

const FileRow: React.FC<{
  file: FileInfo;
  groupId: string;
  isFirst: boolean;
  isSelected: boolean;
  onToggle: () => void;
}> = memo(({ file, groupId, isFirst, isSelected, onToggle }) => {
  const isImage = file.mediaType === 'photo';
  const typeColor = getFileTypeColor(file);
  const typeIcon = getMediaTypeIcon(file);

  return (
    <TouchableOpacity
      onPress={onToggle}
      activeOpacity={0.8}
      style={[
        styles.fileRow,
        isSelected && styles.fileRowSelected,
        isFirst && styles.fileRowFirst,
      ]}
    >
      {/* Thumbnail / icon */}
      <View style={[styles.thumb, { backgroundColor: typeColor + '22' }]}>
        {isImage ? (
          <Image
            source={{ uri: file.uri }}
            style={styles.thumbImg}
            resizeMode="cover"
          />
        ) : (
          <FontAwesome name={typeIcon as any} size={16} color={typeColor} />
        )}
      </View>

      {/* Info */}
      <View style={{ flex: 1, marginLeft: 10 }}>
        <View style={styles.fileNameRow}>
          {isFirst && (
            <View style={styles.originalBadge}>
              <Text style={styles.originalBadgeText}>ORIGINAL</Text>
            </View>
          )}
          <Text style={styles.fileName} numberOfLines={1}>{file.filename}</Text>
        </View>
        <View style={styles.fileMeta}>
          <Text style={styles.fileMetaText}>{formatBytes(file.size)}</Text>
          <Text style={styles.dot}>·</Text>
          <Text style={styles.fileMetaText} numberOfLines={1}>
            {truncatePath(file.uri, 30)}
          </Text>
        </View>
        <Text style={styles.fileDate}>{formatDate(file.modificationTime)}</Text>
      </View>

      {/* Checkbox */}
      {!isFirst && (
        <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
          {isSelected && <FontAwesome name="check" size={10} color="#fff" />}
        </View>
      )}
    </TouchableOpacity>
  );
});

export const DuplicateGroupItem: React.FC<Props> = memo(({ group, onDeleteSelected }) => {
  const [expanded, setExpanded] = useState(true);
  const { selectedFiles, toggleFileSelection } = useScanStore();

  const selectedCount = group.files.slice(1).filter(f => selectedFiles.has(f.id)).length;
  const hasSelection = selectedCount > 0;

  return (
    <View style={styles.container}>
      {/* Header */}
      <TouchableOpacity
        onPress={() => setExpanded(e => !e)}
        style={styles.header}
        activeOpacity={0.75}
      >
        <View style={styles.headerLeft}>
          <FontAwesome
            name={expanded ? 'chevron-down' : 'chevron-right'}
            size={12}
            color={Colors.textSecondary}
          />
          <View style={styles.headerInfo}>
            <Text style={styles.groupCount}>
              {group.files.length} files · {formatBytes(group.size)} each
            </Text>
            <Text style={styles.wastedSpace}>
              Wasted: {formatBytes(group.wastedSpace)}
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          {group.hash && (
            <Text style={styles.hashText}>
              {group.hash.slice(0, 8)}...
            </Text>
          )}
          {hasSelection && (
            <TouchableOpacity
              onPress={() => onDeleteSelected(group)}
              style={styles.deleteBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <FontAwesome name="trash" size={13} color={Colors.danger} />
              <Text style={styles.deleteBtnText}>{selectedCount}</Text>
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>

      {/* Files */}
      {expanded && (
        <View style={styles.files}>
          {group.files.map((file, idx) => (
            <FileRow
              key={file.id}
              file={file}
              groupId={group.id}
              isFirst={idx === 0}
              isSelected={selectedFiles.has(file.id)}
              onToggle={() => {
                if (idx !== 0) toggleFileSelection(file.id, group.id);
              }}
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
  headerInfo: { marginLeft: 10 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  groupCount: { ...Typography.body, fontWeight: '600' },
  wastedSpace: { ...Typography.caption, color: Colors.danger },
  hashText: { ...Typography.caption, fontFamily: 'monospace', color: Colors.textMuted },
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
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  fileRowSelected: {
    backgroundColor: Colors.selected,
    borderTopColor: Colors.selectedBorder + '44',
  },
  fileRowFirst: {
    borderTopColor: Colors.border,
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbImg: { width: 44, height: 44 },
  fileNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  fileName: { ...Typography.body, fontWeight: '500', flex: 1 },
  originalBadge: {
    backgroundColor: Colors.success + '22',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  originalBadgeText: { color: Colors.success, fontSize: 9, fontWeight: '700' },
  fileMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  fileMetaText: { ...Typography.caption },
  dot: { color: Colors.textMuted, fontSize: 10 },
  fileDate: { ...Typography.caption, marginTop: 2, color: Colors.textMuted },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    marginLeft: 8,
  },
  checkboxSelected: { backgroundColor: Colors.accent, borderColor: Colors.accent },
});
