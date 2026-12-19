import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Google from 'expo-auth-session/providers/google';
import { Ionicons } from '@expo/vector-icons';
import { usePrepTick } from '../context/PrepTickContext';
import { theme } from '../theme/tokens';
import { fetchGoogleUserProfile, resolveGoogleClientIds } from '../services/googleAuth';

interface GoogleSignInTriggerProps {
  androidClientId: string;
  webClientId: string;
  accentColor: string;
  onSuccess: (accessToken: string) => void;
  onError: (message: string) => void;
}

const GoogleSignInTrigger: React.FC<GoogleSignInTriggerProps> = ({
  androidClientId,
  webClientId,
  accentColor,
  onSuccess,
  onError,
}) => {
  const [busy, setBusy] = useState(false);

  const [request, response, promptAsync] = Google.useAuthRequest({
    androidClientId: androidClientId || undefined,
    webClientId: webClientId || undefined,
    selectAccount: true,
  });

  useEffect(() => {
    if (!response) return;
    if (response.type === 'success') {
      const token = response.authentication?.accessToken;
      if (token) {
        onSuccess(token);
      } else {
        onError('Google sign-in completed without an access token.');
      }
      setBusy(false);
    } else if (response.type === 'error') {
      onError(response.error?.message ?? 'Google sign-in failed.');
      setBusy(false);
    } else {
      setBusy(false);
    }
  }, [response, onSuccess, onError]);

  return (
    <TouchableOpacity
      style={[styles.googleBtn, (!request || busy) && { opacity: 0.7 }]}
      disabled={!request || busy}
      onPress={() => {
        setBusy(true);
        void promptAsync();
      }}
      activeOpacity={0.85}
    >
      {busy ? (
        <ActivityIndicator size="small" color="#0B1120" />
      ) : (
        <Ionicons name="logo-google" size={20} color="#0B1120" />
      )}
      <Text style={styles.googleBtnText}>
        {busy ? 'Signing in...' : 'Continue with Google'}
      </Text>
      <View style={[styles.googleAccentDot, { backgroundColor: accentColor }]} />
    </TouchableOpacity>
  );
};

export const AuthScreen: React.FC = () => {
  const {
    accentColor,
    googleClientIds,
    signInUser,
    updateGoogleClientIds,
  } = usePrepTick();

  const resolvedIds = resolveGoogleClientIds(googleClientIds);
  const hasGoogleConfig =
    Boolean(resolvedIds.androidClientId) || Boolean(resolvedIds.webClientId);

  const [setupOpen, setSetupOpen] = useState(false);
  const [draftAndroidId, setDraftAndroidId] = useState(resolvedIds.androidClientId);
  const [draftWebId, setDraftWebId] = useState(resolvedIds.webClientId);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [guestName, setGuestName] = useState('');

  const handleGoogleAccessToken = async (token: string) => {
    setLoadingProfile(true);
    try {
      const profile = await fetchGoogleUserProfile(token);
      await signInUser(profile);
    } catch (err) {
      Alert.alert(
        'Google Sign-In Error',
        err instanceof Error ? err.message : 'Unable to fetch Google profile.'
      );
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleContinueOffline = async () => {
    await signInUser({
      id: 'local_student',
      name: guestName.trim() || 'Student',
      email: 'Offline Mode · Local SQLite',
      avatarUrl: null,
      provider: 'guest',
      signedInAt: new Date().toISOString(),
    });
  };

  const handleSaveClientIds = async () => {
    await updateGoogleClientIds({
      androidClientId: draftAndroidId.trim(),
      webClientId: draftWebId.trim(),
    });
    setSetupOpen(false);
    Alert.alert(
      'Google OAuth Saved',
      'You can now tap Continue with Google to sign in.'
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.heroCard}>
            <Image
              source={require('../../assets/icon.png')}
              style={styles.appLogo}
            />
            <Text style={styles.brand}>PrepTick</Text>
            <Text style={styles.tagline}>
              Placements · AI Quizzes · DSA, SQL, Aptitude &amp; LLM Prep
            </Text>

            <View style={styles.featurePills}>
              {[
                ['sparkles-outline', 'Groq AI Quiz & Analytics'],
                ['checkbox-outline', 'Tasks, Habits & Circle Focus'],
                ['briefcase-outline', '663 Companies & Applications'],
              ].map(([icon, text]) => (
                <View key={text} style={styles.featureRow}>
                  <Ionicons
                    name={icon as keyof typeof Ionicons.glyphMap}
                    size={16}
                    color={accentColor}
                  />
                  <Text style={styles.featureText}>{text}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.authBox}>
            <Text style={styles.authHeading}>Sign in to PrepTick</Text>
            <Text style={styles.authSub}>
              Connect your Google account for your profile, or continue offline anytime.
            </Text>

            {loadingProfile ? (
              <View style={styles.loadingPill}>
                <ActivityIndicator size="small" color={accentColor} />
                <Text style={styles.loadingText}>Loading Google profile...</Text>
              </View>
            ) : hasGoogleConfig ? (
              <GoogleSignInTrigger
                androidClientId={resolvedIds.androidClientId}
                webClientId={resolvedIds.webClientId}
                accentColor={accentColor}
                onSuccess={handleGoogleAccessToken}
                onError={(msg) => Alert.alert('Google Sign-In', msg)}
              />
            ) : (
              <TouchableOpacity
                style={styles.googleBtn}
                onPress={() => setSetupOpen(true)}
                activeOpacity={0.85}
              >
                <Ionicons name="logo-google" size={20} color="#0B1120" />
                <Text style={styles.googleBtnText}>Set up Google Sign-In</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.oauthLinkBtn}
              onPress={() => {
                setDraftAndroidId(resolvedIds.androidClientId);
                setDraftWebId(resolvedIds.webClientId);
                setSetupOpen(true);
              }}
            >
              <Ionicons name="key-outline" size={14} color={theme.colors.textSecondary} />
              <Text style={styles.oauthLinkText}>
                {hasGoogleConfig ? 'Update Google OAuth Client ID' : 'Enter Google OAuth Client ID'}
              </Text>
            </TouchableOpacity>

            <View style={styles.orRow}>
              <View style={styles.orLine} />
              <Text style={styles.orText}>OR</Text>
              <View style={styles.orLine} />
            </View>

            <TextInput
              style={styles.nameInput}
              placeholder="Your name (optional for offline mode)"
              placeholderTextColor={theme.colors.textMuted}
              value={guestName}
              onChangeText={setGuestName}
            />

            <TouchableOpacity
              style={[styles.offlineBtn, { borderColor: accentColor }]}
              onPress={handleContinueOffline}
            >
              <Ionicons name="person-outline" size={17} color={accentColor} />
              <Text style={[styles.offlineBtnText, { color: accentColor }]}>
                Continue Without Google
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Google OAuth Setup Modal */}
      <Modal
        visible={setupOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setSetupOpen(false)}
      >
        <SafeAreaView style={styles.modalSafe} edges={['top', 'bottom']}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setSetupOpen(false)}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Google OAuth Setup</Text>
            <TouchableOpacity onPress={handleSaveClientIds}>
              <Text style={[styles.saveText, { color: accentColor }]}>Save</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
            <View style={styles.guideCard}>
              <Text style={styles.guideTitle}>Google Cloud Console Setup (Free)</Text>
              <Text style={styles.guideStep}>
                1. Open Google Cloud Console → APIs &amp; Services → Credentials → Create OAuth Client ID.
              </Text>
              <Text style={styles.guideStep}>
                2. Choose <Text style={styles.bold}>Android</Text> with package name:{' '}
                <Text style={styles.codeText}>com.preptick.app</Text> and your EAS SHA-1 fingerprint (from `eas credentials -p android`).
              </Text>
              <Text style={styles.guideStep}>
                3. Paste the generated Android Client ID below (or in `app.json` before building APK).
              </Text>
            </View>

            <Text style={styles.fieldLabel}>Android OAuth Client ID</Text>
            <TextInput
              style={styles.fieldInput}
              placeholder="xxxxxxxxxx-xxxxxxxxxxxxxxxx.apps.googleusercontent.com"
              placeholderTextColor={theme.colors.textMuted}
              value={draftAndroidId}
              onChangeText={setDraftAndroidId}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <Text style={styles.fieldLabel}>Web Client ID (optional, for Web/Expo)</Text>
            <TextInput
              style={styles.fieldInput}
              placeholder="xxxxxxxxxx-xxxxxxxxxxxxxxxx.apps.googleusercontent.com"
              placeholderTextColor={theme.colors.textMuted}
              value={draftWebId}
              onChangeText={setDraftWebId}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  content: {
    flexGrow: 1,
    padding: 20,
    justifyContent: 'center',
    gap: 18,
  },
  heroCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: 22,
    alignItems: 'center',
  },
  appLogo: {
    width: 76,
    height: 76,
    borderRadius: 18,
    marginBottom: 12,
  },
  brand: {
    fontSize: 28,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
  },
  featurePills: {
    width: '100%',
    marginTop: 18,
    gap: 10,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  featureText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  authBox: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: 18,
  },
  authHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  authSub: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 3,
    marginBottom: 14,
    lineHeight: 18,
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: theme.radius.md,
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  googleBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0B1120',
  },
  googleAccentDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  loadingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    backgroundColor: theme.colors.background,
    borderRadius: theme.radius.md,
  },
  loadingText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  oauthLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
  },
  oauthLinkText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 8,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: theme.colors.border,
  },
  orText: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.textMuted,
  },
  nameInput: {
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: theme.colors.textPrimary,
    marginBottom: 10,
  },
  offlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    backgroundColor: theme.colors.background,
  },
  offlineBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  modalSafe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  saveText: {
    fontSize: 15,
    fontWeight: '700',
  },
  modalContent: {
    padding: 16,
    paddingBottom: 36,
  },
  guideCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 14,
    gap: 8,
    marginBottom: 14,
  },
  guideTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  guideStep: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    lineHeight: 18,
  },
  bold: {
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  codeText: {
    fontFamily: 'monospace',
    color: '#2DD4BF',
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    marginTop: 10,
    marginBottom: 6,
  },
  fieldInput: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 12,
    fontSize: 13.5,
    color: theme.colors.textPrimary,
  },
});
