import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Linking,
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
import {
  ApplicationStatus,
  Company,
  CompanyPriority,
} from '../types/models';
import { theme } from '../theme/tokens';
import { CompanyLogo } from '../components/CompanyLogo';
import { GlossyBackground } from '../components/GlossyBackground';
import { EmptyState } from '../components/EmptyState';

type PriorityFilter = 'All' | CompanyPriority;
type TrackFilter = 'All' | 'Bookmarked' | 'Applied' | 'Not Applied';
type SortMode = 'priority' | 'package' | 'az';
type CompanySizeTier = 'Large Company' | 'Mid / Growing Startup' | 'Small Startup';
type SizeFilter = 'All' | CompanySizeTier;

const SIZE_TIERS: CompanySizeTier[] = [
  'Large Company',
  'Mid / Growing Startup',
  'Small Startup',
];

const SIZE_TIER_STYLE: Record<CompanySizeTier, { color: string; bg: string }> = {
  'Large Company': { color: '#38BDF8', bg: '#152530' },
  'Mid / Growing Startup': { color: '#EA8C3A', bg: '#2B1F16' },
  'Small Startup': { color: '#A78BFA', bg: '#221C35' },
};

function getCompanySizeTier(c: Company): CompanySizeTier {
  const t = c.companyType;
  if (
    t === 'Global product company' ||
    t === 'Large Indian company' ||
    t === 'IT services / consulting' ||
    t === 'BPO / operations' ||
    t === 'Quant / trading firm' ||
    t === 'Large Company'
  ) {
    return 'Large Company';
  }
  if (t === 'Founders, Inc. startup' || t === 'Small Startup') {
    return 'Small Startup';
  }
  if (t === 'Mid / Growing Startup') {
    return 'Mid / Growing Startup';
  }
  return c.ctcMaxLpa >= 10 ? 'Mid / Growing Startup' : 'Small Startup';
}

const COMPANY_TYPES = [
  'All',
  'Large Company',
  'Mid / Growing Startup',
  'Small Startup',
  'Global product company',
  'Indian startup / scale-up',
  'Quant / trading firm',
  'Large Indian company',
  'IT services / consulting',
  'BPO / operations',
  'Founders, Inc. startup',
];

const PRIORITY_STYLE: Record<CompanyPriority, { color: string; bg: string; rank: number }> = {
  High: { color: '#F87171', bg: '#450A0A', rank: 0 },
  Medium: { color: '#FBBF24', bg: '#451A03', rank: 1 },
  Low: { color: '#38BDF8', bg: '#0C4A6E', rank: 2 },
};

const APP_STATUSES: ApplicationStatus[] = [
  'Not Applied',
  'Applied',
  'Interview',
  'Offer',
  'Rejected',
];

const APP_STATUS_STYLE: Record<ApplicationStatus, { color: string; bg: string }> = {
  'Not Applied': { color: '#9EA3B0', bg: '#1F2029' },
  Applied: { color: '#FDBA74', bg: '#2B1F16' },
  Interview: { color: '#FBBF24', bg: '#2D1D0D' },
  Offer: { color: '#34D399', bg: '#12291C' },
  Rejected: { color: '#F87171', bg: '#2E1418' },
};

export const CareersScreen: React.FC = () => {
  const {
    companies,
    accentColor,
    isRefreshing,
    refreshAll,
    setCompanyPriority,
    toggleBookmarkCompany,
    setCompanyApplicationStatus,
    createCustomCompany,
    removeCompany,
  } = usePrepTick();

  const [search, setSearch] = useState('');
  const [sizeFilter, setSizeFilter] = useState<SizeFilter>('All');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('All');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [trackFilter, setTrackFilter] = useState<TrackFilter>('All');
  const [sortMode, setSortMode] = useState<SortMode>('priority');

  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [draftStatus, setDraftStatus] = useState<ApplicationStatus>('Not Applied');
  const [draftNotes, setDraftNotes] = useState('');

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('Mid / Growing Startup');
  const [newDomain, setNewDomain] = useState('');
  const [newCtc, setNewCtc] = useState('');
  const [newPriority, setNewPriority] = useState<CompanyPriority>('High');
  const [newUrl, setNewUrl] = useState('');

  const priorityCounts = useMemo(() => {
    let high = 0;
    let medium = 0;
    let low = 0;
    let applied = 0;
    const sizeCounts: Record<CompanySizeTier, number> = {
      'Large Company': 0,
      'Mid / Growing Startup': 0,
      'Small Startup': 0,
    };
    for (const c of companies) {
      if (c.priority === 'High') high += 1;
      else if (c.priority === 'Medium') medium += 1;
      else low += 1;
      if (c.applicationStatus !== 'Not Applied') applied += 1;
      sizeCounts[getCompanySizeTier(c)] += 1;
    }
    return { high, medium, low, applied, sizeCounts };
  }, [companies]);

  const filteredCompanies = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = companies.filter((c) => {
      if (sizeFilter !== 'All' && getCompanySizeTier(c) !== sizeFilter) return false;
      if (priorityFilter !== 'All' && c.priority !== priorityFilter) return false;
      if (typeFilter !== 'All' && c.companyType !== typeFilter) return false;
      if (trackFilter === 'Bookmarked' && !c.isBookmarked) return false;
      if (trackFilter === 'Applied' && c.applicationStatus === 'Not Applied') return false;
      if (trackFilter === 'Not Applied' && c.applicationStatus !== 'Not Applied') return false;
      if (q) {
        const tierLabel = getCompanySizeTier(c);
        const hay = `${c.name} ${tierLabel} ${c.companyType} ${c.domain} ${c.ctcLabel} ${c.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortMode === 'priority') {
      sorted.sort((a, b) => {
        const rDiff = PRIORITY_STYLE[a.priority].rank - PRIORITY_STYLE[b.priority].rank;
        if (rDiff !== 0) return rDiff;
        if (b.ctcMaxLpa !== a.ctcMaxLpa) return b.ctcMaxLpa - a.ctcMaxLpa;
        return a.sortOrder - b.sortOrder;
      });
    } else if (sortMode === 'package') {
      sorted.sort((a, b) => {
        if (b.ctcMaxLpa !== a.ctcMaxLpa) return b.ctcMaxLpa - a.ctcMaxLpa;
        return a.name.localeCompare(b.name);
      });
    } else {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    }

    return sorted;
  }, [companies, search, sizeFilter, priorityFilter, typeFilter, trackFilter, sortMode]);

  const openCompanyModal = (c: Company) => {
    setEditingCompany(c);
    setDraftStatus(c.applicationStatus);
    setDraftNotes(c.notes);
  };

  const handleSaveCompanyTrack = async () => {
    if (!editingCompany) return;
    await setCompanyApplicationStatus(editingCompany.id, draftStatus, draftNotes);
    setEditingCompany(null);
  };

  const handleAddCompany = async () => {
    if (!newName.trim()) {
      Alert.alert('Company name required', 'Enter the company name.');
      return;
    }
    await createCustomCompany({
      name: newName,
      companyType: newType,
      domain: newDomain,
      ctcLabel: newCtc,
      priority: newPriority,
      careersUrl: newUrl,
    });
    setAddModalOpen(false);
    setNewName('');
    setNewDomain('');
    setNewCtc('');
    setNewUrl('');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <GlossyBackground />
      <View style={styles.header}>
        <View>
          <Text style={styles.screenTitle}>Careers</Text>
          <Text style={styles.subtitle}>
            {filteredCompanies.length} of {companies.length} · {priorityCounts.high} High ·{' '}
            {priorityCounts.applied} Applied
          </Text>
        </View>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => setAddModalOpen(true)}
        >
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text style={styles.addBtnText}>Add</Text>
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={theme.colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search company, AI/ML, Fintech, ₹25 LPA..."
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

      {/* Size Tier + Priority + Tracking + Sort Filter Row */}
      <View style={styles.filtersWrap}>
        {/* Company Size Tier Strip: Large Company | Mid/Growing Startup | Small Startup */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.filterRow, { marginBottom: 8 }]}
        >
          <TouchableOpacity
            style={[
              styles.chip,
              sizeFilter === 'All' && { backgroundColor: accentColor, borderColor: accentColor },
            ]}
            onPress={() => setSizeFilter('All')}
          >
            <Text style={[styles.chipText, sizeFilter === 'All' && styles.chipTextActive]}>
              All ({companies.length})
            </Text>
          </TouchableOpacity>
          {SIZE_TIERS.map((tier) => {
            const active = sizeFilter === tier;
            const ts = SIZE_TIER_STYLE[tier];
            return (
              <TouchableOpacity
                key={tier}
                style={[
                  styles.chip,
                  active && { backgroundColor: ts.bg, borderColor: ts.color },
                ]}
                onPress={() => setSizeFilter(tier)}
              >
                <Text
                  style={[
                    styles.chipText,
                    active && { color: ts.color, fontWeight: '700' },
                  ]}
                >
                  {tier} ({priorityCounts.sizeCounts[tier]})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {(['All', 'High', 'Medium', 'Low'] as PriorityFilter[]).map((p) => {
            const active = priorityFilter === p;
            const ps = p !== 'All' ? PRIORITY_STYLE[p] : null;
            return (
              <TouchableOpacity
                key={`pf_${p}`}
                style={[
                  styles.chip,
                  active &&
                    (ps
                      ? { backgroundColor: ps.bg, borderColor: ps.color }
                      : styles.chipActive),
                ]}
                onPress={() => setPriorityFilter(p)}
              >
                <Text
                  style={[
                    styles.chipText,
                    active && (ps ? { color: ps.color, fontWeight: '700' } : styles.chipTextActive),
                  ]}
                >
                  {p === 'All' ? 'All Priorities' : p}
                </Text>
              </TouchableOpacity>
            );
          })}

          <View style={styles.divider} />

          {(['All', 'Bookmarked', 'Applied', 'Not Applied'] as TrackFilter[]).map((tf) => {
            if (tf === 'All') return null;
            const active = trackFilter === tf;
            return (
              <TouchableOpacity
                key={`tf_${tf}`}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setTrackFilter(active ? 'All' : tf)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {tf}
                </Text>
              </TouchableOpacity>
            );
          })}

          <View style={styles.divider} />

          {(
            [
              { key: 'priority', label: 'Sort: Priority' },
              { key: 'package', label: 'Sort: CTC ↓' },
              { key: 'az', label: 'Sort: A–Z' },
            ] as Array<{ key: SortMode; label: string }>
          ).map((s) => {
            const active = sortMode === s.key;
            return (
              <TouchableOpacity
                key={s.key}
                style={[styles.chip, active && styles.sortChipActive]}
                onPress={() => setSortMode(s.key)}
              >
                <Text
                  style={[
                    styles.chipText,
                    active && { color: theme.colors.primaryText, fontWeight: '700' },
                  ]}
                >
                  {s.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Company Type Strip */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.filterRow, { marginTop: 8 }]}
        >
          {COMPANY_TYPES.map((ct) => {
            const active = typeFilter === ct;
            return (
              <TouchableOpacity
                key={ct}
                style={[styles.typeChip, active && styles.typeChipActive]}
                onPress={() => setTypeFilter(ct)}
              >
                <Text
                  style={[
                    styles.typeChipText,
                    active && { color: theme.colors.primaryText, fontWeight: '700' },
                  ]}
                >
                  {ct === 'All' ? 'All Types' : ct}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filteredCompanies}
        keyExtractor={(item) => item.id}
        refreshing={isRefreshing}
        onRefresh={refreshAll}
        initialNumToRender={16}
        maxToRenderPerBatch={20}
        windowSize={7}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => {
          const stMeta = APP_STATUS_STYLE[item.applicationStatus];
          const sizeTier = getCompanySizeTier(item);
          const sizeStyle = SIZE_TIER_STYLE[sizeTier];
          return (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <CompanyLogo name={item.name} careersUrl={item.careersUrl} size={40} />
                <TouchableOpacity
                  style={{ flex: 1 }}
                  onPress={() => openCompanyModal(item)}
                  activeOpacity={0.75}
                >
                  <View style={styles.nameTierRow}>
                    <Text style={styles.companyName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <View style={[styles.sizePill, { backgroundColor: sizeStyle.bg }]}>
                      <Text style={[styles.sizePillText, { color: sizeStyle.color }]}>
                        {sizeTier}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.companyMeta} numberOfLines={2}>
                    {item.companyType}
                    {item.domain ? ` · ${item.domain}` : ''}
                  </Text>
                </TouchableOpacity>

                <View style={styles.ctcBadge}>
                  <Text style={styles.ctcText}>{item.ctcLabel}</Text>
                </View>
              </View>

              {/* 1-tap Priority Switcher + Actions */}
              <View style={styles.cardBottom}>
                <View style={styles.prioGroup}>
                  {(['High', 'Medium', 'Low'] as CompanyPriority[]).map((p) => {
                    const active = item.priority === p;
                    const ps = PRIORITY_STYLE[p];
                    return (
                      <TouchableOpacity
                        key={p}
                        style={[
                          styles.prioBtn,
                          active && { backgroundColor: ps.bg, borderColor: ps.color },
                        ]}
                        onPress={() => setCompanyPriority(item.id, p)}
                      >
                        <Text
                          style={[
                            styles.prioText,
                            active && { color: ps.color, fontWeight: '700' },
                          ]}
                        >
                          {p === 'Medium' ? 'Med' : p}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={styles.actionsRight}>
                  <TouchableOpacity
                    style={[styles.statusPill, { backgroundColor: stMeta.bg }]}
                    onPress={() => openCompanyModal(item)}
                  >
                    <Text style={[styles.statusText, { color: stMeta.color }]}>
                      {item.applicationStatus}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => toggleBookmarkCompany(item.id, !item.isBookmarked)}
                    hitSlop={8}
                    style={styles.iconBtn}
                  >
                    <Ionicons
                      name={item.isBookmarked ? 'bookmark' : 'bookmark-outline'}
                      size={18}
                      color={item.isBookmarked ? '#FBBF24' : theme.colors.textMuted}
                    />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.linkBtn}
                    onPress={() => Linking.openURL(item.careersUrl)}
                  >
                    <Text style={styles.linkBtnText}>{item.linkType}</Text>
                    <Ionicons name="open-outline" size={13} color={theme.colors.primaryText} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="briefcase-outline"
            title="No matching companies"
            subtitle="Try clearing your search or priority/type filters."
          />
        }
      />

      {/* Track / Edit Status & Notes Modal */}
      <Modal
        visible={Boolean(editingCompany)}
        animationType="fade"
        transparent
        onRequestClose={() => setEditingCompany(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{editingCompany?.name}</Text>
            <Text style={styles.modalSub}>
              {editingCompany?.companyType} · {editingCompany?.ctcLabel}
            </Text>

            <Text style={styles.modalLabel}>Application Status</Text>
            <View style={styles.modalWrap}>
              {APP_STATUSES.map((st) => {
                const active = draftStatus === st;
                const sm = APP_STATUS_STYLE[st];
                return (
                  <TouchableOpacity
                    key={st}
                    style={[
                      styles.chip,
                      active && { backgroundColor: sm.bg, borderColor: sm.color },
                    ]}
                    onPress={() => setDraftStatus(st)}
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

            <Text style={styles.modalLabel}>Notes / Referral / Interview Round</Text>
            <TextInput
              style={styles.modalNotesInput}
              placeholder="Applied via referral, OA date, role link..."
              placeholderTextColor={theme.colors.textMuted}
              value={draftNotes}
              onChangeText={setDraftNotes}
              multiline
            />

            <View style={styles.modalFooter}>
              <TouchableOpacity
                onPress={() => {
                  if (!editingCompany) return;
                  Alert.alert('Remove Company', `Remove "${editingCompany.name}"?`, [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Delete',
                      style: 'destructive',
                      onPress: async () => {
                        await removeCompany(editingCompany.id);
                        setEditingCompany(null);
                      },
                    },
                  ]);
                }}
              >
                <Text style={styles.deleteText}>Delete</Text>
              </TouchableOpacity>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setEditingCompany(null)}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleSaveCompanyTrack}>
                  <Text style={styles.saveBtnText}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Add Custom Company Modal */}
      <Modal
        visible={addModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setAddModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add Company</Text>

            <TextInput
              style={styles.modalInput}
              placeholder="Company name (e.g. Linear, Razorpay)"
              placeholderTextColor={theme.colors.textMuted}
              value={newName}
              onChangeText={setNewName}
              autoFocus
            />
            <TextInput
              style={[styles.modalInput, { marginTop: 10 }]}
              placeholder="Domain (e.g. SaaS, AI / ML, Fintech)"
              placeholderTextColor={theme.colors.textMuted}
              value={newDomain}
              onChangeText={setNewDomain}
            />
            <TextInput
              style={[styles.modalInput, { marginTop: 10 }]}
              placeholder="Package estimate (e.g. ₹18–25 LPA)"
              placeholderTextColor={theme.colors.textMuted}
              value={newCtc}
              onChangeText={setNewCtc}
            />
            <TextInput
              style={[styles.modalInput, { marginTop: 10 }]}
              placeholder="Careers URL (optional — defaults to Google search)"
              placeholderTextColor={theme.colors.textMuted}
              value={newUrl}
              onChangeText={setNewUrl}
              autoCapitalize="none"
            />

            <Text style={styles.modalLabel}>Priority</Text>
            <View style={styles.modalWrap}>
              {(['High', 'Medium', 'Low'] as CompanyPriority[]).map((p) => {
                const active = newPriority === p;
                const ps = PRIORITY_STYLE[p];
                return (
                  <TouchableOpacity
                    key={p}
                    style={[
                      styles.chip,
                      active && { backgroundColor: ps.bg, borderColor: ps.color },
                    ]}
                    onPress={() => setNewPriority(p)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && { color: ps.color, fontWeight: '700' },
                      ]}
                    >
                      {p}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.modalLabel}>Type</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {COMPANY_TYPES.filter((t) => t !== 'All').map((ct) => {
                const active = newType === ct;
                return (
                  <TouchableOpacity
                    key={ct}
                    style={[styles.chip, { marginRight: 6 }, active && styles.chipActive]}
                    onPress={() => setNewType(ct)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {ct}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={styles.modalFooter}>
              <View />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setAddModalOpen(false)}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleAddCompany}>
                  <Text style={styles.saveBtnText}>Add</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  subtitle: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: theme.radius.full,
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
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
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: theme.colors.textPrimary,
    padding: 0,
  },
  filtersWrap: {
    marginTop: 10,
    marginBottom: 6,
  },
  filterRow: {
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 7,
  },
  chip: {
    paddingHorizontal: 11,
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
  sortChipActive: {
    backgroundColor: theme.colors.primarySoft,
    borderColor: theme.colors.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  divider: {
    width: 1,
    height: 16,
    backgroundColor: theme.colors.border,
  },
  typeChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  typeChipActive: {
    backgroundColor: theme.colors.primarySoft,
    borderColor: theme.colors.primary,
  },
  typeChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
  listContent: {
    padding: 16,
    paddingBottom: 28,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 13,
    marginBottom: 10,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  nameTierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  sizePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: theme.radius.full,
  },
  sizePillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  companyName: {
    fontSize: 15.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  companyMeta: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
    lineHeight: 16,
  },
  ctcBadge: {
    backgroundColor: theme.colors.surfaceAlt,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: theme.radius.sm,
  },
  ctcText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#34D399',
  },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 11,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    gap: 8,
  },
  prioGroup: {
    flexDirection: 'row',
    gap: 4,
  },
  prioBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  prioText: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
  actionsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: theme.radius.full,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  iconBtn: {
    paddingHorizontal: 2,
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: theme.colors.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: theme.radius.sm,
  },
  linkBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.primaryText,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 18,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  modalSub: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  modalLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    marginTop: 14,
    marginBottom: 8,
  },
  modalWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  modalInput: {
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: theme.colors.textPrimary,
    marginTop: 10,
  },
  modalNotesInput: {
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    minHeight: 74,
    textAlignVertical: 'top',
    fontSize: 13.5,
    color: theme.colors.textPrimary,
  },
  modalFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
  },
  deleteText: {
    color: theme.colors.danger,
    fontWeight: '700',
    fontSize: 14,
  },
  cancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  cancelText: {
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  saveBtn: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: theme.radius.sm,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
