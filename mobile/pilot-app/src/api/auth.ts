import { apiClient, saveTokens, clearTokens } from './client';
import type { User, AuthTokens } from '../types';

export async function login(email: string, password: string): Promise<{ user: User; tokens: AuthTokens }> {
  const params = new URLSearchParams();
  params.append('username', email);
  params.append('password', password);

  const { data } = await apiClient.post<AuthTokens>('/auth/token', params.toString(), {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });

  await saveTokens(data.access_token, data.refresh_token);

  const user = await getMe();
  return { user, tokens: data };
}

export async function logout(): Promise<void> {
  await clearTokens();
}

export async function getMe(): Promise<User> {
  const { data } = await apiClient.get<User>('/auth/me');
  return data;
}
