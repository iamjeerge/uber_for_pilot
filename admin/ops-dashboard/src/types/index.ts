export type MissionStatus = 'DRAFT' | 'BRIEFED' | 'DISPATCHED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
export type MissionType = 'SURVEY' | 'INSPECTION' | 'DELIVERY' | 'SURVEILLANCE' | 'PHOTOGRAPHY' | 'OTHER'
export type PilotVerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED'
export type CertStatus = 'VALID' | 'EXPIRING' | 'EXPIRED'

export interface Pilot {
  id: string
  full_name: string
  email: string
  phone?: string
  bio?: string
  latitude?: number
  longitude?: number
  is_available: boolean
  verification_status: PilotVerificationStatus
  created_at: string
  certifications?: Certification[]
  drones?: Drone[]
}

export interface Certification {
  id: string
  pilot_id: string
  cert_type: string
  cert_number: string
  issued_at: string
  expires_at: string
  status: CertStatus
}

export interface Drone {
  id: string
  pilot_id: string
  make: string
  model: string
  serial_number: string
  max_payload_kg?: number
  max_flight_time_min?: number
  is_active: boolean
}

export interface Mission {
  id: string
  title: string
  mission_type: MissionType
  status: MissionStatus
  latitude: number
  longitude: number
  altitude_m?: number
  scheduled_at?: string
  notes?: string
  pilot_id?: string
  coordinator_id: string
  created_at: string
  updated_at: string
  pilot?: Pilot
  assets?: MissionAsset[]
  messages?: MissionMessage[]
  audit_logs?: AuditLog[]
}

export interface MissionAsset {
  id: string
  mission_id: string
  file_name: string
  file_type: string
  file_url: string
  asset_kind: 'BRIEFING' | 'SITE_PHOTO' | 'POST_MISSION' | 'OTHER'
  uploaded_at: string
}

export interface MissionMessage {
  id: string
  mission_id: string
  sender_id: string
  sender_role: 'COORDINATOR' | 'PILOT'
  body: string
  sent_at: string
}

export interface AuditLog {
  id: string
  mission_id: string
  actor_id: string
  actor_role: string
  action: string
  old_status?: MissionStatus
  new_status?: MissionStatus
  note?: string
  created_at: string
}

export interface DashboardStats {
  active_missions: number
  pilots_online: number
  pending_verifications: number
  mission_status_distribution: Record<MissionStatus, number>
  recent_activity: ActivityItem[]
}

export interface ActivityItem {
  id: string
  type: 'MISSION_CREATED' | 'MISSION_STATUS_CHANGED' | 'PILOT_VERIFIED' | 'CERT_EXPIRING'
  description: string
  timestamp: string
  entity_id?: string
}

export interface ExpiringCert {
  pilot_id: string
  pilot_name: string
  pilot_email: string
  cert_type: string
  expires_at: string
  days_until_expiry: number
}

export interface PilotLocation {
  pilot_id: string
  pilot_name: string
  latitude: number
  longitude: number
  is_available: boolean
  last_seen: string
}

export interface WeatherData {
  temperature_c: number
  wind_speed_kmh: number
  wind_direction: string
  precipitation_mm: number
  visibility_km: number
  condition: string
  is_suitable_for_flight: boolean
}

export interface LoginCredentials {
  email: string
  password: string
}

export interface AuthResponse {
  access_token: string
  token_type: string
  coordinator: {
    id: string
    email: string
    full_name: string
  }
}

export interface NearestPilot {
  pilot: Pilot
  distance_km: number
}
