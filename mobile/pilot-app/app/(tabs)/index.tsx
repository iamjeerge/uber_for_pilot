import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../src/store/authStore';
import { getMissions } from '../../src/api/missions';
import type { Mission } from '../../src/types';

const ACTIVE_STATUSES: Mission['status'][] = ['DISPATCHED', 'BRIEFED', 'IN_PROGRESS'];

export default function HomeScreen() {
  const user = useAuthStore((s) => s.user);
  const pilotId = user?.id ?? '';

  const { data: missions, isRefetching, refetch } = useQuery({
    queryKey: ['missions', pilotId],
    queryFn: () => getMissions(pilotId),
    enabled: !!pilotId,
    staleTime: 30_000,
  });

  const activeMission = missions?.find((m) => ACTIVE_STATUSES.includes(m.status));
  const pendingCount = missions?.filter((m) => m.status === 'DISPATCHED').length ?? 0;

  const greeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#3b82f6" />}
    >
      <View style={styles.header}>
        <Text style={styles.greeting}>{greeting()},</Text>
        <Text style={styles.name}>{user?.full_name ?? 'Pilot'}</Text>
        {pendingCount > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{pendingCount} new assignment{pendingCount > 1 ? 's' : ''}</Text>
          </View>
        )}
      </View>

      {activeMission ? (
        <TouchableOpacity
          style={styles.activeMissionCard}
          onPress={() => router.push(`/(tabs)/missions/${activeMission.id}`)}
        >
          <View style={styles.activeMissionHeader}>
            <Text style={styles.activeMissionLabel}>Active Mission</Text>
            <StatusPill status={activeMission.status} />
          </View>
          <Text style={styles.activeMissionTitle}>{activeMission.title}</Text>
          <Text style={styles.activeMissionMeta}>
            {activeMission.type} • {new Date(activeMission.scheduled_time).toLocaleDateString()}
          </Text>
          {activeMission.location_address && (
            <Text style={styles.activeMissionLocation} numberOfLines={1}>
              📍 {activeMission.location_address}
            </Text>
          )}
          <Text style={styles.activeMissionCta}>View Details →</Text>
        </TouchableOpacity>
      ) : (
        <View style={styles.noMissionCard}>
          <Text style={styles.noMissionIcon}>✅</Text>
          <Text style={styles.noMissionText}>No active missions</Text>
        </View>
      )}

      <View style={styles.quickActions}>
        <Text style={styles.sectionTitle}>Quick Access</Text>
        <View style={styles.quickRow}>
          <QuickAction
            icon="📋"
            label="My Missions"
            onPress={() => router.push('/(tabs)/missions')}
          />
          <QuickAction
            icon="🗺️"
            label="Live Tracking"
            onPress={() => router.push('/(tabs)/location')}
          />
          <QuickAction
            icon="👤"
            label="Profile"
            onPress={() => router.push('/(tabs)/profile')}
          />
        </View>
      </View>

      {missions && missions.length > 0 && (
        <View style={styles.statsRow}>
          <StatCard label="Total" value={missions.length} />
          <StatCard label="Upcoming" value={missions.filter((m) => m.status === 'ASSIGNED' || m.status === 'DISPATCHED').length} />
          <StatCard label="Completed" value={missions.filter((m) => m.status === 'COMPLETED').length} />
        </View>
      )}
    </ScrollView>
  );
}

function StatusPill({ status }: { status: Mission['status'] }) {
  const color = status === 'IN_PROGRESS' ? '#22c55e' : status === 'DISPATCHED' ? '#f59e0b' : '#3b82f6';
  return (
    <View style={[styles.pill, { backgroundColor: color + '30', borderColor: color }]}>
      <Text style={[styles.pillText, { color }]}>{status.replace('_', ' ')}</Text>
    </View>
  );
}

function QuickAction({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.quickAction} onPress={onPress}>
      <Text style={styles.quickActionIcon}>{icon}</Text>
      <Text style={styles.quickActionLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  content: { padding: 20, paddingBottom: 40 },
  header: { marginBottom: 24 },
  greeting: { fontSize: 16, color: '#94a3b8' },
  name: { fontSize: 28, fontWeight: '700', color: '#f8fafc' },
  badge: {
    marginTop: 8,
    backgroundColor: '#f59e0b20',
    borderColor: '#f59e0b',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  badgeText: { color: '#f59e0b', fontSize: 13, fontWeight: '600' },
  activeMissionCard: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#3b82f640',
  },
  activeMissionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  activeMissionLabel: { fontSize: 12, fontWeight: '600', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5 },
  activeMissionTitle: { fontSize: 18, fontWeight: '700', color: '#f8fafc', marginBottom: 4 },
  activeMissionMeta: { fontSize: 13, color: '#94a3b8', marginBottom: 4 },
  activeMissionLocation: { fontSize: 13, color: '#94a3b8', marginBottom: 12 },
  activeMissionCta: { fontSize: 14, fontWeight: '600', color: '#3b82f6' },
  noMissionCard: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 32,
    marginBottom: 24,
    alignItems: 'center',
  },
  noMissionIcon: { fontSize: 32, marginBottom: 8 },
  noMissionText: { color: '#64748b', fontSize: 15 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#f8fafc', marginBottom: 12 },
  quickActions: { marginBottom: 24 },
  quickRow: { flexDirection: 'row', gap: 12 },
  quickAction: {
    flex: 1,
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    gap: 8,
  },
  quickActionIcon: { fontSize: 24 },
  quickActionLabel: { fontSize: 12, fontWeight: '600', color: '#94a3b8', textAlign: 'center' },
  statsRow: { flexDirection: 'row', gap: 12 },
  statCard: {
    flex: 1,
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  statValue: { fontSize: 24, fontWeight: '700', color: '#3b82f6' },
  statLabel: { fontSize: 12, color: '#64748b', marginTop: 4 },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  pillText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
});
