import React, { useMemo, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { usePrepTick } from '../context/PrepTickContext';
import { TaskList, TaskWithRelations } from '../types/models';
import { theme } from '../theme/tokens';
import { ListEditorModal } from '../components/ListEditorModal';
import { TaskEditorModal } from '../components/TaskEditorModal';
import { TaskCard } from '../components/TaskCard';
import { EmptyState } from '../components/EmptyState';

export const ListsScreen: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { lists, tasks, isRefreshing, refreshAll, toggleTask, toggleSubtask } = usePrepTick();

  const [activeListId, setActiveListId] = useState<string | null>(null);
  const [listModalVisible, setListModalVisible] = useState(false);
  const [editingList, setEditingList] = useState<TaskList | null>(null);

  const [taskEditorVisible, setTaskEditorVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskWithRelations | null>(null);

  const activeList = useMemo(
    () => lists.find((l) => l.id === activeListId) ?? null,
    [lists, activeListId]
  );

  const activeListTasks = useMemo(() => {
    if (!activeListId) return [];
    return tasks.filter((t) => t.listId === activeListId);
  }, [tasks, activeListId]);

  if (activeList) {
    return (
      <SafeAreaView style={styles.safe} edges={embedded ? [] : ['top']}>
        <View style={styles.detailHeader}>
          <TouchableOpacity
            onPress={() => setActiveListId(null)}
            style={styles.backBtn}
            hitSlop={8}
          >
            <Ionicons name="arrow-back" size={22} color={theme.colors.textPrimary} />
          </TouchableOpacity>
          <View style={[styles.detailIcon, { backgroundColor: activeList.color }]}>
            <Ionicons
              name={(activeList.icon as keyof typeof Ionicons.glyphMap) || 'list-outline'}
              size={18}
              color="#FFFFFF"
            />
          </View>
          <Text style={styles.detailTitle} numberOfLines={1}>
            {activeList.name}
          </Text>
          <TouchableOpacity
            onPress={() => {
              setEditingList(activeList);
              setListModalVisible(true);
            }}
            hitSlop={8}
          >
            <Ionicons name="create-outline" size={21} color={theme.colors.textSecondary} />
          </TouchableOpacity>
        </View>

        <FlatList
          data={activeListTasks}
          keyExtractor={(item) => item.id}
          refreshing={isRefreshing}
          onRefresh={refreshAll}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <TaskCard
              task={item}
              onPress={(t) => {
                setEditingTask(t);
                setTaskEditorVisible(true);
              }}
              onToggleComplete={toggleTask}
              onToggleSubtask={toggleSubtask}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon="folder-open-outline"
              title={`No tasks in ${activeList.name}`}
              subtitle="Tap + to add a task directly to this list."
            />
          }
        />

        <TouchableOpacity
          style={[styles.fab, { backgroundColor: activeList.color }]}
          onPress={() => {
            setEditingTask(null);
            setTaskEditorVisible(true);
          }}
        >
          <Ionicons name="add" size={28} color="#FFFFFF" />
        </TouchableOpacity>

        <TaskEditorModal
          visible={taskEditorVisible}
          task={editingTask}
          defaultListId={activeList.id}
          onClose={() => setTaskEditorVisible(false)}
        />

        <ListEditorModal
          visible={listModalVisible}
          list={editingList}
          onClose={() => setListModalVisible(false)}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={embedded ? [] : ['top']}>
      <View style={styles.header}>
        <Text style={styles.screenTitle}>Lists</Text>
        <TouchableOpacity
          style={styles.newListBtn}
          onPress={() => {
            setEditingList(null);
            setListModalVisible(true);
          }}
        >
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text style={styles.newListBtnText}>New List</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={lists}
        keyExtractor={(item) => item.id}
        refreshing={isRefreshing}
        onRefresh={refreshAll}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.listCard}
            onPress={() => setActiveListId(item.id)}
            activeOpacity={0.75}
          >
            <View style={[styles.iconBox, { backgroundColor: item.color }]}>
              <Ionicons
                name={(item.icon as keyof typeof Ionicons.glyphMap) || 'list-outline'}
                size={20}
                color="#FFFFFF"
              />
            </View>
            <View style={styles.listInfo}>
              <Text style={styles.listName}>{item.name}</Text>
              <Text style={styles.listSub}>
                {item.pendingCount ?? 0} pending {(item.pendingCount ?? 0) === 1 ? 'task' : 'tasks'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                setEditingList(item);
                setListModalVisible(true);
              }}
              style={styles.editIconBtn}
              hitSlop={8}
            >
              <Ionicons name="ellipsis-horizontal" size={18} color={theme.colors.textMuted} />
            </TouchableOpacity>
            <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
          </TouchableOpacity>
        )}
      />

      <ListEditorModal
        visible={listModalVisible}
        list={editingList}
        onClose={() => setListModalVisible(false)}
      />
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
  newListBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: theme.radius.full,
  },
  newListBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  listContent: {
    padding: 16,
    paddingBottom: 96,
  },
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  listInfo: {
    flex: 1,
  },
  listName: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  listSub: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  editIconBtn: {
    padding: 6,
    marginRight: 4,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    gap: 10,
  },
  backBtn: {
    paddingRight: 4,
  },
  detailIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 6,
  },
});
