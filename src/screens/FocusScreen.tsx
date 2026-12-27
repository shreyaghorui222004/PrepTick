import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { usePrepTick } from '../context/PrepTickContext';
import { theme } from '../theme/tokens';
import {
  cancelScheduledNotification,
  scheduleFocusCompleteNotification,
} from '../services/notifications';
import { parseLocalDate, toLocalDateString } from '../utils/date';
import { CircularRing } from '../components/CircularRing';
import { StudyGoalModal } from '../components/StudyGoalModal';
import { EmptyState } from '../components/EmptyState';

type FocusMode = 'pomodoro' | 'stopwatch';
type TimerStatus = 'idle' | 'running' | 'paused';

const POMODORO_PRESETS = [15, 25, 45, 60];
const CLOCK_SIZE = 224;
const CLOCK_TICK_ANGLES = Array.from({ length: 12 }, (_, i) => i * 30);

function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${hrs}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

function formatDurationBadge(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hrs > 0) return `${hrs}h ${remMins}m`;
  return `${mins}m`;
}

function formatBarTop(seconds: number): string {
  if (seconds <= 0) return '0h';
  const mins = Math.round(seconds / 60);
  if (mins === 0) return '<1m';
  if (mins < 60) return `${mins}m`;
  const hrs = (seconds / 3600).toFixed(1).replace(/\.0$/, '');
  return `${hrs}h`;
}

function formatDayHoursLabel(seconds: number): string {
  const hrs = (seconds / 3600).toFixed(2);
  if (seconds <= 0) return '0.00 hrs';
  return `${hrs} hrs · ${formatDurationBadge(seconds)}`;
}

function formatShortMonthDay(dateStr: string): string {
  return parseLocalDate(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function formatDayNumber(dateStr: string): string {
  const parts = dateStr.split('-');
  return String(Number(parts[2] ?? '0'));
}

function formatWeekdayFull(dateStr: string, todayStr: string): string {
  if (dateStr === todayStr) return 'Today';
  return parseLocalDate(dateStr).toLocaleDateString('en-US', { weekday: 'short' });
}

export const FocusScreen: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const {
    tasks,
    focusSessions,
    placementQuestions,
    dailyGoals,
    accentColor,
    stats,
    logFocusSession,
    removeFocusSession,
  } = usePrepTick();

  const [mode, setMode] = useState<FocusMode>('pomodoro');
  const [pomodoroMinutes, setPomodoroMinutes] = useState(25);
  const [status, setStatus] = useState<TimerStatus>('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [sessionNotes, setSessionNotes] = useState('');
  const [taskPickerOpen, setTaskPickerOpen] = useState(false);
  const [goalModalOpen, setGoalModalOpen] = useState(false);

  const todayStr = toLocalDateString();
  const todayFocusMinutes = stats?.todayMinutes ?? 0;
  const weekMinutes = stats?.weekMinutes ?? 0;
  const dailyPoints = stats?.dailyPoints ?? [];

  const todayProblemsSolved = useMemo(
    () =>
      placementQuestions.filter(
        (q) =>
          (q.topic === 'DSA' || q.topic === 'SQL') &&
          q.status === 'Solved' &&
          q.solvedAt &&
          toLocalDateString(new Date(q.solvedAt)) === todayStr
      ).length,
    [placementQuestions, todayStr]
  );

  const weekQuestionsSolved = useMemo(
    () => dailyPoints.reduce((acc, d) => acc + d.questionsSolved, 0),
    [dailyPoints]
  );

  const weekTasksDone = useMemo(
    () => dailyPoints.reduce((acc, d) => acc + d.tasksDone, 0),
    [dailyPoints]
  );

  const weekRangeLabel = useMemo(() => {
    if (dailyPoints.length === 0) return 'Last 7 days';
    const first = formatShortMonthDay(dailyPoints[0].dateStr);
    const last = formatShortMonthDay(dailyPoints[dailyPoints.length - 1].dateStr);
    return `${first} – ${last}`;
  }, [dailyPoints]);

  const maxWeekMinutes = useMemo(
    () => Math.max(30, ...dailyPoints.map((d) => d.minutes)),
    [dailyPoints]
  );

  const focusProgress = Math.min(1, todayFocusMinutes / Math.max(1, dailyGoals.focusMinutesGoal));
  const problemsProgress = Math.min(1, todayProblemsSolved / Math.max(1, dailyGoals.problemsGoal));

  const startedIsoRef = useRef<string | null>(null);
  const runStartMsRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef<number>(0);
  const activeNotifIdRef = useRef<string | null>(null);
  const completingRef = useRef<boolean>(false);

  const pendingTasks = useMemo(
    () => tasks.filter((t) => !t.isCompleted),
    [tasks]
  );

  const linkedTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) ?? null,
    [tasks, selectedTaskId]
  );

  const plannedSeconds = mode === 'pomodoro' ? pomodoroMinutes * 60 : null;

  const getCurrentElapsedSeconds = useCallback(() => {
    const runningDelta =
      status === 'running' && runStartMsRef.current !== null
        ? Date.now() - runStartMsRef.current
        : 0;
    return Math.floor((accumulatedMsRef.current + runningDelta) / 1000);
  }, [status]);

  const clearScheduledAlert = useCallback(async () => {
    if (activeNotifIdRef.current) {
      await cancelScheduledNotification(activeNotifIdRef.current);
      activeNotifIdRef.current = null;
    }
  }, []);

  const resetTimerState = useCallback(async () => {
    await clearScheduledAlert();
    startedIsoRef.current = null;
    runStartMsRef.current = null;
    accumulatedMsRef.current = 0;
    completingRef.current = false;
    setStatus('idle');
    setElapsedSeconds(0);
  }, [clearScheduledAlert]);

  const finishAndSaveSession = useCallback(
    async (overrideDurationSeconds?: number) => {
      if (completingRef.current) return;
      completingRef.current = true;

      const rawDuration = overrideDurationSeconds ?? getCurrentElapsedSeconds();
      await clearScheduledAlert();

      const startedAt =
        startedIsoRef.current ??
        new Date(Date.now() - rawDuration * 1000).toISOString();
      const endedAt = new Date().toISOString();

      if (rawDuration < 5) {
        Alert.alert(
          'Session too short',
          'Focus for at least 5 seconds before logging a session.'
        );
        completingRef.current = false;
        return;
      }

      try {
        await logFocusSession({
          taskId: selectedTaskId,
          mode,
          plannedSeconds,
          durationSeconds: rawDuration,
          startedAt,
          endedAt,
          notes: sessionNotes,
        });
        setSessionNotes('');
        await resetTimerState();
        Alert.alert(
          'Focus Logged',
          `Saved ${formatDurationBadge(rawDuration)} of study time.`
        );
      } catch (err) {
        completingRef.current = false;
        Alert.alert('Save failed', String(err));
      }
    },
    [
      clearScheduledAlert,
      getCurrentElapsedSeconds,
      logFocusSession,
      mode,
      plannedSeconds,
      resetTimerState,
      selectedTaskId,
      sessionNotes,
    ]
  );

  // Tick timer and handle background->foreground time catch-up
  useEffect(() => {
    if (status !== 'running') return;

    const syncTick = () => {
      const elapsed = getCurrentElapsedSeconds();
      if (mode === 'pomodoro' && plannedSeconds !== null && elapsed >= plannedSeconds) {
        setElapsedSeconds(plannedSeconds);
        void finishAndSaveSession(plannedSeconds);
        return;
      }
      setElapsedSeconds(elapsed);
    };

    syncTick();
    const interval = setInterval(syncTick, 500);
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        syncTick();
      }
    });

    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [status, mode, plannedSeconds, getCurrentElapsedSeconds, finishAndSaveSession]);

  const handleStartOrResume = async () => {
    const nowMs = Date.now();
    if (status === 'idle') {
      startedIsoRef.current = new Date(nowMs).toISOString();
      accumulatedMsRef.current = 0;
    }
    runStartMsRef.current = nowMs;
    setStatus('running');

    if (mode === 'pomodoro' && plannedSeconds !== null) {
      const remaining = Math.max(1, plannedSeconds - elapsedSeconds);
      activeNotifIdRef.current = await scheduleFocusCompleteNotification(
        remaining,
        linkedTask?.title ?? null
      );
    }
  };

  const handlePause = async () => {
    if (status !== 'running') return;
    if (runStartMsRef.current !== null) {
      accumulatedMsRef.current += Date.now() - runStartMsRef.current;
      runStartMsRef.current = null;
    }
    setElapsedSeconds(Math.floor(accumulatedMsRef.current / 1000));
    setStatus('paused');
    await clearScheduledAlert();
  };

  const handleSwitchMode = (nextMode: FocusMode) => {
    if (status !== 'idle') {
      Alert.alert(
        'Timer active',
        'Reset or finish your current session before switching modes.'
      );
      return;
    }
    setMode(nextMode);
    setElapsedSeconds(0);
  };

  const displaySeconds =
    mode === 'pomodoro'
      ? Math.max(0, (plannedSeconds ?? 1500) - elapsedSeconds)
      : elapsedSeconds;

  // Circle clock ring sweep: Pomodoro countdown progress or 60-second clock sweep
  const clockRingRatio =
    mode === 'pomodoro' && plannedSeconds
      ? Math.max(0, Math.min(1, elapsedSeconds / plannedSeconds))
      : status === 'idle'
        ? 0
        : (elapsedSeconds % 60) / 60 || (elapsedSeconds > 0 ? 1 : 0);

  const sweepAngleRad = ((clockRingRatio * 360 - 90) * Math.PI) / 180;
  const handRadius = CLOCK_SIZE / 2 - 7;
  const dotX = CLOCK_SIZE / 2 + handRadius * Math.cos(sweepAngleRad) - 6;
  const dotY = CLOCK_SIZE / 2 + handRadius * Math.sin(sweepAngleRad) - 6;

  return (
    <SafeAreaView style={styles.safe} edges={embedded ? [] : ['top']}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {/* Top Row: Mode Switcher + Daily Logged */}
        <View style={styles.header}>
          <View>
            <Text style={styles.screenTitle}>Focus Clock</Text>
            <Text style={styles.subtitle}>
              Today: {formatDurationBadge(todayFocusMinutes * 60)} · Week:{' '}
              {formatDurationBadge(weekMinutes * 60)}
            </Text>
          </View>

          <View style={styles.modeSwitch}>
            <TouchableOpacity
              style={[styles.modeBtn, mode === 'pomodoro' && { backgroundColor: accentColor }]}
              onPress={() => handleSwitchMode('pomodoro')}
            >
              <Text
                style={[styles.modeText, mode === 'pomodoro' && styles.modeTextActive]}
              >
                Pomodoro
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeBtn, mode === 'stopwatch' && { backgroundColor: accentColor }]}
              onPress={() => handleSwitchMode('stopwatch')}
            >
              <Text
                style={[styles.modeText, mode === 'stopwatch' && styles.modeTextActive]}
              >
                Stopwatch
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Linked Task Selector */}
        <TouchableOpacity
          style={styles.taskSelector}
          onPress={() => setTaskPickerOpen(true)}
        >
          <View
            style={[
              styles.taskDot,
              { backgroundColor: linkedTask?.listColor ?? accentColor },
            ]}
          />
          <View style={styles.taskSelectorText}>
            <Text style={styles.taskSelectorLabel}>Linked Task</Text>
            <Text style={styles.taskSelectorTitle} numberOfLines={1}>
              {linkedTask ? linkedTask.title : 'General Study (tap to link a task)'}
            </Text>
          </View>
          <Ionicons name="chevron-down" size={18} color={theme.colors.textSecondary} />
        </TouchableOpacity>

        {/* Circle Clock Card */}
        <View style={styles.timerCard}>
          <View style={styles.clockContainer}>
            <CircularRing
              progress={clockRingRatio}
              size={CLOCK_SIZE}
              strokeWidth={13}
              color={status === 'paused' ? theme.colors.warning : accentColor}
              trackColor={theme.colors.surfaceAlt}
              centerLabel=""
            />

            {/* 12-hour analog clock ticks inside the dial */}
            {CLOCK_TICK_ANGLES.map((deg) => {
              const rad = ((deg - 90) * Math.PI) / 180;
              const r = CLOCK_SIZE / 2 - 22;
              const x = CLOCK_SIZE / 2 + r * Math.cos(rad);
              const y = CLOCK_SIZE / 2 + r * Math.sin(rad);
              const isMajor = deg % 90 === 0;
              const size = isMajor ? 5 : 3;
              return (
                <View
                  key={deg}
                  style={[
                    styles.clockTick,
                    {
                      width: size,
                      height: size,
                      borderRadius: size / 2,
                      left: x - size / 2,
                      top: y - size / 2,
                      backgroundColor: isMajor
                        ? theme.colors.textSecondary
                        : theme.colors.textMuted,
                    },
                  ]}
                />
              );
            })}

            {/* Moving sweep dot on clock ring */}
            {(status === 'running' || elapsedSeconds > 0) && (
              <View
                style={[
                  styles.sweepKnob,
                  {
                    left: dotX,
                    top: dotY,
                    backgroundColor: '#FFFFFF',
                    borderColor: status === 'paused' ? theme.colors.warning : accentColor,
                  },
                ]}
              />
            )}

            {/* Center Time Readout */}
            <View style={styles.clockCenterOverlay} pointerEvents="none">
              <Text
                style={[
                  styles.timerStateLabel,
                  { color: status === 'running' ? accentColor : theme.colors.textMuted },
                ]}
              >
                {status === 'idle'
                  ? mode === 'pomodoro'
                    ? 'POMODORO'
                    : 'STOPWATCH'
                  : status === 'running'
                    ? 'FOCUSING'
                    : 'PAUSED'}
              </Text>
              <Text style={styles.clockText}>{formatTimerClock(displaySeconds)}</Text>
              <Text style={styles.clockSubText}>
                {mode === 'pomodoro' ? `${pomodoroMinutes}m timer` : 'elapsed'}
              </Text>
            </View>
          </View>

          {mode === 'pomodoro' && status === 'idle' && (
            <View style={styles.presetsRow}>
              {POMODORO_PRESETS.map((mins) => {
                const active = pomodoroMinutes === mins;
                return (
                  <TouchableOpacity
                    key={mins}
                    style={[
                      styles.presetChip,
                      active && { backgroundColor: accentColor, borderColor: accentColor },
                    ]}
                    onPress={() => setPomodoroMinutes(mins)}
                  >
                    <Text
                      style={[styles.presetText, active && styles.presetTextActive]}
                    >
                      {mins}m
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <TextInput
            style={styles.noteInput}
            placeholder="Optional study note (e.g. Solved 3 graph problems)..."
            placeholderTextColor={theme.colors.textMuted}
            value={sessionNotes}
            onChangeText={setSessionNotes}
          />

          <View style={styles.controlsRow}>
            {status === 'idle' && (
              <TouchableOpacity
                style={[styles.primaryActionBtn, { backgroundColor: accentColor }]}
                onPress={handleStartOrResume}
              >
                <Ionicons name="play" size={20} color="#FFFFFF" />
                <Text style={styles.primaryActionText}>Start Focus</Text>
              </TouchableOpacity>
            )}

            {status === 'running' && (
              <>
                <TouchableOpacity
                  style={styles.secondaryActionBtn}
                  onPress={handlePause}
                >
                  <Ionicons name="pause" size={18} color={theme.colors.textPrimary} />
                  <Text style={styles.secondaryActionText}>Pause</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.finishActionBtn}
                  onPress={() => finishAndSaveSession()}
                >
                  <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                  <Text style={styles.primaryActionText}>Finish &amp; Log</Text>
                </TouchableOpacity>
              </>
            )}

            {status === 'paused' && (
              <>
                <TouchableOpacity
                  style={[styles.primaryActionBtn, { backgroundColor: accentColor }]}
                  onPress={handleStartOrResume}
                >
                  <Ionicons name="play" size={18} color="#FFFFFF" />
                  <Text style={styles.primaryActionText}>Resume</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.finishActionBtn}
                  onPress={() => finishAndSaveSession()}
                >
                  <Ionicons name="save-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.primaryActionText}>Log</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.resetBtn}
                  onPress={resetTimerState}
                >
                  <Ionicons name="refresh" size={18} color={theme.colors.danger} />
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>

        {/* Week Study Analytics */}
        <View style={styles.weekCard}>
          <View style={styles.weekHeader}>
            <View>
              <Text style={styles.goalTitle}>Week Study Analytics</Text>
              <Text style={styles.weekSub}>
                {weekRangeLabel} · Daily focus hours &amp; dates
              </Text>
            </View>
            <TouchableOpacity
              style={styles.goalEditBtn}
              onPress={() => setGoalModalOpen(true)}
            >
              <Ionicons name="options-outline" size={14} color={accentColor} />
              <Text style={[styles.goalEditText, { color: accentColor }]}>Goals</Text>
            </TouchableOpacity>
          </View>

          {/* 4 Weekly KPIs */}
          <View style={styles.weekKpis}>
            <View style={styles.weekKpiBox}>
              <Text style={[styles.weekKpiVal, { color: accentColor }]}>
                {(weekMinutes / 60).toFixed(1)}h
              </Text>
              <Text style={styles.weekKpiLabel}>Week Hours</Text>
            </View>
            <View style={styles.weekKpiBox}>
              <Text style={styles.weekKpiVal}>
                {Math.round(weekMinutes / 7)}m
              </Text>
              <Text style={styles.weekKpiLabel}>Daily Avg</Text>
            </View>
            <View style={styles.weekKpiBox}>
              <Text style={[styles.weekKpiVal, { color: '#38BDF8' }]}>
                {weekQuestionsSolved}
              </Text>
              <Text style={styles.weekKpiLabel}>Qs Solved</Text>
            </View>
            <View style={styles.weekKpiBox}>
              <Text style={[styles.weekKpiVal, { color: '#FBBF24' }]}>
                {stats?.currentStreakDays ?? 0}d
              </Text>
              <Text style={styles.weekKpiLabel}>Streak</Text>
            </View>
          </View>

          {/* 7-Day Bar Chart with Dates */}
          <View style={styles.chartArea}>
            {dailyPoints.map((pt) => {
              const isToday = pt.dateStr === todayStr;
              const pct = Math.max(5, Math.round((pt.minutes / maxWeekMinutes) * 100));
              return (
                <View key={pt.dateStr} style={styles.barCol}>
                  <Text style={styles.barTopValue}>{formatBarTop(pt.seconds)}</Text>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          height: `${pct}%`,
                          backgroundColor:
                            pt.seconds > 0
                              ? isToday
                                ? accentColor
                                : `${accentColor}99`
                              : theme.colors.surfaceAlt,
                        },
                      ]}
                    />
                  </View>
                  <Text
                    style={[
                      styles.barLabel,
                      isToday && { color: accentColor, fontWeight: '800' },
                    ]}
                  >
                    {pt.label === 'Today' ? 'Today' : pt.label}
                  </Text>
                  <Text style={styles.barDateText}>{formatDayNumber(pt.dateStr)}</Text>
                </View>
              );
            })}
          </View>

          {/* Every Day in Week Breakdown (Date + Total Focus Hours) */}
          <View style={styles.dayBreakdownWrap}>
            <Text style={styles.dayBreakdownTitle}>Daily Focus Hours ({weekRangeLabel})</Text>
            {[...dailyPoints].reverse().map((pt) => {
              const isToday = pt.dateStr === todayStr;
              const dayGoalSecs = Math.max(60, dailyGoals.focusMinutesGoal * 60);
              const ratio = Math.min(1, pt.seconds / dayGoalSecs);
              return (
                <View key={`row_${pt.dateStr}`} style={styles.dayBreakdownRow}>
                  <View style={styles.dayDateCol}>
                    <Text
                      style={[
                        styles.dayDateMain,
                        isToday && { color: accentColor, fontWeight: '800' },
                      ]}
                    >
                      {formatShortMonthDay(pt.dateStr)}
                    </Text>
                    <Text style={styles.dayDateSub}>
                      {formatWeekdayFull(pt.dateStr, todayStr)}
                    </Text>
                  </View>

                  <View style={styles.dayBarTrack}>
                    <View
                      style={[
                        styles.dayBarFill,
                        {
                          width: `${pt.seconds > 0 ? Math.max(4, Math.round(ratio * 100)) : 0}%`,
                          backgroundColor: ratio >= 1 ? theme.colors.success : accentColor,
                        },
                      ]}
                    />
                  </View>

                  <Text
                    style={[
                      styles.dayHoursVal,
                      pt.seconds > 0 && { color: theme.colors.textPrimary },
                    ]}
                  >
                    {formatDayHoursLabel(pt.seconds)}
                  </Text>
                </View>
              );
            })}
          </View>

          {/* Daily Target Rings Row */}
          <View style={styles.ringsRow}>
            <View style={styles.ringItem}>
              <CircularRing
                progress={focusProgress}
                size={68}
                strokeWidth={6}
                color={focusProgress >= 1 ? theme.colors.success : accentColor}
                centerLabel={formatDurationBadge(todayFocusMinutes * 60)}
                centerSub={`/ ${formatDurationBadge(dailyGoals.focusMinutesGoal * 60)}`}
              />
              <Text style={styles.ringCaption}>Today Focus</Text>
            </View>

            <View style={styles.ringDivider} />

            <View style={styles.ringItem}>
              <CircularRing
                progress={problemsProgress}
                size={68}
                strokeWidth={6}
                color={problemsProgress >= 1 ? theme.colors.success : '#0EA5E9'}
                centerLabel={`${todayProblemsSolved}/${dailyGoals.problemsGoal}`}
                centerSub="solved"
              />
              <Text style={styles.ringCaption}>Today DSA/SQL</Text>
            </View>

            <View style={styles.ringDivider} />

            <View style={styles.ringItem}>
              <View style={styles.weekDoneCircle}>
                <Text style={styles.weekDoneNum}>{weekTasksDone}</Text>
                <Text style={styles.weekDoneSub}>7d tasks</Text>
              </View>
              <Text style={styles.ringCaption}>Completed</Text>
            </View>
          </View>
        </View>

        {/* Recent Sessions */}
        <Text style={styles.sectionLabel}>
          Recent Sessions ({focusSessions.length})
        </Text>

        {focusSessions.length === 0 ? (
          <EmptyState
            icon="timer-outline"
            title="No focus sessions logged yet"
            subtitle="Start the circle clock above to track your daily and weekly study hours."
          />
        ) : (
          focusSessions.map((s) => (
            <View key={s.id} style={styles.sessionCard}>
              <View
                style={[
                  styles.sessionBar,
                  { backgroundColor: s.listColor ?? accentColor },
                ]}
              />
              <View style={styles.sessionBody}>
                <Text style={styles.sessionTitle} numberOfLines={1}>
                  {s.taskTitle ?? 'General Study'}
                </Text>
                <Text style={styles.sessionMeta}>
                  {s.mode === 'pomodoro' ? 'Pomodoro' : 'Stopwatch'} ·{' '}
                  {formatDurationBadge(s.durationSeconds)} ·{' '}
                  {new Date(s.startedAt).toLocaleString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </Text>
                {s.notes.length > 0 && (
                  <Text style={styles.sessionNotes} numberOfLines={1}>
                    {s.notes}
                  </Text>
                )}
              </View>
              <TouchableOpacity
                onPress={() =>
                  Alert.alert('Delete Session', 'Remove this logged study session?', [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Delete',
                      style: 'destructive',
                      onPress: () => removeFocusSession(s.id),
                    },
                  ])
                }
                hitSlop={8}
              >
                <Ionicons name="trash-outline" size={17} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>

      {/* Link Task Modal */}
      <Modal
        visible={taskPickerOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setTaskPickerOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Link Study Task</Text>
              <TouchableOpacity onPress={() => setTaskPickerOpen(false)}>
                <Ionicons name="close" size={22} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[
                styles.pickerRow,
                selectedTaskId === null && styles.pickerRowActive,
              ]}
              onPress={() => {
                setSelectedTaskId(null);
                setTaskPickerOpen(false);
              }}
            >
              <Ionicons name="book-outline" size={18} color={accentColor} />
              <Text style={styles.pickerRowTitle}>General Study (no specific task)</Text>
            </TouchableOpacity>

            <FlatList
              data={pendingTasks}
              keyExtractor={(item) => item.id}
              style={{ maxHeight: 360 }}
              renderItem={({ item }) => {
                const active = item.id === selectedTaskId;
                return (
                  <TouchableOpacity
                    style={[styles.pickerRow, active && styles.pickerRowActive]}
                    onPress={() => {
                      setSelectedTaskId(item.id);
                      setTaskPickerOpen(false);
                    }}
                  >
                    <View
                      style={[styles.taskDot, { backgroundColor: item.listColor }]}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pickerRowTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text style={styles.pickerRowSub}>{item.listName}</Text>
                    </View>
                    {active && (
                      <Ionicons name="checkmark" size={18} color={accentColor} />
                    )}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </View>
      </Modal>

      <StudyGoalModal visible={goalModalOpen} onClose={() => setGoalModalOpen(false)} />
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
    paddingTop: 8,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  screenTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 3,
  },
  modeBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
  },
  modeText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  modeTextActive: {
    color: '#FFFFFF',
  },
  taskSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 12,
    gap: 10,
    marginBottom: 12,
  },
  taskDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  taskSelectorText: {
    flex: 1,
  },
  taskSelectorLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: theme.colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  taskSelectorTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    marginTop: 1,
  },
  timerCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: 18,
    alignItems: 'center',
    marginBottom: 14,
  },
  clockContainer: {
    width: CLOCK_SIZE,
    height: CLOCK_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 4,
    position: 'relative',
  },
  clockTick: {
    position: 'absolute',
  },
  sweepKnob: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2.5,
  },
  clockCenterOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerStateLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: 2,
  },
  clockText: {
    fontSize: 42,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    fontVariant: ['tabular-nums'],
    letterSpacing: 1,
  },
  clockSubText: {
    fontSize: 11.5,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  presetsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  presetChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surfaceAlt,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  presetText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  presetTextActive: {
    color: '#FFFFFF',
  },
  noteInput: {
    width: '100%',
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: theme.colors.textPrimary,
    marginTop: 14,
  },
  controlsRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
    marginTop: 12,
  },
  primaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: theme.radius.md,
  },
  primaryActionText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  secondaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: theme.colors.surfaceAlt,
    paddingVertical: 13,
    borderRadius: theme.radius.md,
  },
  secondaryActionText: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  finishActionBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: theme.colors.success,
    paddingVertical: 13,
    borderRadius: theme.radius.md,
  },
  resetBtn: {
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.dangerSoft,
    borderRadius: theme.radius.md,
  },
  weekCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: 14,
    marginBottom: 16,
  },
  weekHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  goalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  weekSub: {
    fontSize: 11.5,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  goalEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surfaceAlt,
  },
  goalEditText: {
    fontSize: 12,
    fontWeight: '700',
  },
  weekKpis: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  weekKpiBox: {
    flex: 1,
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingVertical: 9,
    alignItems: 'center',
  },
  weekKpiVal: {
    fontSize: 15.5,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  weekKpiLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  chartArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 122,
    gap: 6,
    marginBottom: 14,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
  },
  barTopValue: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    marginBottom: 4,
  },
  barTrack: {
    flex: 1,
    width: '68%',
    backgroundColor: theme.colors.background,
    borderRadius: 6,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 6,
  },
  barLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    marginTop: 5,
  },
  barDateText: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textMuted,
    marginTop: 1,
  },
  dayBreakdownWrap: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: 12,
    marginBottom: 12,
    gap: 8,
  },
  dayBreakdownTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  dayBreakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dayDateCol: {
    width: 78,
  },
  dayDateMain: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  dayDateSub: {
    fontSize: 10.5,
    color: theme.colors.textMuted,
  },
  dayBarTrack: {
    flex: 1,
    height: 7,
    backgroundColor: theme.colors.background,
    borderRadius: 4,
    overflow: 'hidden',
  },
  dayBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  dayHoursVal: {
    minWidth: 96,
    textAlign: 'right',
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  ringsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  ringItem: {
    alignItems: 'center',
    gap: 6,
  },
  ringCaption: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  ringDivider: {
    width: 1,
    height: 54,
    backgroundColor: theme.colors.border,
  },
  weekDoneCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: theme.colors.background,
    borderWidth: 6,
    borderColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekDoneNum: {
    fontSize: 17,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  weekDoneSub: {
    fontSize: 9.5,
    color: theme.colors.textSecondary,
  },
  sectionLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  sessionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 12,
    marginBottom: 8,
    gap: 10,
  },
  sessionBar: {
    width: 4,
    height: 36,
    borderRadius: 2,
  },
  sessionBody: {
    flex: 1,
  },
  sessionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  sessionMeta: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  sessionNotes: {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.72)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    paddingBottom: 28,
    borderTopWidth: 1,
    borderColor: theme.colors.border,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: theme.radius.sm,
    marginBottom: 6,
  },
  pickerRowActive: {
    backgroundColor: theme.colors.surfaceAlt,
  },
  pickerRowTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  pickerRowSub: {
    fontSize: 11.5,
    color: theme.colors.textSecondary,
  },
});
