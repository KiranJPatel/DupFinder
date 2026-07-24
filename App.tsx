// App.tsx
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, LogBox } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Navigator } from './src/navigation/Navigator';
import { PermissionGate } from './src/components/PermissionGate';
import { initDatabase } from './src/db/database';
import { useSettingsStore } from './src/store/useSettingsStore';
import { useDirectoryStore } from './src/store/useDirectoryStore';
import { Colors, Typography } from './src/utils/theme';

// Suppress known non-critical Reanimated/FlashList warnings on Android
LogBox.ignoreLogs([
  'Non-serializable values were found in the navigation state',
  "[Reanimated] Reduced motion",
  "FlashList's rendered size",
]);

type AppState = 'loading' | 'permission' | 'ready';

export default function App() {
  const [appState, setAppState] = useState<AppState>('loading');

  const loadSettings = useSettingsStore(s => s.loadSettings);
  const loadDirectories = useDirectoryStore(s => s.loadDirectories);

  useEffect(() => {
    bootstrap();
  }, []);

  const bootstrap = async () => {
    try {
      await initDatabase();
      await Promise.all([loadSettings(), loadDirectories()]);
    } catch (e) {
      console.error('Bootstrap error:', e);
    } finally {
      setAppState('permission');
    }
  };

  if (appState === 'loading') {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="large" color={Colors.accent} />
        <Text style={styles.splashTitle}>DupFinder</Text>
        <Text style={styles.splashSub}>Starting up...</Text>
      </View>
    );
  }

  if (appState === 'permission') {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <StatusBar style="light" backgroundColor={Colors.bg} />
          <PermissionGate onGranted={() => setAppState('ready')} />
        </SafeAreaProvider>
      </GestureHandlerRootView>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="light" backgroundColor={Colors.bg} />
        <Navigator />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: Colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  splashTitle: {
    ...Typography.h1,
    color: Colors.accent,
    marginTop: 16,
  },
  splashSub: {
    ...Typography.caption,
  },
});
