import { apiClient } from './client';
import type { Certification, Drone, LocationPing } from '../types';

export async function getCertifications(pilotId: string): Promise<Certification[]> {
  const { data } = await apiClient.get<Certification[]>(`/pilots/${pilotId}/certifications`);
  return data;
}

export async function getDrones(pilotId: string): Promise<Drone[]> {
  const { data } = await apiClient.get<Drone[]>(`/pilots/${pilotId}/drones`);
  return data;
}

export async function addDrone(
  pilotId: string,
  drone: Omit<Drone, 'id' | 'pilot_id' | 'created_at'>
): Promise<Drone> {
  const { data } = await apiClient.post<Drone>(`/pilots/${pilotId}/drones`, drone);
  return data;
}

export async function sendLocationPing(ping: Omit<LocationPing, 'timestamp'>): Promise<void> {
  await apiClient.post('/pilots/location', {
    ...ping,
    timestamp: new Date().toISOString(),
  });
}

export async function uploadCertification(
  pilotId: string,
  uri: string,
  mimeType: string,
  fileName: string,
  meta: { name: string; issuing_authority: string; issued_date: string; expiry_date?: string }
): Promise<Certification> {
  const formData = new FormData();
  formData.append('file', { uri, type: mimeType, name: fileName } as unknown as Blob);
  formData.append('name', meta.name);
  formData.append('issuing_authority', meta.issuing_authority);
  formData.append('issued_date', meta.issued_date);
  if (meta.expiry_date) formData.append('expiry_date', meta.expiry_date);

  const { data } = await apiClient.post<Certification>(
    `/pilots/${pilotId}/certifications`,
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  );
  return data;
}
