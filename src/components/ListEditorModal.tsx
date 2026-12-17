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
import { Ionicons } from '@expo/vector-icons';
import { TaskList } from '../types/models';
import { LIST_COLOR_PALETTE, LIST_ICON_OPTIONS, theme } from '../theme/tokens';
import { usePrepTick } from '../context/PrepTickContext';

interface ListEditorModalProps {
  visible: boolean;
  list: TaskList | null;
  onClose: () => void;
}

export const ListEditorModal: React.FC<ListEditorModalProps> = ({
  visible,
  list,
  onClose,
}) => {
  const { addList, editList, removeList } = usePrepTick();
  const [name, setName] = useState('');
  const [color, setColor] = useState(LIST_COLOR_PALETTE[0]);
  const [icon, setIcon] = useState(LIST_ICON_OPTIONS[0]);

  useEffect(() => {
    if (!visible) return;
    if (list) {
      setName(list.name);
      setColor(list.color);
      setIcon(list.icon);
    } else {
      setName('');
      setColor(LIST_COLOR_PALETTE[0]);
      setIcon(LIST_ICON_OPTIONS[0]);
    }
  }, [visible, list]);

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('List name required', 'Enter a name for this list.');
      return;
    }
    if (list) {
      await editList(list.id, { name, color, icon });
    } else {
      await addList({ name, color, icon });
    }
    onClose();
  };

  const handleDelete = () => {
    if (!list || list.isDefault) return;
    Alert.alert(
      'Delete List',
      `Delete "${list.name}" and all its tasks?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await removeList(list.id);
            onClose();
          },
        },
      ]
    );
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>{list ? 'Edit List' : 'New List'}</Text>

          <TextInput
            style={styles.input}
            placeholder="e.g. System Design, Mock Interviews"
            placeholderTextColor={theme.colors.textMuted}
            value={name}
            onChangeText={setName}
            autoFocus
          />

          <Text style={styles.label}>Color</Text>
          <View style={styles.paletteRow}>
            {LIST_COLOR_PALETTE.map((c) => (
              <TouchableOpacity
                key={c}
                style={[
                  styles.colorDot,
                  { backgroundColor: c },
                  color === c && styles.colorDotSelected,
                ]}
                onPress={() => setColor(c)}
              />
            ))}
          </View>

          <Text style={styles.label}>Icon</Text>
          <View style={styles.paletteRow}>
            {LIST_ICON_OPTIONS.map((ic) => {
              const active = icon === ic;
              return (
                <TouchableOpacity
                  key={ic}
                  style={[
                    styles.iconBtn,
                    active && { backgroundColor: color, borderColor: color },
                  ]}
                  onPress={() => setIcon(ic)}
                >
                  <Ionicons
                    name={ic as keyof typeof Ionicons.glyphMap}
                    size={18}
                    color={active ? '#FFFFFF' : theme.colors.textSecondary}
                  />
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.actions}>
            {list && !list.isDefault ? (
              <TouchableOpacity onPress={handleDelete} style={styles.deleteBtn}>
                <Text style={styles.deleteText}>Delete</Text>
              </TouchableOpacity>
            ) : (
              <View />
            )}

            <View style={styles.rightActions}>
              <TouchableOpacity onPress={onClose} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleSave} style={[styles.saveBtn, { backgroundColor: color }]}>
                <Text style={styles.saveText}>Save</Text>
              </TouchableOpacity>
            </View>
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
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginBottom: 14,
  },
  input: {
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: theme.colors.textPrimary,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    marginTop: 16,
    marginBottom: 8,
  },
  paletteRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  colorDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  colorDotSelected: {
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 22,
  },
  rightActions: {
    flexDirection: 'row',
    gap: 10,
  },
  deleteBtn: {
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  deleteText: {
    color: theme.colors.danger,
    fontWeight: '700',
  },
  cancelBtn: {
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  cancelText: {
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  saveBtn: {
    paddingVertical: 9,
    paddingHorizontal: 18,
    borderRadius: theme.radius.sm,
  },
  saveText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
