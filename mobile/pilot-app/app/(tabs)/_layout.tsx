import React from 'react';
import { Tabs } from 'expo-router';
import { View, Text, StyleSheet } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../src/store/authStore';
import { getMissions } from '../../src/api/missions';

export default function TabsLayout() {
  const user = useAuthStore((s) => s.user);
  const { data: missions } = useQuery({
    queryKey: ['missions', user?.id ?? ''],
    queryFn: () => getMissions(user?.id ?? ''),
    enabled: !!user?.id,
    staleTime: 30_000,
  });

  const pendingCount = missions?.filter((m) => m.status === 'DISPATCHED').length ?? 0;

  return (
    <Tabs
      screenOptions={{
        tabBarStyle: { backgroundColor: '#0f172a', borderTopColor: '#1e293b', borderTopWidth: 1 },
        tabBarActiveTintColor: '#3b82f6',
        tabBarInactiveTintColor: '#475569',
        headerStyle: { backgroundColor: '#0f172a' },
        headerTintColor: '#f8fafc',
        headerTitleStyle: { fontWeight: '700' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarLabel: 'Home',
          tabBarIcon: ({ color }) => <TabIcon icon="🏠" color={color} />,
          headerTitle: 'Pilot Dashboard',
        }}
      />
      <Tabs.Screen
        name="missions"
        options={{
          title: 'Missions',
          tabBarLabel: 'Missions',
          headerShown: false,
          tabBarIcon: ({ color }) => (
            <View>
              <TabIcon icon="📋" color={color} />
              {pendingCount > 0 && <NotificationDot count={pendingCount} />}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="location"
        options={{
          title: 'Location',
          tabBarLabel: 'Location',
          tabBarIcon: ({ color }) => <TabIcon icon="🗺️" color={color} />,
          headerTitle: 'Live Tracking',
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarLabel: 'Profile',
          headerShown: false,
          tabBarIcon: ({ color }) => <TabIcon icon="👤" color={color} />,
        }}
      />
    </Tabs>
  );
}

function TabIcon({ icon, color }: { icon: string; color: string }) {
  return <Text style={{ fontSize: 20, opacity: color === '#3b82f6' ? 1 : 0.5 }}>{icon}</Text>;
}

function NotificationDot({ count }: { count: number }) {
  return (
    <View style={styles.dot}>
      <Text style={styles.dotText}>{count > 9 ? '9+' : count}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  dot: {
    position: 'absolute',
    top: -4,
    right: -8,
    backgroundColor: '#ef4444',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  dotText: { color: '#fff', fontSize: 9, fontWeight: '700' },
});
