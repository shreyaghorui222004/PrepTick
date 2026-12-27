import { TurboModuleRegistry } from 'react-native';
import Constants from 'expo-constants';
import type * as GoogleSignInModule from '@react-native-google-signin/google-signin';
import { AuthUser } from '../types/models';

function getNativeGoogleModule(): typeof GoogleSignInModule | null {
  if (Constants.appOwnership === 'expo') {
    return null;
  }
  try {
    const turbo = TurboModuleRegistry.get('RNGoogleSignin');
    if (!turbo) {
      return null;
    }
    // Lazy require avoids TurboModuleRegistry.getEnforcing crash inside Expo Go.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('@react-native-google-signin/google-signin') as typeof GoogleSignInModule;
  } catch {
    return null;
  }
}

export function isNativeGoogleSignInAvailable(): boolean {
  return getNativeGoogleModule() !== null;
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

/**
 * Signs in using the native Android/iOS Google Sign-In SDK (Play Services / Credential Manager).
 * Returns null if the user cancels the account picker.
 */
export async function signInWithNativeGoogle(webClientId: string): Promise<AuthUser | null> {
  const mod = getNativeGoogleModule();
  if (!mod) {
    throw new Error(
      'Native Google Sign-In is only available in the installed PrepTick APK build (not Expo Go).'
    );
  }

  const cleanWebClientId = webClientId.trim();
  if (!cleanWebClientId) {
    throw new Error('Google Web Client ID is missing. Add it in Google OAuth Setup.');
  }

  mod.GoogleSignin.configure({
    webClientId: cleanWebClientId,
  });

  await mod.GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

  try {
    const response = await mod.GoogleSignin.signIn();
    if (response.type === 'cancelled') {
      return null;
    }
    const u = response.data.user;
    return {
      id: u.id || u.email,
      name: u.name?.trim() || u.givenName?.trim() || u.email.split('@')[0] || 'Student',
      email: u.email,
      avatarUrl: u.photo ?? null,
      provider: 'google',
      signedInAt: new Date().toISOString(),
    };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === mod.statusCodes.SIGN_IN_CANCELLED) {
      return null;
    }
    if (code === mod.statusCodes.IN_PROGRESS) {
      throw new Error('Google Sign-In is already open.');
    }
    if (code === mod.statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
      throw new Error('Google Play Services is not available or needs updating.');
    }
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(msg || 'Google Sign-In failed.');
  }
}

export async function signOutNativeGoogle(): Promise<void> {
  const mod = getNativeGoogleModule();
  if (!mod) return;
  try {
    if (mod.GoogleSignin.hasPreviousSignIn()) {
      await mod.GoogleSignin.signOut();
    }
  } catch {
    // Ignore native sign-out failures when signing out locally.
  }
}
