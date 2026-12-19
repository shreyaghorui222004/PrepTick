import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { AuthUser } from '../types/models';

WebBrowser.maybeCompleteAuthSession();

interface GoogleUserInfoResponse {
  sub?: string;
  name?: string;
  email?: string;
  picture?: string;
}

export function resolveGoogleClientIds(saved: {
  androidClientId: string;
  webClientId: string;
}): { androidClientId: string; webClientId: string } {
  const extra = (Constants.expoConfig?.extra ?? {}) as {
    googleAndroidClientId?: string;
    googleWebClientId?: string;
  };

  return {
    androidClientId: saved.androidClientId.trim() || (extra.googleAndroidClientId ?? '').trim(),
    webClientId: saved.webClientId.trim() || (extra.googleWebClientId ?? '').trim(),
  };
}

export async function fetchGoogleUserProfile(accessToken: string): Promise<AuthUser> {
  const res = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch Google profile (${res.status}).`);
  }

  const info = (await res.json()) as GoogleUserInfoResponse;
  if (!info.email && !info.sub) {
    throw new Error('Google did not return profile information.');
  }

  return {
    id: info.sub ?? info.email ?? `google_${Date.now()}`,
    name: info.name?.trim() || info.email?.split('@')[0] || 'Student',
    email: info.email ?? '',
    avatarUrl: info.picture ?? null,
    provider: 'google',
    signedInAt: new Date().toISOString(),
  };
}
