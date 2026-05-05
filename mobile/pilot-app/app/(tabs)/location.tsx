import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Switch,
  Alert,
  Platform,
} from 'react-native';
import MapView, { Marker, Circle } from 'react-native-maps';
import * as Location from 'expo-location';
import * as Battery from 'expo-battery';
import NetInfo from '@react-native-community/netinfo';
import { sendLocationPing } from '../../src/api/pilots';
import { useAuthStore } from '../../src/store/authStore';
import { useMissionStore } from '../../src/store/missionStore';

const PING_INTERVAL_MS = 30_000;

export default function LiveTrackingScreen() {
  const user = useAuthStore((s) => s.user);
  const activeMission = useMissionStore((s) => s.activeMission);
  const isTracking = useMissionStore((s) => s.isTracking);
  const setTracking = useMissionStore((s) => s.setTracking);
  const queueLocationPing = useMissionStore((s) => s.queueLocationPing);
  const pendingPings = useMissionStore((s) => s.pendingLocationPings);
  const clearPendingPings = useMissionStore((s) => s.clearPendingPings);

  const [currentLocation, setCurrentLocation] = useState<Location.LocationObject | null>(null);
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const locationSubscription = useRef<Location.LocationSubscription | null>(null);
  const mapRef = useRef<MapView>(null);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Location permission is needed to use live tracking.');
        return;
      }
      if (Platform.OS !== 'web') {
        await Location.requestBackgroundPermissionsAsync();
      }
      setPermissionGranted(true);

      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setCurrentLocation(loc);
    })();
  }, []);

  useEffect(() => {
    Battery.getBatteryLevelAsync().then(setBatteryLevel).catch(() => null);
    const battSub = Battery.addBatteryLevelListener(({ batteryLevel: lvl }) => setBatteryLevel(lvl));
    return () => battSub.remove();
  }, []);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) => setIsOnline(!!state.isConnected));
    return () => unsub();
  }, []);

  const sendPendingPings = useCallback(async () => {
    if (pendingPings.length === 0 || !isOnline) return;
    for (const ping of pendingPings) {
      try {
        await sendLocationPing(ping);
      } catch {
        break;
      }
    }
    clearPendingPings();
  }, [pendingPings, isOnline, clearPendingPings]);

  useEffect(() => {
    if (isOnline && pendingPings.length > 0) {
      sendPendingPings();
    }
  }, [isOnline, pendingPings, sendPendingPings]);

  const startTracking = useCallback(async () => {
    if (!permissionGranted || !user) return;

    locationSubscription.current = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 10 },
      (loc) => setCurrentLocation(loc)
    );

    intervalRef.current = setInterval(async () => {
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const ping = {
        pilot_id: user.id,
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        accuracy: loc.coords.accuracy ?? undefined,
        altitude: loc.coords.altitude ?? undefined,
        heading: loc.coords.heading ?? undefined,
        speed: loc.coords.speed ?? undefined,
        mission_id: activeMission?.id,
      };

      if (isOnline) {
        try {
          await sendLocationPing(ping);
        } catch {
          queueLocationPing(ping);
        }
      } else {
        queueLocationPing(ping);
      }
    }, PING_INTERVAL_MS);

    setTracking(true);
  }, [permissionGranted, user, activeMission, isOnline, queueLocationPing, setTracking]);

  const stopTracking = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    locationSubscription.current?.remove();
    locationSubscription.current = null;
    setTracking(false);
  }, [setTracking]);

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      locationSubscription.current?.remove();
    };
  }, []);

  function handleToggle(value: boolean) {
    if (value) startTracking();
    else stopTracking();
  }

  const region = currentLocation
    ? {
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      }
    : {
        latitude: 37.7749,
        longitude: -122.4194,
        latitudeDelta: 0.1,
        longitudeDelta: 0.1,
      };

  return (
    <View style={styles.container}>
      <MapView ref={mapRef} style={styles.map} region={region} showsUserLocation>
        {currentLocation && (
          <Circle
            center={{ latitude: currentLocation.coords.latitude, longitude: currentLocation.coords.longitude }}
            radius={currentLocation.coords.accuracy ?? 20}
            strokeColor="#3b82f640"
            fillColor="#3b82f620"
          />
        )}
        {activeMission && activeMission.location_lat !== 0 && (
          <Marker
            coordinate={{ latitude: activeMission.location_lat, longitude: activeMission.location_lng }}
            title={activeMission.title}
            pinColor="#f59e0b"
          />
        )}
      </MapView>

      <View style={styles.overlay}>
        <View style={styles.statusBar}>
          <StatusIndicator label="GPS" value={currentLocation ? 'Active' : 'Searching'} ok={!!currentLocation} />
          <StatusIndicator
            label="Battery"
            value={batteryLevel !== null ? `${Math.round(batteryLevel * 100)}%` : '--'}
            ok={(batteryLevel ?? 1) > 0.2}
          />
          <StatusIndicator label="Network" value={isOnline ? 'Online' : 'Offline'} ok={isOnline} />
          {pendingPings.length > 0 && (
            <StatusIndicator label="Queued" value={`${pendingPings.length}`} ok={false} />
          )}
        </View>

        <View style={styles.trackingControl}>
          <View>
            <Text style={styles.trackingLabel}>GPS Broadcast</Text>
            <Text style={styles.trackingSubLabel}>
              {isTracking ? 'Sending location every 30s' : 'Tap to start broadcasting'}
            </Text>
          </View>
          <Switch
            value={isTracking}
            onValueChange={handleToggle}
            trackColor={{ false: '#334155', true: '#3b82f6' }}
            thumbColor={isTracking ? '#fff' : '#64748b'}
            disabled={!permissionGranted}
          />
        </View>

        {activeMission && (
          <View style={styles.missionBanner}>
            <Text style={styles.missionBannerLabel}>Active Mission</Text>
            <Text style={styles.missionBannerTitle} numberOfLines={1}>{activeMission.title}</Text>
          </View>
        )}

        {currentLocation && (
          <TouchableOpacity
            style={styles.centerBtn}
            onPress={() => mapRef.current?.animateToRegion(region, 500)}
          >
            <Text style={styles.centerBtnText}>⌖ Center</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

function StatusIndicator({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return (
    <View style={styles.indicator}>
      <View style={[styles.indicatorDot, { backgroundColor: ok ? '#22c55e' : '#ef4444' }]} />
      <Text style={styles.indicatorLabel}>{label}</Text>
      <Text style={[styles.indicatorValue, { color: ok ? '#22c55e' : '#ef4444' }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  overlay: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  statusBar: {
    backgroundColor: '#0f172aee',
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  indicator: { alignItems: 'center', gap: 2 },
  indicatorDot: { width: 8, height: 8, borderRadius: 4 },
  indicatorLabel: { fontSize: 10, color: '#64748b', textTransform: 'uppercase' },
  indicatorValue: { fontSize: 11, fontWeight: '700' },
  trackingControl: {
    backgroundColor: '#1e293b',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  trackingLabel: { fontSize: 16, fontWeight: '700', color: '#f8fafc', marginBottom: 2 },
  trackingSubLabel: { fontSize: 13, color: '#64748b' },
  missionBanner: {
    backgroundColor: '#f59e0b20',
    borderTopWidth: 1,
    borderColor: '#f59e0b40',
    paddingHorizontal: 20,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  missionBannerLabel: { fontSize: 11, fontWeight: '700', color: '#f59e0b', textTransform: 'uppercase' },
  missionBannerTitle: { flex: 1, fontSize: 14, color: '#fbbf24' },
  centerBtn: {
    position: 'absolute',
    top: -52,
    right: 16,
    backgroundColor: '#1e293b',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  centerBtnText: { color: '#f8fafc', fontSize: 13, fontWeight: '600' },
});
