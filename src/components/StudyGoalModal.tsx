import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { usePrepTick } from '../context/PrepTickContext';
import { theme } from '../theme/tokens';

interface StudyGoalModalProps {
  visible: boolean;
  onClose: () => void;
}

const PROBLEM_PRESETS = [1, 2, 3, 5, 8];

export const StudyGoalModal: React.FC<StudyGoalModalProps> = ({ visible, onClose }) => {
  const { dailyGoals, updateDailyGoals } = usePrepTick();
  const [problemsCount, setProblemsCount] = useState('3');

  useEffect(() => {
    if (!visible) return;
    setProblemsCount(String(dailyGoals.problemsGoal));
  }, [visible, dailyGoals]);

  const handleSave = async () => {
    const probs = Number(problemsCount);
    if (!Number.isFinite(probs) || probs < 1) {
      Alert.alert('Invalid Problem Target', 'Enter at least 1 DSA/SQL problem.');
      return;
    }
    await updateDailyGoals({
      focusMinutesGoal: dailyGoals.focusMinutesGoal,
      problemsGoal: Math.round(probs),
    });
    onClose();
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>Daily Study Goal</Text>
          <Text style={styles.subtitle}>
            Set how many DSA / SQL problems you aim to solve each day.
          </Text>

          <Text style={styles.label}>Daily DSA / SQL Problems Goal</Text>
          <View style={styles.presetRow}>
            {PROBLEM_PRESETS.map((n) => {
              const active = Number(problemsCount) === n;
              return (
                <TouchableOpacity
                  key={n}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setProblemsCount(String(n))}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {n} Qs
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <TextInput
            style={styles.input}
            keyboardType="number-pad"
            value={problemsCount}
            onChangeText={setProblemsCount}
            placeholder="Problems (e.g. 3)"
            placeholderTextColor={theme.colors.textMuted}
          />

          <View style={styles.actions}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
              <Text style={styles.saveText}>Save Goal</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 20,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  subtitle: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 16,
    marginBottom: 8,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  chip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  chipActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  input: {
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14.5,
    color: theme.colors.textPrimary,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 22,
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  cancelText: {
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  saveBtn: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: theme.radius.sm,
  },
  saveText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
