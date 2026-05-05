import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Mission, LocationPing } from '../types';

interface MissionState {
  cachedMissions: Mission[];
  activeMission: Mission | null;
  pendingLocationPings: Omit<LocationPing, 'timestamp'>[];
  isTracking: boolean;
  setCachedMissions: (missions: Mission[]) => void;
  setActiveMission: (mission: Mission | null) => void;
  setTracking: (tracking: boolean) => void;
  queueLocationPing: (ping: Omit<LocationPing, 'timestamp'>) => void;
  clearPendingPings: () => void;
  removeSentPings: (count: number) => void;
}

export const useMissionStore = create<MissionState>()(
  persist(
    (set) => ({
      cachedMissions: [],
      activeMission: null,
      pendingLocationPings: [],
      isTracking: false,
      setCachedMissions: (cachedMissions) => set({ cachedMissions }),
      setActiveMission: (activeMission) => set({ activeMission }),
      setTracking: (isTracking) => set({ isTracking }),
      queueLocationPing: (ping) =>
        set((state) => ({
          pendingLocationPings: [...state.pendingLocationPings, ping].slice(-100),
        })),
      clearPendingPings: () => set({ pendingLocationPings: [] }),
      removeSentPings: (count) =>
        set((state) => ({
          pendingLocationPings: state.pendingLocationPings.slice(count),
        })),
    }),
    {
      name: 'mission-store',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        cachedMissions: state.cachedMissions,
        activeMission: state.activeMission,
        pendingLocationPings: state.pendingLocationPings,
      }),
    }
  )
);
