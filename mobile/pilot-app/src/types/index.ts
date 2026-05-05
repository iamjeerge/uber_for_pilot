export interface User {
  id: string;
  email: string;
  full_name: string;
  phone?: string;
  license_number?: string;
  status: 'active' | 'inactive' | 'suspended';
  created_at: string;
}

export type MissionStatus =
  | 'PENDING'
  | 'ASSIGNED'
  | 'DISPATCHED'
  | 'BRIEFED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export type MissionType =
  | 'SURVEILLANCE'
  | 'DELIVERY'
  | 'INSPECTION'
  | 'MAPPING'
  | 'PHOTOGRAPHY'
  | 'OTHER';

export interface Mission {
  id: string;
  title: string;
  description?: string;
  type: MissionType;
  status: MissionStatus;
  scheduled_time: string;
  location_lat: number;
  location_lng: number;
  location_address?: string;
  notes?: string;
  coordinator_name?: string;
  coordinator_phone?: string;
  pilot_id: string;
  created_at: string;
  updated_at: string;
}

export interface Certification {
  id: string;
  pilot_id: string;
  name: string;
  issuing_authority: string;
  certificate_number?: string;
  issued_date: string;
  expiry_date?: string;
  status: 'active' | 'expired' | 'pending';
  document_url?: string;
}

export interface Drone {
  id: string;
  pilot_id: string;
  make: string;
  model: string;
  serial_number: string;
  registration_number?: string;
  status: 'active' | 'maintenance' | 'retired';
  created_at: string;
}

export interface LocationPing {
  pilot_id: string;
  latitude: number;
  longitude: number;
  accuracy?: number;
  altitude?: number;
  heading?: number;
  speed?: number;
  timestamp: string;
  mission_id?: string;
}

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface ApiError {
  detail: string;
  status_code?: number;
}
