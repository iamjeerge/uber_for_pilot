import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../../src/store/authStore';
import { getMissions } from '../../../src/api/missions';
import { useMissionStore } from '../../../src/store/missionStore';
import type { Mission } from '../../../src/types';

type Tab = 'upcoming' | 'active' | 'past';

const TAB_FILTERS: Record<Tab, Mission['status'][]> = {
  upcoming: ['PENDING', 'ASSIGNED', 'DISPATCHED', 'BRIEFED'],
  active: ['IN_PROGRESS'],
  past: ['COMPLETED', 'CANCELLED'],
};

export default function MissionListScreen() {
  const user = useAuthStore((s) => s.user);
  const pilotId = user?.id ?? '';
  const setCachedMissions = useMissionStore((s) => s.setCachedMissions);
  const cachedMissions = useMissionStore((s) => s.cachedMissions);
  const [activeTab, setActiveTab] = useState<Tab>('upcoming');

  const { data: missions, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ['missions', pilotId],
    queryFn: async () => {
      const data = await getMissions(pilotId);
      setCachedMissions(data);
      return data;
    },
    enabled: !!pilotId,
    staleTime: 30_000,
    placeholderData: cachedMissions.length > 0 ? cachedMissions : undefined,
  });

  const filtered = (missions ?? cachedMissions).filter((m) =>
    TAB_FILTERS[activeTab].includes(m.status)
  );

  return (
    <View style={styles.container}>
      <View style={styles.tabs}>
        {(['upcoming', 'active', 'past'] as Tab[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {isLoading && cachedMissions.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#3b82f6" />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#3b82f6" />
          }
          renderItem={({ item }) => <MissionCard mission={item} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyText}>No {activeTab} missions</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

function MissionCard({ mission }: { mission: Mission }) {
  const statusColor = {
    IN_PROGRESS: '#22c55e',
    DISPATCHED: '#f59e0b',
    BRIEFED: '#3b82f6',
    COMPLETED: '#64748b',
    CANCELLED: '#ef4444',
    PENDING: '#a855f7',
    ASSIGNED: '#06b6d4',
  }[mission.status] ?? '#64748b';

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => router.push(`/(tabs)/missions/${mission.id}`)}
    >
      <View style={styles.cardHeader}>
        <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
        <Text style={[styles.statusText, { color: statusColor }]}>
          {mission.status.replace('_', ' ')}
        </Text>
        <Text style={styles.missionType}>{mission.type}</Text>
      </View>
      <Text style={styles.cardTitle} numberOfLines={2}>{mission.title}</Text>
      <View style={styles.cardMeta}>
        <Text style={styles.cardMetaText}>
          📅 {new Date(mission.scheduled_time).toLocaleDateString()} {new Date(mission.scheduled_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </Text>
      </View>
      {mission.location_address && (
        <Text style={styles.cardLocation} numberOfLines={1}>
          📍 {mission.location_address}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  tabs: { flexDirection: 'row', padding: 16, gap: 8 },
  tab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#1e293b',
    alignItems: 'center',
  },
  tabActive: { backgroundColor: '#3b82f6' },
  tabText: { color: '#64748b', fontWeight: '600', fontSize: 13 },
  tabTextActive: { color: '#fff' },
  list: { padding: 16, paddingTop: 0, gap: 12 },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', flex: 1 },
  missionType: { fontSize: 11, color: '#475569', backgroundColor: '#334155', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#f8fafc', marginBottom: 8 },
  cardMeta: { flexDirection: 'row', gap: 12, marginBottom: 4 },
  cardMetaText: { fontSize: 13, color: '#64748b' },
  cardLocation: { fontSize: 13, color: '#64748b' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  empty: { paddingVertical: 60, alignItems: 'center' },
  emptyText: { color: '#475569', fontSize: 15 },
});
