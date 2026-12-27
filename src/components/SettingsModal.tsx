import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePrepTick } from '../context/PrepTickContext';
import { ACCENT_PRESETS, theme } from '../theme/tokens';
import { formatDisplayTime, toLocalDateString, toLocalTimeString } from '../utils/date';
import { sendTestRoutineNotification } from '../services/notifications';
import { parseBackupPayload } from '../db/repositories/backupRepo';
import { GROQ_MODELS, testGroqConnection } from '../services/groqService';

interface SettingsModalProps {
  visible: boolean;
  onClose: () => void;
}

type RoutineTarget = 'morning' | 'night' | null;

function timeStringToDate(timeStr: string): Date {
  const [hh, mm] = timeStr.split(':').map(Number);
  const d = new Date();
  d.setHours(hh || 8, mm || 0, 0, 0);
  return d;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ visible, onClose }) => {
  const {
    tasks,
    habits,
    placementQuestions,
    aptitudeTopics,
    resumeQuestions,
    llmQuestions,
    companies,
    resources,
    applications,
    quizAttempts,
    routineSettings,
    accentColor,
    groqApiKey,
    groqModel,
    authUser,
    notificationsGranted,
    updateRoutineSettings,
    updateAccentColor,
    updateGroqConfig,
    signOutUser,
    requestNotificationPermissions,
    exportBackupJson,
    restoreFromBackup,
  } = usePrepTick();

  const [pickingTarget, setPickingTarget] = useState<RoutineTarget>(null);
  const [backupBusy, setBackupBusy] = useState(false);
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [pastedJson, setPastedJson] = useState('');
  const [draftGroqKey, setDraftGroqKey] = useState(groqApiKey);
  const [testingGroq, setTestingGroq] = useState(false);

  useEffect(() => {
    if (visible) {
      setDraftGroqKey(groqApiKey);
    }
  }, [visible, groqApiKey]);

  const handleSaveGroq = async () => {
    await updateGroqConfig({ apiKey: draftGroqKey, model: groqModel });
    Alert.alert('Saved', 'Groq API key updated.');
  };

  const handleTestGroq = async () => {
    setTestingGroq(true);
    try {
      await testGroqConnection(draftGroqKey, groqModel);
      await updateGroqConfig({ apiKey: draftGroqKey, model: groqModel });
      Alert.alert('Groq Connected', 'API key verified and saved!');
    } catch (err) {
      Alert.alert('Groq Error', err instanceof Error ? err.message : 'Test failed.');
    } finally {
      setTestingGroq(false);
    }
  };

  const handleTimePicked = async (event: DateTimePickerEvent, selected?: Date) => {
    const target = pickingTarget;
    setPickingTarget(null);
    if (event.type !== 'set' || !selected || !target) return;

    const newTime = toLocalTimeString(selected);
    if (target === 'morning') {
      await updateRoutineSettings({ ...routineSettings, morningPlanTime: newTime });
    } else {
      await updateRoutineSettings({ ...routineSettings, nightReviewTime: newTime });
    }
  };

  const handleTestNotif = async () => {
    const ok = await sendTestRoutineNotification();
    Alert.alert(
      ok ? 'Test scheduled' : 'Permission needed',
      ok
        ? 'A test PrepTick notification will arrive in ~2 seconds.'
        : 'Enable notifications for PrepTick in Android Settings.'
    );
  };

  const handleExportBackup = async () => {
    setBackupBusy(true);
    try {
      const { json } = await exportBackupJson();
      const dateTag = toLocalDateString();
      const fileName = `PrepTick-backup-${dateTag}.json`;
      const outFile = new File(Paths.cache, fileName);
      if (outFile.exists) {
        outFile.delete();
      }
      outFile.create();
      await outFile.write(json);

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(outFile.uri, {
          mimeType: 'application/json',
          dialogTitle: 'Save PrepTick JSON Backup',
          UTI: 'public.json',
        });
      } else {
        await Share.share({
          title: fileName,
          message: json,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to export backup.';
      Alert.alert('Export failed', msg);
    } finally {
      setBackupBusy(false);
    }
  };

  const confirmAndRestore = (rawJson: string) => {
    try {
      const { payload, summary } = parseBackupPayload(rawJson);
      const previewLines = [
        `• Tasks: ${summary.tasks ?? 0}`,
        `• Habits: ${summary.habits ?? 0}`,
        `• DSA / SQL: ${summary.placement_questions ?? 0}`,
        `• Aptitude: ${summary.aptitude_topics ?? 0}`,
        `• Resume Qs: ${summary.resume_questions ?? 0}`,
        `• LLM Qs: ${summary.llm_questions ?? 0}`,
        `• AI Quizzes: ${summary.quiz_attempts ?? 0}`,
        `• Finance To-Do: ${summary.finance_tasks ?? 0}`,
        `• Companies: ${summary.companies ?? 0}`,
        `• Applications: ${summary.applications ?? 0}`,
      ].join('\n');

      Alert.alert(
        'Restore Backup?',
        `This replaces current local data with this backup:\n\n${previewLines}`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Restore Now',
            style: 'destructive',
            onPress: async () => {
              setBackupBusy(true);
              try {
                await restoreFromBackup(payload);
                setPasteModalOpen(false);
                setPastedJson('');
                Alert.alert('Restore complete', 'All PrepTick data has been restored.');
              } catch (restoreErr) {
                const msg =
                  restoreErr instanceof Error ? restoreErr.message : 'Restore failed.';
                Alert.alert('Restore failed', msg);
              } finally {
                setBackupBusy(false);
              }
            },
          },
        ]
      );
    } catch (parseErr) {
      const msg = parseErr instanceof Error ? parseErr.message : 'Invalid backup JSON.';
      Alert.alert('Invalid Backup', msg);
    }
  };

  const handlePickRestoreFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain', '*/*'],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const pickedFile = new File(result.assets[0].uri);
      const rawText = await pickedFile.text();
      confirmAndRestore(rawText);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not read selected file.';
      Alert.alert('Import error', msg);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Settings</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={8}>
            <Ionicons name="close" size={22} color={theme.colors.textPrimary} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          {/* Account Section */}
          <Text style={styles.sectionLabel}>Account &amp; Sync Profile</Text>
          <View style={styles.card}>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{authUser?.name ?? 'Student'}</Text>
                <Text style={styles.rowSub}>
                  {authUser?.provider === 'google'
                    ? `Google · ${authUser.email}`
                    : authUser?.email ?? 'Offline Mode'}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.timePill}
                onPress={async () => {
                  onClose();
                  await signOutUser();
                }}
              >
                <Text style={styles.timePillText}>
                  {authUser?.provider === 'google' ? 'Sign Out' : 'Connect Google'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Groq AI Configuration */}
          <Text style={styles.sectionLabel}>Groq AI (Quiz Generator)</Text>
          <View style={styles.card}>
            <Text style={styles.backupSub}>
              Enter your Groq API key (`gsk_...`) for AI MCQ &amp; Written quiz generation + grading.
            </Text>
            <TextInput
              style={styles.groqInput}
              placeholder="gsk_..."
              placeholderTextColor={theme.colors.textMuted}
              value={draftGroqKey}
              onChangeText={setDraftGroqKey}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
            />
            <View style={styles.groqBtnRow}>
              <TouchableOpacity style={styles.backupSecondaryBtn} onPress={handleSaveGroq}>
                <Text style={styles.backupSecondaryText}>Save Key</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.backupSecondaryBtn}
                onPress={handleTestGroq}
                disabled={testingGroq || !draftGroqKey.trim()}
              >
                <Text style={[styles.backupSecondaryText, { color: accentColor }]}>
                  {testingGroq ? 'Testing...' : `Test (${GROQ_MODELS[0].id.includes('70b') && groqModel.includes('8b') ? '8B' : '70B'})`}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Accent Color Switcher */}
          <Text style={styles.sectionLabel}>Theme Accent Color</Text>
          <View style={styles.card}>
            <View style={styles.accentWrap}>
              {ACCENT_PRESETS.map((preset) => {
                const selected = accentColor.toLowerCase() === preset.value.toLowerCase();
                return (
                  <TouchableOpacity
                    key={preset.value}
                    style={[
                      styles.accentItem,
                      selected && { borderColor: preset.value, backgroundColor: `${preset.value}20` },
                    ]}
                    onPress={() => updateAccentColor(preset.value)}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.accentCircle, { backgroundColor: preset.value }]}>
                      {selected && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                    </View>
                    <Text
                      style={[
                        styles.accentLabel,
                        selected && { color: theme.colors.textPrimary, fontWeight: '700' },
                      ]}
                    >
                      {preset.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* JSON Backup & Restore */}
          <Text style={styles.sectionLabel}>JSON Backup &amp; Restore</Text>
          <View style={styles.card}>
            <Text style={styles.backupSub}>
              Back up all Tasks, Habits, Companies, Applications, DSA, SQL, Aptitude, Resume Prep &amp; LLM Qs before reinstalling or switching to APK.
            </Text>

            <TouchableOpacity
              style={[styles.backupPrimaryBtn, { backgroundColor: accentColor }]}
              onPress={handleExportBackup}
              disabled={backupBusy}
            >
              {backupBusy ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="share-outline" size={18} color="#FFFFFF" />
              )}
              <Text style={styles.backupPrimaryText}>Export JSON Backup</Text>
            </TouchableOpacity>

            <View style={styles.backupSecondaryRow}>
              <TouchableOpacity
                style={styles.backupSecondaryBtn}
                onPress={handlePickRestoreFile}
                disabled={backupBusy}
              >
                <Ionicons name="cloud-upload-outline" size={16} color={theme.colors.textPrimary} />
                <Text style={styles.backupSecondaryText}>Restore .json File</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.backupSecondaryBtn}
                onPress={() => setPasteModalOpen(true)}
                disabled={backupBusy}
              >
                <Ionicons name="clipboard-outline" size={16} color={theme.colors.textPrimary} />
                <Text style={styles.backupSecondaryText}>Paste JSON</Text>
              </TouchableOpacity>
            </View>
          </View>

          <Text style={styles.sectionLabel}>Daily Routines &amp; Reminders</Text>
          <View style={styles.card}>
            {!notificationsGranted && (
              <TouchableOpacity
                style={styles.permBanner}
                onPress={requestNotificationPermissions}
              >
                <Ionicons name="notifications-off-outline" size={18} color={theme.colors.warning} />
                <Text style={styles.permText}>
                  Notifications disabled · Tap here to allow
                </Text>
              </TouchableOpacity>
            )}

            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>Morning Plan</Text>
                <Text style={styles.rowSub}>Daily reminder to review Today’s tasks</Text>
              </View>
              <TouchableOpacity
                style={styles.timePill}
                onPress={() => setPickingTarget('morning')}
              >
                <Text style={styles.timePillText}>
                  {formatDisplayTime(routineSettings.morningPlanTime)}
                </Text>
              </TouchableOpacity>
              <Switch
                value={routineSettings.morningPlanEnabled}
                onValueChange={(val) =>
                  updateRoutineSettings({ ...routineSettings, morningPlanEnabled: val })
                }
                trackColor={{ false: '#334155', true: accentColor }}
                thumbColor={routineSettings.morningPlanEnabled ? '#F8FAFC' : '#94A3B8'}
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>Night Review</Text>
                <Text style={styles.rowSub}>Daily reminder to check off &amp; plan tomorrow</Text>
              </View>
              <TouchableOpacity
                style={styles.timePill}
                onPress={() => setPickingTarget('night')}
              >
                <Text style={styles.timePillText}>
                  {formatDisplayTime(routineSettings.nightReviewTime)}
                </Text>
              </TouchableOpacity>
              <Switch
                value={routineSettings.nightReviewEnabled}
                onValueChange={(val) =>
                  updateRoutineSettings({ ...routineSettings, nightReviewEnabled: val })
                }
                trackColor={{ false: '#334155', true: accentColor }}
                thumbColor={routineSettings.nightReviewEnabled ? '#F8FAFC' : '#94A3B8'}
              />
            </View>
          </View>

          <TouchableOpacity style={styles.testBtn} onPress={handleTestNotif}>
            <Ionicons name="paper-plane-outline" size={16} color={theme.colors.primaryText} />
            <Text style={styles.testBtnText}>Send Test Notification (2s)</Text>
          </TouchableOpacity>

          <Text style={styles.sectionLabel}>Offline Storage Summary</Text>
          <View style={styles.card}>
            {[
              ['Tasks', tasks.length],
              ['Habits', habits.length],
              ['DSA & SQL Questions', placementQuestions.length],
              ['Aptitude Topics', aptitudeTopics.length],
              ['Resume Prep Questions', resumeQuestions.length],
              ['LLM / GenAI Questions', llmQuestions.length],
              ['AI Quiz Attempts', quizAttempts.length],
              ['Tracked Companies', companies.length],
              ['Job Applications', applications.length],
              ['Tools & Resources', resources.length],
            ].map(([label, count], idx) => (
              <React.Fragment key={String(label)}>
                {idx > 0 && <View style={styles.divider} />}
                <View style={styles.statRow}>
                  <Text style={styles.statLabel}>{label}</Text>
                  <Text style={styles.statVal}>{count}</Text>
                </View>
              </React.Fragment>
            ))}
          </View>

          <Text style={styles.sectionLabel}>About PrepTick</Text>
          <View style={styles.card}>
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Storage</Text>
              <Text style={styles.statVal}>100% Offline SQLite</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Price / Paywall</Text>
              <Text style={[styles.statVal, { color: '#34D399' }]}>Free Forever</Text>
            </View>
          </View>
        </ScrollView>

        {pickingTarget && (
          <DateTimePicker
            value={
              pickingTarget === 'morning'
                ? timeStringToDate(routineSettings.morningPlanTime)
                : timeStringToDate(routineSettings.nightReviewTime)
            }
            mode="time"
            is24Hour={false}
            display="default"
            onChange={handleTimePicked}
          />
        )}

        {/* Paste JSON Modal */}
        <Modal
          visible={pasteModalOpen}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setPasteModalOpen(false)}
        >
          <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
            <View style={styles.header}>
              <TouchableOpacity onPress={() => setPasteModalOpen(false)}>
                <Text style={styles.cancelLink}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.headerTitle}>Paste Backup JSON</Text>
              <TouchableOpacity
                onPress={() => confirmAndRestore(pastedJson)}
                disabled={!pastedJson.trim()}
              >
                <Text
                  style={[
                    styles.restoreLink,
                    { color: accentColor },
                    !pastedJson.trim() && { opacity: 0.4 },
                  ]}
                >
                  Restore
                </Text>
              </TouchableOpacity>
            </View>
            <View style={{ padding: 16, flex: 1 }}>
              <Text style={styles.backupSub}>
                Paste the JSON text generated by PrepTick Export below:
              </Text>
              <TextInput
                style={styles.pasteInput}
                placeholder='{ "app": "PrepTick", "schemaVersion": 1, ... }'
                placeholderTextColor={theme.colors.textMuted}
                multiline
                textAlignVertical="top"
                value={pastedJson}
                onChangeText={setPastedJson}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
          </SafeAreaView>
        </Modal>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: theme.colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 14,
    marginBottom: 8,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 14,
  },
  accentWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingVertical: 12,
  },
  accentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: theme.radius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceAlt,
  },
  accentCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accentLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  backupSub: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    lineHeight: 18,
    paddingTop: 12,
    paddingBottom: 10,
  },
  backupPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: theme.radius.md,
  },
  backupPrimaryText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  backupSecondaryRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 8,
    paddingBottom: 12,
  },
  backupSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surfaceAlt,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  backupSecondaryText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  permBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  permText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: theme.colors.warning,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  rowSub: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  timePill: {
    backgroundColor: theme.colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.radius.sm,
  },
  timePillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.primaryText,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.border,
  },
  testBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
    marginBottom: 8,
    paddingVertical: 11,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.primarySoft,
  },
  testBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: theme.colors.primaryText,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
  },
  statLabel: {
    fontSize: 14,
    color: theme.colors.textSecondary,
  },
  statVal: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  cancelLink: {
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  restoreLink: {
    fontSize: 15,
    fontWeight: '700',
  },
  pasteInput: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 12,
    fontSize: 13,
    color: theme.colors.textPrimary,
    fontFamily: 'monospace',
  },
  groqInput: {
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13.5,
    color: theme.colors.textPrimary,
    marginBottom: 8,
  },
  groqBtnRow: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 12,
  },
});
