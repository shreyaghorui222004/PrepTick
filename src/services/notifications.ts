import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { getMetaValue, setMetaValue } from '../db/repositories/settingsRepo';
import { RoutineSettings } from '../types/models';
import { parseLocalDateTime } from '../utils/date';

const TASK_CHANNEL_ID = 'preptick-task-reminders';
const ROUTINE_CHANNEL_ID = 'preptick-daily-routines';

const MORNING_NOTIF_META_KEY = 'morning_plan_notif_id';
const NIGHT_NOTIF_META_KEY = 'night_review_notif_id';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

let channelsReady = false;

export async function initializeNotifications(): Promise<boolean> {
  if (Platform.OS === 'android') {
    try {
      await Notifications.setNotificationChannelAsync(TASK_CHANNEL_ID, {
        name: 'Task Reminders',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#4F46E5',
      });

      await Notifications.setNotificationChannelAsync(ROUTINE_CHANNEL_ID, {
        name: 'Morning Plan & Night Review',
        importance: Notifications.AndroidImportance.DEFAULT,
        lightColor: '#4F46E5',
      });
      channelsReady = true;
    } catch (err) {
      // Expo Go or certain Android ROMs may restrict custom channel creation;
      // fall back to default channel without blocking task/DB features.
      channelsReady = false;
      console.warn('Notification channel setup skipped:', err);
    }
  }

  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    if (existingStatus === 'granted') {
      return true;
    }

    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  } catch (err) {
    console.warn('Notification permission check failed:', err);
    return false;
  }
}

export async function getNotificationPermissionStatus(): Promise<boolean> {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
}

export async function cancelScheduledNotification(notificationId: string | null | undefined): Promise<void> {
  if (!notificationId) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    // Notification may already have fired or been removed by OS
  }
}

export async function scheduleTaskNotification(params: {
  taskId: string;
  title: string;
  listName: string;
  remindAt: string;
}): Promise<string | null> {
  const granted = await getNotificationPermissionStatus();
  if (!granted) return null;

  const triggerDate = parseLocalDateTime(params.remindAt);
  if (triggerDate.getTime() <= Date.now() + 2000) {
    return null;
  }

  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: `PrepTick · ${params.listName}`,
        body: params.title,
        data: { type: 'task_reminder', taskId: params.taskId },
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        ...(Platform.OS === 'android' && channelsReady ? { channelId: TASK_CHANNEL_ID } : {}),
      },
    });
    return id;
  } catch {
    return null;
  }
}

function parseTimeParts(timeStr: string, fallbackHour: number, fallbackMinute: number): { hour: number; minute: number } {
  const [h, m] = timeStr.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) {
    return { hour: fallbackHour, minute: fallbackMinute };
  }
  return {
    hour: Math.min(23, Math.max(0, h)),
    minute: Math.min(59, Math.max(0, m)),
  };
}

export async function syncDailyRoutineNotifications(settings: RoutineSettings): Promise<void> {
  const prevMorningId = await getMetaValue(MORNING_NOTIF_META_KEY);
  const prevNightId = await getMetaValue(NIGHT_NOTIF_META_KEY);

  await cancelScheduledNotification(prevMorningId);
  await cancelScheduledNotification(prevNightId);

  const granted = await getNotificationPermissionStatus();
  if (!granted) {
    await setMetaValue(MORNING_NOTIF_META_KEY, '');
    await setMetaValue(NIGHT_NOTIF_META_KEY, '');
    return;
  }

  if (settings.morningPlanEnabled) {
    const { hour, minute } = parseTimeParts(settings.morningPlanTime, 8, 0);
    try {
      const morningId = await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Morning Plan · PrepTick',
          body: 'Review Today’s placement targets and pick your top 3 tasks.',
          data: { type: 'morning_plan' },
          sound: 'default',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
          ...(Platform.OS === 'android' && channelsReady ? { channelId: ROUTINE_CHANNEL_ID } : {}),
        },
      });
      await setMetaValue(MORNING_NOTIF_META_KEY, morningId);
    } catch {
      await setMetaValue(MORNING_NOTIF_META_KEY, '');
    }
  } else {
    await setMetaValue(MORNING_NOTIF_META_KEY, '');
  }

  if (settings.nightReviewEnabled) {
    const { hour, minute } = parseTimeParts(settings.nightReviewTime, 21, 30);
    try {
      const nightId = await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Night Review · PrepTick',
          body: 'Check off completed study tasks and reschedule any leftovers.',
          data: { type: 'night_review' },
          sound: 'default',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
          ...(Platform.OS === 'android' && channelsReady ? { channelId: ROUTINE_CHANNEL_ID } : {}),
        },
      });
      await setMetaValue(NIGHT_NOTIF_META_KEY, nightId);
    } catch {
      await setMetaValue(NIGHT_NOTIF_META_KEY, '');
    }
  } else {
    await setMetaValue(NIGHT_NOTIF_META_KEY, '');
  }
}

export async function sendTestRoutineNotification(): Promise<boolean> {
  const granted = await initializeNotifications();
  if (!granted) return false;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'PrepTick Reminders Active',
      body: 'Your task reminders, Morning Plan, and Night Review alerts are ready!',
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 2,
      ...(Platform.OS === 'android' && channelsReady ? { channelId: TASK_CHANNEL_ID } : {}),
    },
  });
  return true;
}

export async function scheduleFocusCompleteNotification(
  seconds: number,
  taskTitle: string | null
): Promise<string | null> {
  const granted = await getNotificationPermissionStatus();
  if (!granted || seconds <= 2) return null;

  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Pomodoro Complete · PrepTick',
        body: taskTitle
          ? `Nice focus on "${taskTitle}"! Session logged.`
          : 'Great study session! Take a short break.',
        data: { type: 'focus_complete' },
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.round(seconds),
        ...(Platform.OS === 'android' && channelsReady ? { channelId: TASK_CHANNEL_ID } : {}),
      },
    });
    return id;
  } catch {
    return null;
  }
}

export async function scheduleHabitDailyNotification(params: {
  habitId: string;
  title: string;
  timeStr: string;
}): Promise<string | null> {
  const granted = await getNotificationPermissionStatus();
  if (!granted) return null;

  const { hour, minute } = parseTimeParts(params.timeStr, 19, 0);
  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Habit Reminder · PrepTick',
        body: params.title,
        data: { type: 'habit_reminder', habitId: params.habitId },
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        ...(Platform.OS === 'android' && channelsReady ? { channelId: ROUTINE_CHANNEL_ID } : {}),
      },
    });
    return id;
  } catch {
    return null;
  }
}
