import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { usePrepTick } from '../context/PrepTickContext';
import { ResourceItem } from '../types/models';
import { theme } from '../theme/tokens';
import { ApplicationsView } from '../components/ApplicationsView';
import { GlossyBackground } from '../components/GlossyBackground';
import { EmptyState } from '../components/EmptyState';

type ToolsSegment = 'tools' | 'applications';

const CATEGORIES = [
  'All',
  'Pinned',
  'Startup & AI Discovery',
  'Coding practice',
  'AI and interview preparation',
  'Startup discovery',
  'Technology and startup news',
  'Development tools',
  'Productivity',
  'Job discovery',
];

function getInitials(name: string): string {
  const words = name.replace(/[^a-zA-Z0-9 ]/g, ' ').trim().split(/\s+/);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

const ResourceLogo: React.FC<{
  name: string;
  logoDomain: string;
  accentColor: string;
}> = ({ name, logoDomain, accentColor }) => {
  const [failed, setFailed] = useState(false);
  const faviconUrl = logoDomain
    ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(logoDomain)}&sz=128`
    : '';

  if (!faviconUrl || failed) {
    return (
      <View style={[styles.logoFallback, { backgroundColor: accentColor }]}>
        <Text style={styles.logoFallbackText}>{getInitials(name)}</Text>
      </View>
    );
  }

  return (
    <View style={styles.logoTile}>
      <Image
        source={{ uri: faviconUrl }}
        style={styles.logoImg}
        resizeMode="contain"
        onError={() => setFailed(true)}
      />
    </View>
  );
};

export const ToolsScreen: React.FC = () => {
  const {
    resources,
    applications,
    isRefreshing,
    refreshAll,
    toggleResourcePinned,
    saveResourceItem,
    removeResourceItem,
  } = usePrepTick();

  const [segment, setSegment] = useState<ToolsSegment>('tools');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [search, setSearch] = useState('');

  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<ResourceItem | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftCategory, setDraftCategory] = useState('Startup & AI Discovery');
  const [draftDesc, setDraftDesc] = useState('');
  const [draftUrl, setDraftUrl] = useState('');

  const pinnedCount = useMemo(
    () => resources.filter((r) => r.isPinned).length,
    [resources]
  );

  const filteredResources = useMemo(() => {
    const q = search.trim().toLowerCase();
    return resources.filter((item) => {
      if (selectedCategory === 'Pinned' && !item.isPinned) return false;
      if (
        selectedCategory !== 'All' &&
        selectedCategory !== 'Pinned' &&
        item.category !== selectedCategory
      ) {
        return false;
      }
      if (q) {
        const hay = `${item.name} ${item.description} ${item.category} ${item.logoDomain}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [resources, selectedCategory, search]);

  const openEditModal = (item: ResourceItem) => {
    setEditingItem(item);
    setDraftName(item.name);
    setDraftCategory(item.category);
    setDraftDesc(item.description);
    setDraftUrl(item.url);
    setModalVisible(true);
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setDraftName('');
    setDraftCategory(
      selectedCategory !== 'All' && selectedCategory !== 'Pinned'
        ? selectedCategory
        : 'Startup & AI Discovery'
    );
    setDraftDesc('');
    setDraftUrl('');
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!draftName.trim()) {
      Alert.alert('Name required', 'Enter a tool or resource name.');
      return;
    }
    await saveResourceItem({
      id: editingItem?.id,
      category: draftCategory,
      name: draftName,
      description: draftDesc,
      url: draftUrl,
    });
    setModalVisible(false);
  };

  const handleDelete = () => {
    if (!editingItem) return;
    Alert.alert('Delete Resource', `Remove "${editingItem.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await removeResourceItem(editingItem.id);
          setModalVisible(false);
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <GlossyBackground />
      <View style={styles.header}>
        <View style={{ flex: 1, paddingRight: 10 }}>
          <Text style={styles.screenTitle}>
            {segment === 'tools' ? 'Tools & Resources' : 'Application Tracker'}
          </Text>
          <Text style={styles.subtitle}>
            {segment === 'tools'
              ? `${filteredResources.length} tools · Unverified links open a search`
              : `${applications.length} tracked applications`}
          </Text>
        </View>
        {segment === 'tools' && (
          <TouchableOpacity style={styles.addBtn} onPress={openCreateModal}>
            <Ionicons name="add" size={18} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Add resource</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Tools & Resources | Application Tracker */}
      <View style={styles.segmentWrap}>
        <View style={styles.segmentBar}>
          <TouchableOpacity
            style={[styles.segmentBtn, segment === 'tools' && styles.segmentBtnActive]}
            onPress={() => setSegment('tools')}
          >
            <Text style={[styles.segmentText, segment === 'tools' && styles.segmentTextActive]}>
              Tools &amp; Resources
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segmentBtn, segment === 'applications' && styles.segmentBtnActive]}
            onPress={() => setSegment('applications')}
          >
            <Text
              style={[
                styles.segmentText,
                segment === 'applications' && styles.segmentTextActive,
              ]}
            >
              Applications ({applications.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {segment === 'applications' ? (
        <ApplicationsView />
      ) : (
        <>
          {/* Search */}
      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={theme.colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search LeetCode, Wellfound, Cursor, Notion..."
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

      {/* Category Filter Strip */}
      <View style={styles.filtersWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            const label = cat === 'Pinned' ? `Pinned (${pinnedCount})` : cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setSelectedCategory(cat)}
              >
                {cat === 'Pinned' && (
                  <Ionicons
                    name="star"
                    size={12}
                    color={active ? '#FFFFFF' : '#FBBF24'}
                  />
                )}
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filteredResources}
        keyExtractor={(item) => item.id}
        refreshing={isRefreshing}
        onRefresh={refreshAll}
        initialNumToRender={16}
        maxToRenderPerBatch={20}
        windowSize={7}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <TouchableOpacity
              style={styles.cardMain}
              onPress={() => {
                if (item.url) {
                  void Linking.openURL(item.url);
                } else {
                  openEditModal(item);
                }
              }}
              activeOpacity={0.75}
            >
              <ResourceLogo
                name={item.name}
                logoDomain={item.logoDomain}
                accentColor={item.accentColor}
              />

              <View style={styles.cardBody}>
                <View style={styles.titleRow}>
                  <Text style={styles.toolName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  {item.isUnverified && (
                    <View style={styles.unverifiedBadge}>
                      <Text style={styles.unverifiedText}>unverified</Text>
                    </View>
                  )}
                </View>

                <Text style={styles.toolDesc} numberOfLines={1}>
                  {item.description || item.category}
                </Text>
                <Text style={styles.toolCat} numberOfLines={1}>
                  {item.category}
                </Text>
              </View>
            </TouchableOpacity>

            <View style={styles.cardActions}>
              <TouchableOpacity
                onPress={() => toggleResourcePinned(item.id, !item.isPinned)}
                hitSlop={8}
                style={styles.iconBtn}
              >
                <Ionicons
                  name={item.isPinned ? 'star' : 'star-outline'}
                  size={18}
                  color={item.isPinned ? '#FBBF24' : theme.colors.textMuted}
                />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => openEditModal(item)}
                hitSlop={8}
                style={styles.iconBtn}
              >
                <Ionicons
                  name="create-outline"
                  size={17}
                  color={theme.colors.textSecondary}
                />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  if (item.url) void Linking.openURL(item.url);
                }}
                style={styles.openBtn}
              >
                <Ionicons
                  name="open-outline"
                  size={15}
                  color={theme.colors.primaryText}
                />
              </TouchableOpacity>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <EmptyState
            icon="compass-outline"
            title="No matching tools"
            subtitle="Try clearing your search or tap + Add resource to save a custom link."
          />
        }
      />

      {/* Add / Edit Resource Modal */}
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
              {editingItem ? 'Edit Resource' : 'Add Resource'}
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
            <Text style={styles.modalLabel}>Name</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. YC Companies Sheet, Striver A2Z"
              placeholderTextColor={theme.colors.textMuted}
              value={draftName}
              onChangeText={setDraftName}
              autoFocus={!editingItem}
            />

            <Text style={styles.modalLabel}>URL</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="https://..."
              placeholderTextColor={theme.colors.textMuted}
              value={draftUrl}
              onChangeText={setDraftUrl}
              autoCapitalize="none"
              keyboardType="url"
            />

            <Text style={styles.modalLabel}>Description</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Short note on what this tool is for..."
              placeholderTextColor={theme.colors.textMuted}
              value={draftDesc}
              onChangeText={setDraftDesc}
            />

            <Text style={styles.modalLabel}>Category</Text>
            <View style={styles.rowWrap}>
              {CATEGORIES.filter((c) => c !== 'All' && c !== 'Pinned').map((cat) => {
                const active = draftCategory === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setDraftCategory(cat)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {editingItem && (
              <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
                <Ionicons name="trash-outline" size={18} color={theme.colors.danger} />
                <Text style={styles.deleteBtnText}>Delete Resource</Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
        </>
      )}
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
    fontSize: 22,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: theme.radius.full,
  },
  addBtnText: {
    fontSize: 12.5,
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
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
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
  listContent: {
    padding: 16,
    paddingBottom: 28,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 12,
    marginBottom: 9,
    gap: 8,
  },
  cardMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  logoTile: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
  logoImg: {
    width: 26,
    height: 26,
  },
  logoFallback: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoFallbackText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  cardBody: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toolName: {
    flexShrink: 1,
    fontSize: 14.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  unverifiedBadge: {
    backgroundColor: '#451A03',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  unverifiedText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FBBF24',
  },
  toolDesc: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  toolCat: {
    fontSize: 11,
    color: theme.colors.primaryText,
    fontWeight: '600',
    marginTop: 2,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    padding: 4,
  },
  openBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: theme.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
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
  rowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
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
  segmentWrap: {
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  segmentBar: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 3,
  },
  segmentBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 9,
  },
  segmentBtnActive: {
    backgroundColor: theme.colors.primary,
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
});
