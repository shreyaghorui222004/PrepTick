import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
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
import { getMetaValue, setMetaValue } from '../db/repositories/settingsRepo';
import { theme } from '../theme/tokens';
import { generateId } from '../utils/id';

const SUNDAY_PLAN_META_KEY = 'sunday_plan_v1';

interface SundayTaskItem {
  id: string;
  title: string;
  completed: boolean;
  isCustom?: boolean;
}

interface SundaySection {
  id: string;
  number: number;
  title: string;
  accent: string;
  items: SundayTaskItem[];
}

const DEFAULT_SUNDAY_SECTIONS: SundaySection[] = [
  {
    id: 'sec_1',
    number: 1,
    title: 'Aptitude Mock Test',
    accent: '#EA8C3A',
    items: [
      { id: 'sun_1_1', title: 'Attempt one complete timed aptitude mock.', completed: false },
      { id: 'sun_1_2', title: 'Practise Quantitative Aptitude and Reasoning.', completed: false },
      { id: 'sun_1_3', title: 'Focus on speed and accuracy.', completed: false },
    ],
  },
  {
    id: 'sec_2',
    number: 2,
    title: 'TCS NQT Previous-Year Coding Questions',
    accent: '#38BDF8',
    items: [
      { id: 'sun_2_1', title: 'Solve 3–4 previously asked coding questions.', completed: false },
      { id: 'sun_2_2', title: 'Practise writing complete C++ programs.', completed: false },
      { id: 'sun_2_3', title: 'Focus on actual input/output formats.', completed: false },
    ],
  },
  {
    id: 'sec_3',
    number: 3,
    title: 'OnlineStudy4u YouTube Practice',
    accent: '#F43F5E',
    items: [
      {
        id: 'sun_3_1',
        title: 'Watch videos covering recently asked TCS NQT coding questions.',
        completed: false,
      },
      {
        id: 'sun_3_2',
        title: 'Pause before the solution and try solving independently.',
        completed: false,
      },
      { id: 'sun_3_3', title: 'Note new question patterns.', completed: false },
    ],
  },
  {
    id: 'sec_4',
    number: 4,
    title: 'Mistake Analysis & Weekly Revision',
    accent: '#22C55E',
    items: [
      { id: 'sun_4_1', title: 'Analyse your aptitude mock mistakes.', completed: false },
      { id: 'sun_4_2', title: 'Review coding edge cases, I/O mistakes & formulas.', completed: false },
      { id: 'sun_4_3', title: 'Mark weak topics as Revisit for next week.', completed: false },
    ],
  },
];

export const SundayPlanView: React.FC = () => {
  const { accentColor } = usePrepTick();
  const [sections, setSections] = useState<SundaySection[]>(DEFAULT_SUNDAY_SECTIONS);
  const [loaded, setLoaded] = useState(false);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [targetSectionId, setTargetSectionId] = useState<string>('sec_1');
  const [draftTitle, setDraftTitle] = useState('');

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const raw = await getMetaValue(SUNDAY_PLAN_META_KEY);
        if (mounted && raw) {
          const parsed = JSON.parse(raw) as SundaySection[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setSections(parsed);
          }
        }
      } catch {
        // Keep defaults if corrupt JSON
      } finally {
        if (mounted) setLoaded(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const persistSections = async (next: SundaySection[]) => {
    setSections(next);
    await setMetaValue(SUNDAY_PLAN_META_KEY, JSON.stringify(next));
  };

  const toggleItem = async (sectionId: string, itemId: string) => {
    const next = sections.map((sec) => {
      if (sec.id !== sectionId) return sec;
      return {
        ...sec,
        items: sec.items.map((item) =>
          item.id === itemId ? { ...item, completed: !item.completed } : item
        ),
      };
    });
    await persistSections(next);
  };

  const handleResetAll = () => {
    Alert.alert(
      'Reset Sunday Plan?',
      'Uncheck all Sunday tasks so your checklist is fresh for next Sunday?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          onPress: async () => {
            const next = sections.map((sec) => ({
              ...sec,
              items: sec.items.map((item) => ({ ...item, completed: false })),
            }));
            await persistSections(next);
          },
        },
      ]
    );
  };

  const handleAddCustomTask = async () => {
    const clean = draftTitle.trim();
    if (!clean) {
      Alert.alert('Task required', 'Please enter a Sunday to-do item.');
      return;
    }
    const next = sections.map((sec) => {
      if (sec.id !== targetSectionId) return sec;
      return {
        ...sec,
        items: [
          ...sec.items,
          { id: generateId('sun_custom'), title: clean, completed: false, isCustom: true },
        ],
      };
    });
    await persistSections(next);
    setDraftTitle('');
    setAddModalOpen(false);
  };

  const handleDeleteCustomTask = (sectionId: string, item: SundayTaskItem) => {
    Alert.alert('Delete Task?', `Remove "${item.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const next = sections.map((sec) => {
            if (sec.id !== sectionId) return sec;
            return {
              ...sec,
              items: sec.items.filter((i) => i.id !== item.id),
            };
          });
          await persistSections(next);
        },
      },
    ]);
  };

  const summary = useMemo(() => {
    let total = 0;
    let done = 0;
    for (const sec of sections) {
      total += sec.items.length;
      done += sec.items.filter((i) => i.completed).length;
    }
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, pct };
  }, [sections]);

  if (!loaded) {
    return <View style={styles.container} />;
  }

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {/* Hero Progress Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heroEyebrow, { color: accentColor }]}>
                SUNDAY – TCS NQT ASSESSMENT DAY
              </Text>
              <Text style={styles.heroTitle}>
                {summary.done} / {summary.total} completed
              </Text>
              <Text style={styles.heroSub}>
                Weekly mock, PYQs, OnlineStudy4u &amp; mistake analysis ({summary.pct}%)
              </Text>
            </View>

            <View style={styles.heroActions}>
              <TouchableOpacity style={styles.resetBtn} onPress={handleResetAll}>
                <Ionicons name="refresh-outline" size={16} color={theme.colors.textSecondary} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.addBtn, { backgroundColor: accentColor }]}
                onPress={() => {
                  setTargetSectionId(sections[0]?.id ?? 'sec_1');
                  setAddModalOpen(true);
                }}
              >
                <Ionicons name="add" size={17} color="#FFFFFF" />
                <Text style={styles.addBtnText}>Add</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${summary.pct}%`,
                  backgroundColor:
                    summary.pct === 100 ? theme.colors.success : accentColor,
                },
              ]}
            />
          </View>
        </View>

        {/* Section Cards */}
        {sections.map((sec) => {
          const secDone = sec.items.filter((i) => i.completed).length;
          const allDone = sec.items.length > 0 && secDone === sec.items.length;

          return (
            <View
              key={sec.id}
              style={[
                styles.sectionCard,
                allDone && { borderColor: 'rgba(34, 197, 94, 0.35)' },
              ]}
            >
              <View style={styles.sectionHeader}>
                <View style={[styles.numBadge, { backgroundColor: `${sec.accent}22` }]}>
                  <Text style={[styles.numText, { color: sec.accent }]}>{sec.number}</Text>
                </View>
                <Text style={styles.sectionTitle}>{sec.title}</Text>
                <View
                  style={[
                    styles.countPill,
                    allDone && { backgroundColor: theme.colors.successSoft },
                  ]}
                >
                  <Text
                    style={[
                      styles.countText,
                      allDone && { color: theme.colors.success },
                    ]}
                  >
                    {secDone}/{sec.items.length}
                  </Text>
                </View>
              </View>

              <View style={styles.itemsList}>
                {sec.items.map((item) => (
                  <View key={item.id} style={styles.todoRow}>
                    <TouchableOpacity
                      style={[
                        styles.checkbox,
                        item.completed && {
                          backgroundColor: theme.colors.success,
                          borderColor: theme.colors.success,
                        },
                      ]}
                      onPress={() => toggleItem(sec.id, item.id)}
                      hitSlop={8}
                    >
                      {item.completed && (
                        <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={{ flex: 1 }}
                      onPress={() => toggleItem(sec.id, item.id)}
                      activeOpacity={0.75}
                    >
                      <Text
                        style={[
                          styles.todoText,
                          item.completed && styles.todoTextDone,
                        ]}
                      >
                        {item.title}
                      </Text>
                    </TouchableOpacity>

                    {item.isCustom && (
                      <TouchableOpacity
                        onPress={() => handleDeleteCustomTask(sec.id, item)}
                        hitSlop={8}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={15}
                          color={theme.colors.textMuted}
                        />
                      </TouchableOpacity>
                    )}
                  </View>
                ))}
              </View>
            </View>
          );
        })}
      </ScrollView>

      {/* Add Custom Sunday To-Do Modal */}
      <Modal
        visible={addModalOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setAddModalOpen(false)}
      >
        <SafeAreaView style={styles.modalSafe} edges={['top', 'bottom']}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setAddModalOpen(false)}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Add Sunday To-Do</Text>
            <TouchableOpacity onPress={handleAddCustomTask}>
              <Text style={[styles.saveText, { color: accentColor }]}>Save</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
            <Text style={styles.fieldLabel}>Task *</Text>
            <TextInput
              style={[styles.fieldInput, styles.fieldMulti]}
              placeholder="e.g., Solve 2 array I/O edge-case problems"
              placeholderTextColor={theme.colors.textMuted}
              value={draftTitle}
              onChangeText={setDraftTitle}
              multiline
              autoFocus
            />

            <Text style={styles.fieldLabel}>Section</Text>
            <View style={styles.sectionPicker}>
              {sections.map((sec) => {
                const active = targetSectionId === sec.id;
                return (
                  <TouchableOpacity
                    key={sec.id}
                    style={[
                      styles.sectionPickBtn,
                      active && { borderColor: accentColor, backgroundColor: `${accentColor}20` },
                    ]}
                    onPress={() => setTargetSectionId(sec.id)}
                  >
                    <Text
                      style={[
                        styles.sectionPickText,
                        active && { color: theme.colors.textPrimary, fontWeight: '700' },
                      ]}
                    >
                      {sec.number}. {sec.title}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 36,
    gap: 12,
  },
  heroCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderTopColor: theme.colors.glossBorder,
    borderRadius: theme.radius.lg,
    padding: 15,
    gap: 10,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  heroEyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    marginTop: 2,
  },
  heroSub: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  heroActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  resetBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: theme.colors.surfaceAlt,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  addBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: theme.colors.surfaceAlt,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  sectionCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderTopColor: theme.colors.glossBorder,
    borderRadius: theme.radius.lg,
    padding: 14,
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  numBadge: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numText: {
    fontSize: 13,
    fontWeight: '800',
  },
  sectionTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  countPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: theme.colors.surfaceAlt,
  },
  countText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: theme.colors.textSecondary,
  },
  itemsList: {
    gap: 10,
  },
  todoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: theme.colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  todoText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    lineHeight: 19,
  },
  todoTextDone: {
    textDecorationLine: 'line-through',
    color: theme.colors.textMuted,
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
  modalBody: {
    padding: 16,
    gap: 12,
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
  },
  fieldInput: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: theme.colors.textPrimary,
  },
  fieldMulti: {
    minHeight: 74,
    textAlignVertical: 'top',
  },
  sectionPicker: {
    gap: 8,
  },
  sectionPickBtn: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  sectionPickText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
});
