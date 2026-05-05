import { apiClient } from './client';
import type { Mission, MissionStatus } from '../types';

export async function getMissions(pilotId: string): Promise<Mission[]> {
  const { data } = await apiClient.get<Mission[]>(`/pilots/${pilotId}/missions`);
  return data;
}

export async function getMission(missionId: string): Promise<Mission> {
  const { data } = await apiClient.get<Mission>(`/missions/${missionId}`);
  return data;
}

export async function updateMissionStatus(
  missionId: string,
  status: MissionStatus
): Promise<Mission> {
  const { data } = await apiClient.patch<Mission>(`/missions/${missionId}/status`, { status });
  return data;
}

export async function uploadMissionAsset(
  missionId: string,
  uri: string,
  mimeType: string,
  fileName: string
): Promise<{ id: string; url: string }> {
  const formData = new FormData();
  formData.append('file', {
    uri,
    type: mimeType,
    name: fileName,
  } as unknown as Blob);

  const { data } = await apiClient.post(`/missions/${missionId}/assets`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}
