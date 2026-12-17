import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { usePrepTick } from '../context/PrepTickContext';
import { ApplicationStage, JobApplication } from '../types/models';
import { theme } from '../theme/tokens';
import { formatDisplayDate, parseLocalDate, toLocalDateString } from '../utils/date';
import { CompanyLogo } from './CompanyLogo';
import { EmptyState } from './EmptyState';

const STAGES: ApplicationStage[] = [
  'Wishlist',
  'Applied',
  'OA / Test',
  'Interview',
  'Offer',
  'Rejected',
];

const SOURCES = [
  'Careers Page',
  'LinkedIn',
  'Wellfound',
  'YC Jobs',
  'Internshala',
  'Referral',
  'Cold Email',
];

const STAGE_META: Record<ApplicationStage, { color: string; bg: string; next: ApplicationStage }> = {
  Wishlist: { color: '#94A3B8', bg: '#1E293B', next: 'Applied' },
  Applied: { color: '#A5B4FC', bg: '#1E2448', next: 'OA / Test' },
  'OA / Test': { color: '#38BDF8', bg: '#0C4A6E', next: 'Interview' },
  Interview: { color: '#FBBF24', bg: '#451A03', next: 'Offer' },
  Offer: { color: '#34D399', bg: '#064E3B', next: 'Offer' },
  Rejected: { color: '#F87171', bg: '#450A0A', next: 'Applied' },
};

type PickerTarget = null | { field: 'applied' | 'next'; value: Date };

export const ApplicationsView: React.FC = () => {
  const {
    applications,
    companies,
    isRefreshing,
    refreshAll,
    saveJobApplication,
    setJobApplicationStage,
    removeJobApplication,
  } = usePrepTick();

  const [stageFilter, setStageFilter] = useState<'All' | ApplicationStage>('All');
  const [search, setSearch] = useState('');

  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<JobApplication | null>(null);
  const [draftCompanyId, setDraftCompanyId] = useState<string | null>(null);
  const [draftCompanyName, setDraftCompanyName] = useState('');
  const [draftRole, setDraftRole] = useState('LLM / GenAI Intern');
  const [draftStage, setDraftStage] = useState<ApplicationStage>('Applied');
  const [draftCtc, setDraftCtc] = useState('');
  const [draftSource, setDraftSource] = useState('Careers Page');
  const [draftUrl, setDraftUrl] = useState('');
  const [draftAppliedDate, setDraftAppliedDate] = useState(toLocalDateString());
  const [draftNextDate, setDraftNextDate] = useState<string | null>(null);
  const [draftNotes, setDraftNotes] = useState('');
  const [pickerTarget, setPickerTarget] = useState<PickerTarget>(null);

  const stageCounts = useMemo(() => {
    const map: Record<ApplicationStage, number> = {
      Wishlist: 0,
      Applied: 0,
      'OA / Test': 0,
      Interview: 0,
      Offer: 0,
      Rejected: 0,
    };
    for (const app of applications) {
      map[app.stage] += 1;
    }
    return map;
  }, [applications]);

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applications.filter((item) => {
      if (stageFilter !== 'All' && item.stage !== stageFilter) return false;
      if (q) {
        const hay = `${item.companyName} ${item.role} ${item.source} ${item.ctcOrStipend} ${item.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [applications, stageFilter, search]);

  const companySuggestions = useMemo(() => {
    const q = draftCompanyName.trim().toLowerCase();
    if (!q || draftCompanyId) return [];
    return companies
      .filter((c) => c.name.toLowerCase().includes(q))
      .slice(0, 5);
  }, [companies, draftCompanyName, draftCompanyId]);

  const openCreateModal = () => {
    setEditingItem(null);
    setDraftCompanyId(null);
    setDraftCompanyName('');
    setDraftRole('LLM / GenAI Intern');
    setDraftStage('Applied');
    setDraftCtc('');
    setDraftSource('Careers Page');
    setDraftUrl('');
    setDraftAppliedDate(toLocalDateString());
    setDraftNextDate(null);
    setDraftNotes('');
    setPickerTarget(null);
    setModalVisible(true);
  };

  const openEditModal = (item: JobApplication) => {
    setEditingItem(item);
    setDraftCompanyId(item.companyId);
    setDraftCompanyName(item.companyName);
    setDraftRole(item.role);
    setDraftStage(item.stage);
    setDraftCtc(item.ctcOrStipend);
    setDraftSource(item.source || 'Careers Page');
    setDraftUrl(item.jobUrl);
    setDraftAppliedDate(item.appliedDate);
    setDraftNextDate(item.nextDate);
    setDraftNotes(item.notes);
    setPickerTarget(null);
    setModalVisible(true);
  };

  const handlePickerChange = (event: DateTimePickerEvent, selected?: Date) => {
    const current = pickerTarget;
    setPickerTarget(null);
    if (event.type !== 'set' || !selected || !current) return;
    if (current.field === 'applied') {
      setDraftAppliedDate(toLocalDateString(selected));
    } else {
      setDraftNextDate(toLocalDateString(selected));
    }
  };

  const handleSave = async () => {
    if (!draftCompanyName.trim()) {
      Alert.alert('Company required', 'Enter the company name.');
      return;
    }
    await saveJobApplication({
      id: editingItem?.id,
      companyId: draftCompanyId,
      companyName: draftCompanyName,
      role: draftRole,
      stage: draftStage,
      ctcOrStipend: draftCtc,
      source: draftSource,
      jobUrl: draftUrl,
      appliedDate: draftAppliedDate,
      nextDate: draftNextDate,
      notes: draftNotes,
    });
    setModalVisible(false);
  };

  const handleDelete = () => {
    if (!editingItem) return;
    Alert.alert('Delete Application', `Remove "${editingItem.companyName}" application?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await removeJobApplication(editingItem.id);
          setModalVisible(false);
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      {/* Pipeline Strip */}
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.stageStrip}
        >
          <TouchableOpacity
            style={[styles.stageCard, stageFilter === 'All' && styles.stageCardActive]}
            onPress={() => setStageFilter('All')}
          >
            <Text style={[styles.stageNum, stageFilter === 'All' && styles.stageNumActive]}>
              {applications.length}
            </Text>
            <Text style={styles.stageName}>All</Text>
          </TouchableOpacity>

          {STAGES.map((st) => {
            const active = stageFilter === st;
            const meta = STAGE_META[st];
            return (
              <TouchableOpacity
                key={st}
                style={[
                  styles.stageCard,
                  active && { backgroundColor: meta.bg, borderColor: meta.color },
                ]}
                onPress={() => setStageFilter(active ? 'All' : st)}
              >
                <Text style={[styles.stageNum, { color: meta.color }]}>
                  {stageCounts[st]}
                </Text>
                <Text style={styles.stageName}>{st}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Search */}
      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={theme.colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search company, role, source, referral..."
          placeholderTextColor={theme.colors.textMuted}
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={18} color={theme.colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={filteredApps}
        keyExtractor={(item) => item.id}
        refreshing={isRefreshing}
        onRefresh={refreshAll}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => {
          const meta = STAGE_META[item.stage];
          return (
            <TouchableOpacity
              style={styles.card}
              activeOpacity={0.78}
              onPress={() => openEditModal(item)}
            >
              <View style={styles.cardTop}>
                <CompanyLogo name={item.companyName} careersUrl={item.jobUrl} size={38} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.companyName}>{item.companyName}</Text>
                  <Text style={styles.roleText}>
                    {item.role}
                    {item.ctcOrStipend ? ` · ${item.ctcOrStipend}` : ''}
                  </Text>
                </View>

                <TouchableOpacity
                  style={[styles.stagePill, { backgroundColor: meta.bg }]}
                  onPress={() => setJobApplicationStage(item.id, meta.next)}
                  hitSlop={6}
                >
                  <Text style={[styles.stagePillText, { color: meta.color }]}>
                    {item.stage}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.metaRow}>
                <View style={styles.metaChip}>
                  <Ionicons name="calendar-outline" size={12} color={theme.colors.textSecondary} />
                  <Text style={styles.metaText}>
                    Applied {formatDisplayDate(item.appliedDate)}
                  </Text>
                </View>

                {item.nextDate && (
                  <View style={[styles.metaChip, { backgroundColor: theme.colors.primarySoft }]}>
                    <Ionicons name="alarm-outline" size={12} color={theme.colors.primaryText} />
                    <Text style={[styles.metaText, { color: theme.colors.primaryText }]}>
                      Next: {formatDisplayDate(item.nextDate)}
                    </Text>
                  </View>
                )}

                {item.source.length > 0 && (
                  <View style={styles.metaChip}>
                    <Text style={styles.metaText}>{item.source}</Text>
                  </View>
                )}

                {item.jobUrl.startsWith('http') && (
                  <TouchableOpacity
                    style={styles.linkChip}
                    onPress={() => Linking.openURL(item.jobUrl)}
                    hitSlop={6}
                  >
                    <Text style={styles.linkText}>Link</Text>
                    <Ionicons name="open-outline" size={12} color={theme.colors.primaryText} />
                  </TouchableOpacity>
                )}
              </View>

              {item.notes.length > 0 && (
                <Text style={styles.notesPreview} numberOfLines={2}>
                  {item.notes}
                </Text>
              )}
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="paper-plane-outline"
            title="No applications tracked yet"
            subtitle="Tap + below to log an application from Wellfound, LinkedIn, YC, or Careers—or mark a company Applied in the Careers tab."
          />
        }
      />

      <TouchableOpacity style={styles.fab} onPress={openCreateModal} activeOpacity={0.85}>
        <Ionicons name="add" size={28} color="#FFFFFF" />
      </TouchableOpacity>

      {/* Add / Edit Application Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setModalVisible(false)} hitSlop={8}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>
              {editingItem ? 'Edit Application' : 'Log Application'}
            </Text>
            <TouchableOpacity onPress={handleSave} hitSlop={8}>
              <Text style={styles.saveText}>Save</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={styles.modalContent}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.modalLabel}>Company</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. Sarvam AI, Atlassian, Zepto"
              placeholderTextColor={theme.colors.textMuted}
              value={draftCompanyName}
              onChangeText={(txt) => {
                setDraftCompanyName(txt);
                setDraftCompanyId(null);
              }}
              autoFocus={!editingItem}
            />

            {companySuggestions.length > 0 && (
              <View style={styles.suggestionsBox}>
                {companySuggestions.map((comp) => (
                  <TouchableOpacity
                    key={comp.id}
                    style={styles.suggestionRow}
                    onPress={() => {
                      setDraftCompanyId(comp.id);
                      setDraftCompanyName(comp.name);
                      if (!draftCtc) setDraftCtc(comp.ctcLabel);
                      if (!draftUrl) setDraftUrl(comp.careersUrl);
                    }}
                  >
                    <Text style={styles.suggestionName}>{comp.name}</Text>
                    <Text style={styles.suggestionMeta}>{comp.ctcLabel}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <Text style={styles.modalLabel}>Role</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. LLM / GenAI Intern, SDE Intern"
              placeholderTextColor={theme.colors.textMuted}
              value={draftRole}
              onChangeText={setDraftRole}
            />

            <Text style={styles.modalLabel}>Stage</Text>
            <View style={styles.rowWrap}>
              {STAGES.map((st) => {
                const active = draftStage === st;
                const sm = STAGE_META[st];
                return (
                  <TouchableOpacity
                    key={st}
                    style={[
                      styles.chip,
                      active && { backgroundColor: sm.bg, borderColor: sm.color },
                    ]}
                    onPress={() => setDraftStage(st)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && { color: sm.color, fontWeight: '700' },
                      ]}
                    >
                      {st}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.modalLabel}>Source</Text>
            <View style={styles.rowWrap}>
              {SOURCES.map((src) => {
                const active = draftSource === src;
                return (
                  <TouchableOpacity
                    key={src}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setDraftSource(src)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {src}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.modalLabel}>Dates</Text>
            <View style={styles.datesRow}>
              <TouchableOpacity
                style={styles.dateBtn}
                onPress={() =>
                  setPickerTarget({
                    field: 'applied',
                    value: parseLocalDate(draftAppliedDate),
                  })
                }
              >
                <Ionicons name="calendar-outline" size={16} color={theme.colors.primaryText} />
                <Text style={styles.dateBtnText}>
                  Applied: {formatDisplayDate(draftAppliedDate)}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.dateBtn}
                onPress={() =>
                  setPickerTarget({
                    field: 'next',
                    value: draftNextDate ? parseLocalDate(draftNextDate) : new Date(),
                  })
                }
              >
                <Ionicons name="alarm-outline" size={16} color={theme.colors.primaryText} />
                <Text style={styles.dateBtnText}>
                  {draftNextDate ? `Next: ${formatDisplayDate(draftNextDate)}` : 'Next Round'}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.modalLabel}>Stipend / CTC & Job URL</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Stipend / CTC (e.g. ₹40k/mo or ₹18–25 LPA)"
              placeholderTextColor={theme.colors.textMuted}
              value={draftCtc}
              onChangeText={setDraftCtc}
            />
            <TextInput
              style={[styles.modalInput, { marginTop: 10 }]}
              placeholder="Job posting / application portal URL"
              placeholderTextColor={theme.colors.textMuted}
              value={draftUrl}
              onChangeText={setDraftUrl}
              autoCapitalize="none"
              keyboardType="url"
            />

            <Text style={styles.modalLabel}>Notes / Referral / Round Feedback</Text>
            <TextInput
              style={styles.modalNotesInput}
              placeholder="HR name, OA platform, interview feedback, follow-up date..."
              placeholderTextColor={theme.colors.textMuted}
              value={draftNotes}
              onChangeText={setDraftNotes}
              multiline
            />

            {editingItem && (
              <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
                <Ionicons name="trash-outline" size={18} color={theme.colors.danger} />
                <Text style={styles.deleteBtnText}>Delete Application</Text>
              </TouchableOpacity>
            )}
          </ScrollView>

          {pickerTarget && (
            <DateTimePicker
              value={pickerTarget.value}
              mode="date"
              display="default"
              onChange={handlePickerChange}
            />
          )}
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  stageStrip: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 8,
  },
  stageCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
    minWidth: 74,
  },
  stageCardActive: {
    backgroundColor: theme.colors.primarySoft,
    borderColor: theme.colors.primary,
  },
  stageNum: {
    fontSize: 17,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  stageNumActive: {
    color: theme.colors.primaryText,
  },
  stageName: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: theme.colors.textPrimary,
    padding: 0,
  },
  listContent: {
    padding: 16,
    paddingBottom: 96,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 14,
    marginBottom: 10,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  companyName: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  roleText: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  stagePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.full,
  },
  stagePillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.surfaceAlt,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: theme.radius.full,
  },
  metaText: {
    fontSize: 11.5,
    color: theme.colors.textSecondary,
  },
  linkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: theme.colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: theme.radius.full,
  },
  linkText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.primaryText,
  },
  notesPreview: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 8,
    lineHeight: 17,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 6,
  },
  modalContainer: {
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
    color: theme.colors.textSecondary,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  saveText: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.primaryText,
  },
  modalContent: {
    padding: 16,
    paddingBottom: 40,
  },
  modalLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 16,
    marginBottom: 8,
  },
  modalInput: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14.5,
    color: theme.colors.textPrimary,
  },
  suggestionsBox: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    marginTop: 6,
    overflow: 'hidden',
  },
  suggestionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  suggestionName: {
    fontSize: 13.5,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  suggestionMeta: {
    fontSize: 12,
    color: '#34D399',
  },
  rowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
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
    fontSize: 12.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  datesRow: {
    flexDirection: 'row',
    gap: 10,
  },
  dateBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 11,
    paddingVertical: 10,
  },
  dateBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  modalNotesInput: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 12,
    minHeight: 96,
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
