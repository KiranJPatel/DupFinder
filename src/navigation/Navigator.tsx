// src/navigation/Navigator.tsx
import React from 'react';
import { Platform } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { FontAwesome } from '@expo/vector-icons';
import { Colors } from '../utils/theme';
import { ScanScreen } from '../screens/ScanScreen';
import { ResultsScreen } from '../screens/ResultsScreen';
import { CleanupScreen } from '../screens/CleanupScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { useScanStore } from '../store/useScanStore';

export type RootTabParamList = {
  Scan: undefined;
  Results: undefined;
  Cleanup: undefined;
  Settings: undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();

export const Navigator: React.FC = () => {
  const { currentResult, isScanning } = useScanStore();

  const resultsBadge = currentResult?.totalGroups ?? 0;

  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: '#16213e',
            borderTopColor: '#2d3a52',
            borderTopWidth: 1,
            paddingBottom: Platform.OS === 'android' ? 6 : 0,
            height: Platform.OS === 'android' ? 60 : 80,
          },
          tabBarActiveTintColor: Colors.accent,
          tabBarInactiveTintColor: Colors.textMuted,
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '600',
            marginBottom: Platform.OS === 'android' ? 2 : 0,
          },
        }}
      >
        <Tab.Screen
          name="Scan"
          component={ScanScreen}
          options={{
            tabBarIcon: ({ color, size }) => (
              <FontAwesome name="search" size={size - 2} color={color} />
            ),
          }}
        />
        <Tab.Screen
          name="Results"
          component={ResultsScreen}
          options={{
            tabBarIcon: ({ color, size }) => (
              <FontAwesome name="list-ul" size={size - 2} color={color} />
            ),
            tabBarBadge: resultsBadge > 0 ? resultsBadge : undefined,
            tabBarBadgeStyle: {
              backgroundColor: Colors.danger,
              fontSize: 10,
            },
          }}
        />
        <Tab.Screen
          name="Cleanup"
          component={CleanupScreen}
          options={{
            tabBarIcon: ({ color, size }) => (
              <FontAwesome name="trash-o" size={size - 2} color={color} />
            ),
          }}
        />
        <Tab.Screen
          name="Settings"
          component={SettingsScreen}
          options={{
            tabBarIcon: ({ color, size }) => (
              <FontAwesome name="cog" size={size - 2} color={color} />
            ),
          }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
};
