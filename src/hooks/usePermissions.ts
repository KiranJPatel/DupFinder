// src/hooks/usePermissions.ts
import { useState, useEffect, useCallback } from 'react';
import * as MediaLibrary from 'expo-media-library';
import { Platform, Alert, Linking } from 'react-native';

export interface PermissionState {
  mediaLibrary: boolean;
  isChecking: boolean;
  requestPermissions: () => Promise<boolean>;
  openSettings: () => void;
}

export function usePermissions(): PermissionState {
  const [mediaLibrary, setMediaLibrary] = useState(false);
  const [isChecking, setIsChecking] = useState(true);

  const checkPermissions = useCallback(async () => {
    setIsChecking(true);
    try {
      const { status } = await MediaLibrary.getPermissionsAsync();
      setMediaLibrary(status === 'granted');
    } catch {
      setMediaLibrary(false);
    }
    setIsChecking(false);
  }, []);

  useEffect(() => {
    checkPermissions();
  }, [checkPermissions]);

  const requestPermissions = useCallback(async (): Promise<boolean> => {
    setIsChecking(true);
    try {
      // On Android 13+ (API 33+) this triggers READ_MEDIA_IMAGES/VIDEO/AUDIO
      // On Android < 13 this triggers READ_EXTERNAL_STORAGE
      // The `false` flag avoids requesting WRITE/MANAGE_EXTERNAL_STORAGE which
      // requires extra Play Store justification
      const { status, canAskAgain } = await MediaLibrary.requestPermissionsAsync(false);

      if (status === 'granted') {
        setMediaLibrary(true);
        setIsChecking(false);
        return true;
      }

      if (!canAskAgain) {
        Alert.alert(
          'Permission Required',
          Platform.OS === 'android'
            ? 'DupFinder needs media access to find duplicates.\n\nGo to Settings → Apps → DupFinder → Permissions → Photos & Videos → Allow.'
            : 'DupFinder needs access to your media library. Please enable it in Settings.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings() },
          ]
        );
      } else {
        Alert.alert(
          'Permission Denied',
          'Media library access is required to scan for duplicate files. Please grant permission to continue.',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Try Again',
              onPress: async () => {
                const retry = await MediaLibrary.requestPermissionsAsync(false);
                setMediaLibrary(retry.status === 'granted');
              },
            },
          ]
        );
      }

      setMediaLibrary(false);
    } catch (e) {
      console.error('Permission request failed:', e);
      setMediaLibrary(false);
    }
    setIsChecking(false);
    return false;
  }, []);

  const openSettings = useCallback(() => {
    Linking.openSettings();
  }, []);

  return { mediaLibrary, isChecking, requestPermissions, openSettings };
}
