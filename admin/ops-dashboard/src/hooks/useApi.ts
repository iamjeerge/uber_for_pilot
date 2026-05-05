import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type {
  Pilot,
  Mission,
  DashboardStats,
  ExpiringCert,
  PilotLocation,
  WeatherData,
  NearestPilot,
  LoginCredentials,
  AuthResponse,
  MissionAsset,
  MissionMessage,
} from '@/types'

// Auth
export function useLogin() {
  return useMutation({
    mutationFn: (creds: LoginCredentials) =>
      api.post<AuthResponse>('/auth/login', creds).then((r) => r.data),
  })
}

// Dashboard
export function useDashboardStats() {
  return useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: () => api.get<DashboardStats>('/dashboard/stats').then((r) => r.data),
    refetchInterval: 30_000,
  })
}

// Pilots
export function usePilots(params?: { is_available?: boolean; verification_status?: string }) {
  return useQuery({
    queryKey: ['pilots', params],
    queryFn: () => api.get<Pilot[]>('/pilots/', { params }).then((r) => r.data),
  })
}

export function usePilot(id: string) {
  return useQuery({
    queryKey: ['pilots', id],
    queryFn: () => api.get<Pilot>(`/pilots/${id}`).then((r) => r.data),
    enabled: !!id,
  })
}

export function useVerifyPilot() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action, reason }: { id: string; action: 'approve' | 'reject'; reason?: string }) =>
      api.post(`/pilots/${id}/verify`, { action, reason }).then((r) => r.data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ['pilots', id] })
      qc.invalidateQueries({ queryKey: ['pilots'] })
    },
  })
}

// Missions
export function useMissions(status?: string) {
  return useQuery({
    queryKey: ['missions', status],
    queryFn: () => api.get<Mission[]>('/missions/', { params: status ? { status } : undefined }).then((r) => r.data),
    refetchInterval: 15_000,
  })
}

export function useMission(id: string) {
  return useQuery({
    queryKey: ['missions', id],
    queryFn: () => api.get<Mission>(`/missions/${id}`).then((r) => r.data),
    enabled: !!id,
  })
}

export function useCreateMission() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: Partial<Mission>) => api.post<Mission>('/missions/', data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['missions'] }),
  })
}

export function useTransitionMission() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action, note }: { id: string; action: string; note?: string }) =>
      api.post(`/missions/${id}/transition`, { action, note }).then((r) => r.data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ['missions', id] })
      qc.invalidateQueries({ queryKey: ['missions'] })
    },
  })
}

export function useSendMessage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ missionId, body }: { missionId: string; body: string }) =>
      api.post<MissionMessage>(`/missions/${missionId}/messages`, { body }).then((r) => r.data),
    onSuccess: (_, { missionId }) => {
      qc.invalidateQueries({ queryKey: ['missions', missionId] })
    },
  })
}

export function useUploadAsset() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ missionId, formData }: { missionId: string; formData: FormData }) =>
      api.post<MissionAsset>(`/missions/${missionId}/assets`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      }).then((r) => r.data),
    onSuccess: (_, { missionId }) => {
      qc.invalidateQueries({ queryKey: ['missions', missionId] })
    },
  })
}

// Compliance
export function useExpiringCerts() {
  return useQuery({
    queryKey: ['expiring-certs'],
    queryFn: () => api.get<ExpiringCert[]>('/admin/certifications/expiring').then((r) => r.data),
    refetchInterval: 60_000,
  })
}

// Map
export function usePilotLocations() {
  return useQuery({
    queryKey: ['pilot-locations'],
    queryFn: () => api.get<PilotLocation[]>('/map/pilots').then((r) => r.data),
    refetchInterval: 10_000,
  })
}

// Weather
export function useWeather(lat?: number, lng?: number, date?: string) {
  return useQuery({
    queryKey: ['weather', lat, lng, date],
    queryFn: () =>
      api.get<WeatherData>('/weather', { params: { lat, lng, date } }).then((r) => r.data),
    enabled: !!lat && !!lng,
  })
}

// Nearest pilots
export function useNearestPilots(lat?: number, lng?: number) {
  return useQuery({
    queryKey: ['nearest-pilots', lat, lng],
    queryFn: () =>
      api.get<NearestPilot[]>('/pilots/nearest', { params: { lat, lng } }).then((r) => r.data),
    enabled: !!lat && !!lng,
  })
}
