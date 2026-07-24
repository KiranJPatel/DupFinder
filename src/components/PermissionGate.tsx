// src/components/PermissionGate.tsx
// Android-first permission gate shown before scanning
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, Image } from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { Colors, Spacing, Radius, Typography } from '../utils/theme';
import { usePermissions } from '../hooks/usePermissions';

interface Props {
  onGranted: () => void;
}

export const PermissionGate: React.FC<Props> = ({ onGranted }) => {
  const { mediaLibrary, isChecking, requestPermissions } = usePermissions();

  const handleRequest = async () => {
    const granted = await requestPermissions();
    if (granted) onGranted();
  };

  if (mediaLibrary) {
    // Already granted — call onGranted immediately via effect
    React.useEffect(() => { onGranted(); }, []);
    return null;
  }

  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>
        <FontAwesome name="shield" size={56} color={Colors.accent} />
      </View>

      <Text style={styles.title}>Permission Required</Text>
      <Text style={styles.subtitle}>
        DupFinder needs access to your media library to scan for duplicate photos, videos, and music files.
      </Text>

      {Platform.OS === 'android' && (
        <View style={styles.infoBox}>
          <FontAwesome name="android" size={14} color={Colors.warning} />
          <Text style={styles.infoText}>
            On Android 13+, you'll be asked to grant access to Photos, Videos, and Music separately.
          </Text>
        </View>
      )}

      <View style={styles.permList}>
        {[
          { icon: 'image',   label: 'Photos & Images',   desc: 'Find duplicate photos' },
          { icon: 'film',    label: 'Videos',             desc: 'Find duplicate videos' },
          { icon: 'music',   label: 'Music & Audio',      desc: 'Find duplicate music files' },
        ].map(item => (
          <View key={item.icon} style={styles.permRow}>
            <View style={styles.permIconWrap}>
              <FontAwesome name={item.icon as any} size={16} color={Colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.permLabel}>{item.label}</Text>
              <Text style={styles.permDesc}>{item.desc}</Text>
            </View>
            <FontAwesome name="check" size={12} color={Colors.textMuted} />
          </View>
        ))}
      </View>

      <TouchableOpacity
        style={styles.grantBtn}
        onPress={handleRequest}
        disabled={isChecking}
        activeOpacity={0.85}
      >
        <FontAwesome name="lock" size={16} color="#fff" />
        <Text style={styles.grantBtnText}>
          {isChecking ? 'Checking...' : 'Grant Access'}
        </Text>
      </TouchableOpacity>

      <Text style={styles.privacyNote}>
        No data is shared or uploaded. All scanning happens locally on your device.
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    backgroundColor: Colors.bg,
  },
  iconWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: Colors.accent + '22',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xl,
  },
  title: {
    ...Typography.h1,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  subtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.xl,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: Colors.warning + '18',
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.warning + '44',
  },
  infoText: {
    flex: 1,
    ...Typography.caption,
    color: Colors.warning,
    lineHeight: 18,
  },
  permList: {
    width: '100%',
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.xl,
    overflow: 'hidden',
  },
  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  permIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.accent + '22',
    alignItems: 'center',
    justifyContent: 'center',
  },
  permLabel: { ...Typography.body, fontWeight: '600', marginBottom: 2 },
  permDesc: { ...Typography.caption },
  grantBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.accent,
    borderRadius: Radius.lg,
    paddingVertical: 14,
    paddingHorizontal: 32,
    marginBottom: Spacing.lg,
    width: '100%',
    justifyContent: 'center',
  },
  grantBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  privacyNote: {
    ...Typography.caption,
    textAlign: 'center',
    color: Colors.textMuted,
    lineHeight: 18,
  },
});
