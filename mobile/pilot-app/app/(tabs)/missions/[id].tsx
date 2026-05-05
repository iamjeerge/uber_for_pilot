import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import MapView, { Marker } from 'react-native-maps';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { getMission, updateMissionStatus, uploadMissionAsset } from '../../../src/api/missions';
import { useAuthStore } from '../../../src/store/authStore';
import type { Mission } from '../../../src/types';

export default function MissionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [uploading, setUploading] = useState(false);

  const { data: mission, isLoading } = useQuery({
    queryKey: ['mission', id],
    queryFn: () => getMission(id),
    enabled: !!id,
  });

  const statusMutation = useMutation({
    mutationFn: (status: Mission['status']) => updateMissionStatus(id, status),
    onSuccess: (updated) => {
      queryClient.setQueryData(['mission', id], updated);
      queryClient.invalidateQueries({ queryKey: ['missions', user?.id] });
      Alert.alert('Success', `Mission status updated to ${updated.status.replace('_', ' ')}`);
    },
    onError: () => Alert.alert('Error', 'Failed to update mission status.'),
  });

  async function handleUploadAsset() {
    Alert.alert('Upload Asset', 'Choose source', [
      {
        text: 'Camera',
        onPress: async () => {
          const result = await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.All, quality: 0.8 });
          if (!result.canceled && result.assets[0]) {
            const asset = result.assets[0];
            await doUpload(asset.uri, asset.mimeType ?? 'image/jpeg', asset.fileName ?? `photo_${Date.now()}.jpg`);
          }
        },
      },
      {
        text: 'Photo Library',
        onPress: async () => {
          const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.All, quality: 0.8 });
          if (!result.canceled && result.assets[0]) {
            const asset = result.assets[0];
            await doUpload(asset.uri, asset.mimeType ?? 'image/jpeg', asset.fileName ?? `photo_${Date.now()}.jpg`);
          }
        },
      },
      {
        text: 'File',
        onPress: async () => {
          const result = await DocumentPicker.getDocumentAsync({ type: '*/*' });
          if (!result.canceled && result.assets[0]) {
            const file = result.assets[0];
            await doUpload(file.uri, file.mimeType ?? 'application/octet-stream', file.name);
          }
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  async function doUpload(uri: string, mimeType: string, fileName: string) {
    setUploading(true);
    try {
      await uploadMissionAsset(id, uri, mimeType, fileName);
      Alert.alert('Success', 'Asset uploaded successfully.');
    } catch {
      Alert.alert('Error', 'Failed to upload asset.');
    } finally {
      setUploading(false);
    }
  }

  function openDirections() {
    if (!mission) return;
    const url = `maps://?daddr=${mission.location_lat},${mission.location_lng}`;
    const fallback = `https://www.google.com/maps/dir/?api=1&destination=${mission.location_lat},${mission.location_lng}`;
    Linking.canOpenURL(url).then((supported) => Linking.openURL(supported ? url : fallback));
  }

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#3b82f6" />
      </View>
    );
  }

  if (!mission) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Mission not found</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerCard}>
        <StatusBadge status={mission.status} />
        <Text style={styles.title}>{mission.title}</Text>
        <Text style={styles.meta}>
          {mission.type} • {new Date(mission.scheduled_time).toLocaleString()}
        </Text>
      </View>

      {mission.location_lat !== 0 && (
        <View style={styles.mapContainer}>
          <MapView
            style={styles.map}
            initialRegion={{
              latitude: mission.location_lat,
              longitude: mission.location_lng,
              latitudeDelta: 0.02,
              longitudeDelta: 0.02,
            }}
            scrollEnabled={false}
          >
            <Marker coordinate={{ latitude: mission.location_lat, longitude: mission.location_lng }} title={mission.title} />
          </MapView>
          <TouchableOpacity style={styles.directionsBtn} onPress={openDirections}>
            <Text style={styles.directionsBtnText}>Get Directions 🗺️</Text>
          </TouchableOpacity>
        </View>
      )}

      <InfoSection title="Location">
        <Text style={styles.infoText}>{mission.location_address ?? `${mission.location_lat}, ${mission.location_lng}`}</Text>
      </InfoSection>

      {mission.notes && (
        <InfoSection title="Notes">
          <Text style={styles.infoText}>{mission.notes}</Text>
        </InfoSection>
      )}

      {(mission.coordinator_name || mission.coordinator_phone) && (
        <InfoSection title="Coordinator">
          {mission.coordinator_name && <Text style={styles.infoText}>{mission.coordinator_name}</Text>}
          {mission.coordinator_phone && (
            <TouchableOpacity onPress={() => Linking.openURL(`tel:${mission.coordinator_phone}`)}>
              <Text style={styles.linkText}>📞 {mission.coordinator_phone}</Text>
            </TouchableOpacity>
          )}
        </InfoSection>
      )}

      <View style={styles.actionsSection}>
        <Text style={styles.sectionTitle}>Actions</Text>

        {mission.status === 'DISPATCHED' && (
          <View style={styles.actionRow}>
            <ActionButton
              label="Confirm Acceptance"
              color="#22c55e"
              loading={statusMutation.isPending}
              onPress={() => statusMutation.mutate('BRIEFED')}
            />
            <ActionButton
              label="Decline"
              color="#ef4444"
              loading={statusMutation.isPending}
              onPress={() =>
                Alert.alert('Decline Mission', 'Are you sure?', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Decline', style: 'destructive', onPress: () => statusMutation.mutate('CANCELLED') },
                ])
              }
            />
          </View>
        )}

        {mission.status === 'BRIEFED' && (
          <ActionButton
            label="Ready to Depart"
            color="#3b82f6"
            loading={statusMutation.isPending}
            onPress={() => statusMutation.mutate('IN_PROGRESS')}
            fullWidth
          />
        )}

        {mission.status === 'IN_PROGRESS' && (
          <ActionButton
            label="Complete Mission"
            color="#22c55e"
            loading={statusMutation.isPending}
            onPress={() =>
              Alert.alert('Complete Mission', 'Mark this mission as completed?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Complete', onPress: () => statusMutation.mutate('COMPLETED') },
              ])
            }
            fullWidth
          />
        )}

        {(mission.status === 'IN_PROGRESS' || mission.status === 'COMPLETED') && (
          <ActionButton
            label={uploading ? 'Uploading...' : 'Upload Asset'}
            color="#a855f7"
            loading={uploading}
            onPress={handleUploadAsset}
            fullWidth
          />
        )}
      </View>
    </ScrollView>
  );
}

function InfoSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.infoSection}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function StatusBadge({ status }: { status: Mission['status'] }) {
  const color = { IN_PROGRESS: '#22c55e', DISPATCHED: '#f59e0b', BRIEFED: '#3b82f6', COMPLETED: '#64748b', CANCELLED: '#ef4444' }[status] ?? '#64748b';
  return (
    <View style={[styles.badge, { borderColor: color, backgroundColor: color + '20' }]}>
      <Text style={[styles.badgeText, { color }]}>{status.replace('_', ' ')}</Text>
    </View>
  );
}

function ActionButton({ label, color, loading, onPress, fullWidth }: {
  label: string; color: string; loading: boolean; onPress: () => void; fullWidth?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[styles.actionBtn, { backgroundColor: color }, fullWidth && styles.fullWidth]}
      onPress={onPress}
      disabled={loading}
    >
      {loading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.actionBtnText}>{label}</Text>}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  content: { padding: 16, paddingBottom: 40 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' },
  errorText: { color: '#ef4444', fontSize: 16 },
  headerCard: { backgroundColor: '#1e293b', borderRadius: 16, padding: 20, marginBottom: 16 },
  badge: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4, marginBottom: 12 },
  badgeText: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  title: { fontSize: 22, fontWeight: '700', color: '#f8fafc', marginBottom: 8 },
  meta: { fontSize: 14, color: '#94a3b8' },
  mapContainer: { borderRadius: 16, overflow: 'hidden', marginBottom: 16 },
  map: { height: 200 },
  directionsBtn: { backgroundColor: '#1e293b', padding: 12, alignItems: 'center' },
  directionsBtnText: { color: '#3b82f6', fontWeight: '600', fontSize: 14 },
  infoSection: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, marginBottom: 12 },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },
  infoText: { fontSize: 15, color: '#cbd5e1', lineHeight: 22 },
  linkText: { fontSize: 15, color: '#3b82f6', fontWeight: '600' },
  actionsSection: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, marginTop: 4 },
  actionRow: { flexDirection: 'row', gap: 12 },
  actionBtn: { flex: 1, borderRadius: 10, padding: 14, alignItems: 'center', justifyContent: 'center' },
  fullWidth: { flex: undefined, width: '100%', marginBottom: 10 },
  actionBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
