import React from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getContrastTextColor, theme } from '../theme/tokens';

export interface FilterChipOption {
  key: string;
  label: string;
  active: boolean;
  onPress: () => void;
}

export const CompactProgressCard: React.FC<{
  label: string;
  done: number;
  total: number;
  accentColor?: string;
}> = ({ label, done, total, accentColor = theme.colors.primary }) => {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <View style={styles.progressCard}>
      <View style={styles.progressHeader}>
        <Text style={styles.progressLabel}>{label}</Text>
        <Text style={styles.progressCount}>
          {done}/{total} ({pct}%)
        </Text>
      </View>
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: `${pct}%`, backgroundColor: accentColor },
          ]}
        />
      </View>
    </View>
  );
};

export const UnifiedFilterHeader: React.FC<{
  search: string;
  onChangeSearch: (v: string) => void;
  placeholder: string;
  chips: FilterChipOption[];
  extraFilterCount: number;
  onOpenFilters: () => void;
  accentColor?: string;
  trailingAction?: { label: string; onPress: () => void };
}> = ({
  search,
  onChangeSearch,
  placeholder,
  chips,
  extraFilterCount,
  onOpenFilters,
  accentColor = theme.colors.primary,
  trailingAction,
}) => {
  const activeText = getContrastTextColor(accentColor);
  return (
    <View style={styles.controlsWrap}>
      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={theme.colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder={placeholder}
          placeholderTextColor={theme.colors.textMuted}
          value={search}
          onChangeText={onChangeSearch}
          returnKeyType="search"
        />
        {search.length > 0 && (
          <TouchableOpacity
            onPress={() => onChangeSearch('')}
            style={styles.clearHit}
            accessibilityLabel="Clear search"
          >
            <Ionicons name="close-circle" size={18} color={theme.colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
      >
        {chips.map((c) => (
          <TouchableOpacity
            key={c.key}
            style={[
              styles.chip,
              c.active && { backgroundColor: accentColor, borderColor: accentColor },
            ]}
            onPress={c.onPress}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.chipText,
                c.active && { color: activeText, fontWeight: '700' },
              ]}
            >
              {c.label}
            </Text>
          </TouchableOpacity>
        ))}

        <TouchableOpacity
          style={[
            styles.chip,
            styles.filterTrigger,
            extraFilterCount > 0 && {
              backgroundColor: accentColor,
              borderColor: accentColor,
            },
          ]}
          onPress={onOpenFilters}
          activeOpacity={0.8}
        >
          <Ionicons
            name="options-outline"
            size={14}
            color={extraFilterCount > 0 ? activeText : theme.colors.textPrimary}
          />
          <Text
            style={[
              styles.chipText,
              extraFilterCount > 0 && { color: activeText, fontWeight: '700' },
            ]}
          >
            Filters{extraFilterCount > 0 ? ` (${extraFilterCount})` : ''}
          </Text>
        </TouchableOpacity>

        {trailingAction && (
          <TouchableOpacity
            style={styles.chip}
            onPress={trailingAction.onPress}
            activeOpacity={0.8}
          >
            <Ionicons name="open-outline" size={13} color={accentColor} />
            <Text style={[styles.chipText, { color: accentColor }]}>
              {trailingAction.label}
            </Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
};

export interface DenseCheckRowProps {
  title: string;
  meta: string;
  notes?: string;
  done: boolean;
  inProgress?: boolean;
  revisit: boolean;
  hasUrl?: boolean;
  accentColor?: string;
  onToggleDone: () => void;
  onPressBody: () => void;
  onToggleRevisit: () => void;
  onOpenUrl?: () => void;
}

export const DenseCheckRow: React.FC<DenseCheckRowProps> = React.memo(
  ({
    title,
    meta,
    notes,
    done,
    inProgress,
    revisit,
    hasUrl,
    accentColor = theme.colors.primary,
    onToggleDone,
    onPressBody,
    onToggleRevisit,
    onOpenUrl,
  }) => {
    return (
      <View style={[styles.rowCard, done && styles.rowCardDone]}>
        <TouchableOpacity
          onPress={onToggleDone}
          style={styles.touchTarget48}
          accessibilityLabel={done ? 'Mark incomplete' : 'Mark complete'}
          activeOpacity={0.75}
        >
          <View
            style={[
              styles.checkbox,
              { borderColor: accentColor },
              inProgress && !done && styles.checkboxInProgress,
              done && styles.checkboxDone,
            ]}
          >
            {done && (
              <Ionicons name="checkmark" size={14} color={theme.colors.onAccent} />
            )}
            {!done && inProgress && <View style={styles.inProgressDot} />}
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.rowBody}
          onPress={onPressBody}
          activeOpacity={0.75}
        >
          <Text
            style={[styles.rowTitle, done && styles.rowTitleDone]}
            numberOfLines={2}
          >
            {title}
          </Text>
          <Text style={styles.rowMeta} numberOfLines={1}>
            {meta}
            {notes && notes.trim().length > 0 ? ` · Note` : ''}
          </Text>
        </TouchableOpacity>

        <View style={styles.rowActions}>
          <TouchableOpacity
            onPress={onToggleRevisit}
            style={styles.touchTarget48}
            accessibilityLabel="Toggle revisit bookmark"
            activeOpacity={0.75}
          >
            <Ionicons
              name={revisit ? 'bookmark' : 'bookmark-outline'}
              size={18}
              color={revisit ? theme.colors.primary : theme.colors.textSecondary}
            />
          </TouchableOpacity>

          {hasUrl && onOpenUrl && (
            <TouchableOpacity
              onPress={onOpenUrl}
              style={styles.touchTarget48}
              accessibilityLabel="Open link"
              activeOpacity={0.75}
            >
              <Ionicons name="open-outline" size={17} color={accentColor} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  }
);

export const FilterBottomSheet: React.FC<{
  visible: boolean;
  title: string;
  onClose: () => void;
  onClear: () => void;
  accentColor?: string;
  children: React.ReactNode;
}> = ({
  visible,
  title,
  onClose,
  onClear,
  accentColor = theme.colors.primary,
  children,
}) => {
  const applyText = getContrastTextColor(accentColor);
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.sheetBackdrop}>
        <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={onClose} />
        <View style={styles.sheetPanel}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{title}</Text>
            <TouchableOpacity
              onPress={onClose}
              style={styles.touchTarget48}
              accessibilityLabel="Close filters"
            >
              <Ionicons name="close" size={22} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.sheetScroll} showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>

          <View style={styles.sheetFooter}>
            <TouchableOpacity style={styles.clearBtn} onPress={onClear}>
              <Text style={styles.clearBtnText}>Clear</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.applyBtn, { backgroundColor: accentColor }]}
              onPress={onClose}
            >
              <Text style={[styles.applyBtnText, { color: applyText }]}>Apply</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  progressCard: {
    marginHorizontal: theme.spacing.lg,
    marginBottom: theme.spacing.sm,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  progressLabel: {
    fontSize: theme.typography.body,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  progressCount: {
    fontSize: theme.typography.meta,
    fontWeight: '700',
    color: theme.colors.done,
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.surfaceAlt,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  controlsWrap: {
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginHorizontal: theme.spacing.lg,
    paddingLeft: theme.spacing.md,
    paddingRight: theme.spacing.xs,
    minHeight: 48,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  searchInput: {
    flex: 1,
    fontSize: theme.typography.body,
    color: theme.colors.textPrimary,
    paddingVertical: 10,
  },
  clearHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: {
    paddingHorizontal: theme.spacing.lg,
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surfaceAlt,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  filterTrigger: {
    backgroundColor: theme.colors.surface,
  },
  chipText: {
    fontSize: theme.typography.meta,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    paddingVertical: 4,
    paddingHorizontal: 4,
    marginBottom: theme.spacing.sm,
  },
  rowCardDone: {
    opacity: 0.72,
  },
  touchTarget48: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxInProgress: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primary,
  },
  checkboxDone: {
    borderColor: theme.colors.success,
    backgroundColor: theme.colors.success,
  },
  inProgressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.onAccent,
  },
  rowBody: {
    flex: 1,
    paddingVertical: 6,
    paddingRight: 4,
  },
  rowTitle: {
    fontSize: theme.typography.item,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    lineHeight: 21,
  },
  rowTitleDone: {
    textDecorationLine: 'line-through',
    color: theme.colors.textSecondary,
  },
  rowMeta: {
    fontSize: theme.typography.meta,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  sheetPanel: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.radius.lg,
    borderTopRightRadius: theme.radius.lg,
    borderTopWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.xl,
    maxHeight: '78%',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    paddingVertical: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  sheetTitle: {
    fontSize: theme.typography.item,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  sheetScroll: {
    maxHeight: 380,
  },
  sheetFooter: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.lg,
  },
  clearBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surfaceAlt,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtnText: {
    fontSize: theme.typography.body,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  applyBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: theme.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnText: {
    fontSize: theme.typography.body,
    fontWeight: '700',
  },
});
