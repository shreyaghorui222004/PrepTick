import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePrepTick } from '../context/PrepTickContext';
import {
  PlacementQuestion,
  PlacementTopic,
  QuestionDifficulty,
  QuestionStatus,
} from '../types/models';
import { theme } from '../theme/tokens';

interface QuestionEditorModalProps {
  visible: boolean;
  question: PlacementQuestion | null;
  defaultTopic?: PlacementTopic;
  onClose: () => void;
}

const TOPICS: PlacementTopic[] = ['DSA', 'SQL', 'Aptitude', 'CS Fundamentals', 'Other'];
const DIFFICULTIES: QuestionDifficulty[] = ['Easy', 'Medium', 'Hard'];
const STATUSES: QuestionStatus[] = ['Solved', 'Attempted', 'To Solve'];

const DIFF_COLORS: Record<QuestionDifficulty, { color: string; bg: string }> = {
  Easy: { color: '#34D399', bg: '#064E3B' },
  Medium: { color: '#FBBF24', bg: '#451A03' },
  Hard: { color: '#F87171', bg: '#450A0A' },
};

export const QuestionEditorModal: React.FC<QuestionEditorModalProps> = ({
  visible,
  question,
  defaultTopic,
  onClose,
}) => {
  const { saveQuestion, removeQuestion } = usePrepTick();

  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState<PlacementTopic>('DSA');
  const [subtopic, setSubtopic] = useState('');
  const [platform, setPlatform] = useState('');
  const [url, setUrl] = useState('');
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>('Medium');
  const [status, setStatus] = useState<QuestionStatus>('Solved');
  const [revisit, setRevisit] = useState(false);
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (question) {
      setTitle(question.title);
      setTopic(question.topic);
      setSubtopic(question.subtopic);
      setPlatform(question.platform);
      setUrl(question.url);
      setDifficulty(question.difficulty);
      setStatus(question.status);
      setRevisit(question.revisit);
      setNotes(question.notes);
    } else {
      setTitle('');
      setTopic(defaultTopic ?? 'DSA');
      setSubtopic('');
      setPlatform('');
      setUrl('');
      setDifficulty('Medium');
      setStatus('Solved');
      setRevisit(false);
      setNotes('');
    }
  }, [visible, question, defaultTopic]);

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Question title required', 'Enter the problem name or topic.');
      return;
    }
    setIsSaving(true);
    try {
      await saveQuestion({
        id: question?.id,
        topic,
        subtopic,
        title,
        platform,
        url,
        difficulty,
        status,
        revisit,
        notes,
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = () => {
    if (!question) return;
    Alert.alert('Delete Question', `Remove "${question.title}" from tracker?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await removeQuestion(question.id);
          onClose();
        },
      },
    ]);
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} hitSlop={8}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {question ? 'Edit Question' : 'Log Placement Question'}
          </Text>
          <TouchableOpacity onPress={handleSave} disabled={isSaving} hitSlop={8}>
            <Text style={[styles.saveText, isSaving && { opacity: 0.5 }]}>
              {isSaving ? 'Saving...' : 'Save'}
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <TextInput
            style={styles.titleInput}
            placeholder="e.g. Merge Intervals / Second Highest Salary"
            placeholderTextColor={theme.colors.textMuted}
            value={title}
            onChangeText={setTitle}
            autoFocus={!question}
          />

          <Text style={styles.sectionLabel}>Topic</Text>
          <View style={styles.rowWrap}>
            {TOPICS.map((t) => {
              const active = topic === t;
              return (
                <TouchableOpacity
                  key={t}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setTopic(t)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{t}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.sectionLabel}>Difficulty</Text>
          <View style={styles.rowWrap}>
            {DIFFICULTIES.map((d) => {
              const active = difficulty === d;
              const palette = DIFF_COLORS[d];
              return (
                <TouchableOpacity
                  key={d}
                  style={[
                    styles.chip,
                    active && { backgroundColor: palette.bg, borderColor: palette.color },
                  ]}
                  onPress={() => setDifficulty(d)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      active && { color: palette.color, fontWeight: '700' },
                    ]}
                  >
                    {d}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.sectionLabel}>Status</Text>
          <View style={styles.rowWrap}>
            {STATUSES.map((st) => {
              const active = status === st;
              return (
                <TouchableOpacity
                  key={st}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setStatus(st)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{st}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.revisitRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.revisitTitle}>Flag for Revisit</Text>
              <Text style={styles.revisitSub}>
                Mark tricky patterns to revise before interviews
              </Text>
            </View>
            <Switch
              value={revisit}
              onValueChange={setRevisit}
              trackColor={{ false: '#334155', true: '#D97706' }}
              thumbColor={revisit ? '#FBBF24' : '#94A3B8'}
            />
          </View>

          <Text style={styles.sectionLabel}>Details</Text>
          <TextInput
            style={styles.input}
            placeholder="Subtopic (e.g. Binary Search, Window Functions, Probability)"
            placeholderTextColor={theme.colors.textMuted}
            value={subtopic}
            onChangeText={setSubtopic}
          />
          <TextInput
            style={[styles.input, { marginTop: 10 }]}
            placeholder="Platform / Sheet (e.g. LeetCode #56, Striver A2Z, IndiaBIX)"
            placeholderTextColor={theme.colors.textMuted}
            value={platform}
            onChangeText={setPlatform}
          />
          <TextInput
            style={[styles.input, { marginTop: 10 }]}
            placeholder="Problem URL (optional)"
            placeholderTextColor={theme.colors.textMuted}
            value={url}
            onChangeText={setUrl}
            autoCapitalize="none"
            keyboardType="url"
          />

          <Text style={styles.sectionLabel}>Approach & Mistake Notes</Text>
          <TextInput
            style={styles.notesInput}
            placeholder="Key intuition, time/space complexity, edge cases..."
            placeholderTextColor={theme.colors.textMuted}
            value={notes}
            onChangeText={setNotes}
            multiline
          />

          {question && (
            <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
              <Ionicons name="trash-outline" size={18} color={theme.colors.danger} />
              <Text style={styles.deleteBtnText}>Delete Question</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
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
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  cancelText: {
    fontSize: 15,
    color: theme.colors.textSecondary,
  },
  saveText: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.primaryText,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  titleInput: {
    fontSize: 17,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 18,
    marginBottom: 8,
  },
  rowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  chipActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  revisitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 14,
    marginTop: 18,
    gap: 12,
  },
  revisitTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  revisitSub: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  input: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: theme.colors.textPrimary,
  },
  notesInput: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 12,
    minHeight: 90,
    textAlignVertical: 'top',
    fontSize: 14,
    color: theme.colors.textPrimary,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 24,
    paddingVertical: 13,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.dangerSoft,
  },
  deleteBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: theme.colors.danger,
  },
});
