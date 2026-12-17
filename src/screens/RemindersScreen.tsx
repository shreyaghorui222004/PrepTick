import React, { useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { usePrepTick } from '../context/PrepTickContext';
import { theme } from '../theme/tokens';
import { formatDisplayTime, formatReminderLabel, toLocalTimeString } from '../utils/date';
import { sendTestRoutineNotification } from '../services/notifications';
import { EmptyState } from '../components/EmptyState';

type RoutineTarget = 'morning' | 'night' | null;

function timeStringToDate(timeStr: string): Date {
  const [hh, mm] = timeStr.split(':').map(Number);
  const d = new Date();
  d.setHours(hh || 8, mm || 0, 0, 0);
  return d;
}

export const RemindersScreen: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const {
    routineSettings,
    upcomingReminders,
    notificationsGranted,
    isRefreshing,
    refreshAll,
    updateRoutineSettings,
    removeReminder,
    requestNotificationPermissions,
  } = usePrepTick();

  const [pickingTarget, setPickingTarget] = useState<RoutineTarget>(null);

  const handleToggleMorning = async (val: boolean) => {
    if (val && !notificationsGranted) {
      await requestNotificationPermissions();
    }
    await updateRoutineSettings({
      ...routineSettings,
      morningPlanEnabled: val,
    });
  };

  const handleToggleNight = async (val: boolean) => {
    if (val && !notificationsGranted) {
      await requestNotificationPermissions();
    }
    await updateRoutineSettings({
      ...routineSettings,
      nightReviewEnabled: val,
    });
  };

  const handleTimePicked = async (event: DateTimePickerEvent, selected?: Date) => {
    const target = pickingTarget;
    setPickingTarget(null);
    if (event.type !== 'set' || !selected || !target) return;

    const newTime = toLocalTimeString(selected);
    if (target === 'morning') {
      await updateRoutineSettings({
        ...routineSettings,
        morningPlanTime: newTime,
      });
    } else {
      await updateRoutineSettings({
        ...routineSettings,
        nightReviewTime: newTime,
      });
    }
  };

  const handleTestNotification = async () => {
    const ok = await sendTestRoutineNotification();
    if (ok) {
      Alert.alert('Test scheduled', 'A test PrepTick notification will arrive in ~2 seconds.');
    } else {
      Alert.alert(
        'Permission needed',
        'Enable notification permissions in Android Settings for PrepTick.'
      );
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={embedded ? [] : ['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refreshAll} />}
      >
        <Text style={styles.screenTitle}>Reminders</Text>
        <Text style={styles.subtitle}>
          Daily placement check-ins and task alerts
        </Text>

        {!notificationsGranted && (
          <View style={styles.permissionBanner}>
            <Ionicons name="notifications-off-outline" size={20} color={theme.colors.warning} />
            <View style={styles.permissionBody}>
              <Text style={styles.permissionTitle}>Notifications disabled</Text>
              <Text style={styles.permissionSub}>
                Allow notifications so Morning Plan, Night Review, and task reminders can fire.
              </Text>
            </View>
            <TouchableOpacity
              style={styles.enableBtn}
              onPress={requestNotificationPermissions}
            >
              <Text style={styles.enableBtnText}>Allow</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Daily Morning Plan & Night Review */}
        <Text style={styles.sectionLabel}>Daily Routines</Text>
        <View style={styles.card}>
          <View style={styles.routineRow}>
            <View style={[styles.routineIcon, { backgroundColor: '#451A03' }]}>
              <Ionicons name="sunny" size={20} color="#FBBF24" />
            </View>
            <View style={styles.routineTextCol}>
              <Text style={styles.routineTitle}>Morning Plan</Text>
              <Text style={styles.routineDesc}>Review Today’s top placement tasks</Text>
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
              onValueChange={handleToggleMorning}
              trackColor={{ false: '#334155', true: '#4F46E5' }}
              thumbColor={routineSettings.morningPlanEnabled ? '#A5B4FC' : '#94A3B8'}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.routineRow}>
            <View style={[styles.routineIcon, { backgroundColor: '#1E2448' }]}>
              <Ionicons name="moon" size={20} color="#A5B4FC" />
            </View>
            <View style={styles.routineTextCol}>
              <Text style={styles.routineTitle}>Night Review</Text>
              <Text style={styles.routineDesc}>Check off progress & plan tomorrow</Text>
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
              onValueChange={handleToggleNight}
              trackColor={{ false: '#334155', true: '#4F46E5' }}
              thumbColor={routineSettings.nightReviewEnabled ? '#A5B4FC' : '#94A3B8'}
            />
          </View>
        </View>

        <TouchableOpacity style={styles.testBtn} onPress={handleTestNotification}>
          <Ionicons name="paper-plane-outline" size={16} color={theme.colors.primaryText} />
          <Text style={styles.testBtnText}>Send Test Notification (2s)</Text>
        </TouchableOpacity>

        {/* Task Reminders */}
        <Text style={styles.sectionLabel}>
          Task Reminders ({upcomingReminders.length})
        </Text>

        {upcomingReminders.length === 0 ? (
          <EmptyState
            icon="alarm-outline"
            title="No task reminders scheduled"
            subtitle="Open any task and add one or more reminders (e.g., 15m before, 1h before, or custom times)."
          />
        ) : (
          upcomingReminders.map((rem) => (
            <View key={rem.id} style={styles.reminderCard}>
              <View style={[styles.listBar, { backgroundColor: rem.listColor }]} />
              <View style={styles.reminderInfo}>
                <Text style={styles.reminderTaskTitle} numberOfLines={1}>
                  {rem.taskTitle}
                </Text>
                <Text style={styles.reminderMeta}>
                  {rem.listName} · {formatReminderLabel(rem.remindAt)}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => removeReminder(rem.id)}
                hitSlop={8}
                style={styles.removeRemBtn}
              >
                <Ionicons name="trash-outline" size={18} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>
          ))
        )}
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
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  subtitle: {
    fontSize: 13.5,
    color: theme.colors.textSecondary,
    marginTop: 2,
    marginBottom: 14,
  },
  permissionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: theme.colors.warningSoft,
    borderWidth: 1,
    borderColor: '#78350F',
    borderRadius: theme.radius.md,
    padding: 12,
    marginBottom: 12,
  },
  permissionBody: {
    flex: 1,
  },
  permissionTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  permissionSub: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  enableBtn: {
    backgroundColor: theme.colors.warning,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: theme.radius.sm,
  },
  enableBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  sectionLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 12,
    marginBottom: 8,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 14,
  },
  routineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: 10,
  },
  routineIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routineTextCol: {
    flex: 1,
  },
  routineTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  routineDesc: {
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
    marginBottom: 14,
    paddingVertical: 11,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.primarySoft,
  },
  testBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: theme.colors.primaryText,
  },
  reminderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 12,
    marginBottom: 8,
  },
  listBar: {
    width: 4,
    height: 34,
    borderRadius: 2,
    marginRight: 12,
  },
  reminderInfo: {
    flex: 1,
  },
  reminderTaskTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  reminderMeta: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  removeRemBtn: {
    padding: 6,
  },
});
