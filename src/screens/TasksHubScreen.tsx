import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { usePrepTick } from '../context/PrepTickContext';
import { getContrastTextColor, theme } from '../theme/tokens';
import { HabitsView } from '../components/HabitsView';
import { TodayTasksView } from '../components/TodayTasksView';
import { SettingsModal } from '../components/SettingsModal';
import { BeeMascot } from '../components/BeeMascot';
import { GlossyBackground } from '../components/GlossyBackground';
import { RootTabParamList } from '../navigation/RootNavigator';

type HubSection = 'today' | 'habits';

export const TasksHubScreen: React.FC = () => {
  const { prepSeasonYear, prepDoneDates, accentColor, authUser } =
    usePrepTick();
  const route = useRoute<RouteProp<RootTabParamList, 'Tasks'>>();
  const [section, setSection] = useState<HubSection>(
    route.params?.initialSection ?? 'today'
  );
  const [settingsOpen, setSettingsOpen] = useState(false);

  const seasonStart = `${prepSeasonYear}-02-01`;
  const seasonEnd = `${prepSeasonYear}-07-31`;
  const seasonDoneCount = prepDoneDates.filter(
    (d) => d >= seasonStart && d <= seasonEnd
  ).length;
  const activeTabTextColor = getContrastTextColor(accentColor);

  useEffect(() => {
    if (route.params?.initialSection) {
      setSection(route.params.initialSection);
    }
  }, [route.params?.initialSection, route.params?.nonce]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <GlossyBackground />
      <View style={styles.topBar}>
        <View style={styles.brandLeft}>
          <BeeMascot size={36} />
          {authUser?.avatarUrl && (
            <Image source={{ uri: authUser.avatarUrl }} style={styles.avatarImg} />
          )}
          <View>
            <Text style={styles.brandTitle}>
              {authUser?.name && authUser.name !== 'Student'
                ? `Hi, ${authUser.name.split(' ')[0]}`
                : 'PrepTick Home'}
            </Text>
            <Text style={styles.brandSub}>{seasonDoneCount} prep days</Text>
          </View>
        </View>
        <TouchableOpacity
          style={styles.settingsBtn}
          onPress={() => setSettingsOpen(true)}
          accessibilityLabel="Open settings"
          hitSlop={8}
        >
          <Ionicons name="settings-outline" size={20} color={theme.colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <View style={styles.segmentWrap}>
        <View style={styles.segmentBar}>
          {(
            [
              { key: 'today', label: "Today's tasks" },
              { key: 'habits', label: 'Habits' },
            ] as Array<{ key: HubSection; label: string }>
          ).map((item) => {
            const active = section === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                style={[styles.segmentBtn, active && { backgroundColor: accentColor }]}
                onPress={() => setSection(item.key)}
              >
                <Text
                  style={[
                    styles.segmentText,
                    active && { color: activeTabTextColor, fontWeight: '700' },
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={styles.body}>
        {section === 'today' ? <TodayTasksView /> : <HabitsView />}
      </View>

      <SettingsModal visible={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 6,
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarImg: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  avatarFallback: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 15,
    fontWeight: '800',
  },
  brandTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    letterSpacing: -0.3,
  },
  brandSub: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  settingsBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentWrap: {
    paddingHorizontal: 16,
    paddingTop: 2,
    paddingBottom: 4,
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
    paddingHorizontal: 2,
    borderRadius: 9,
  },
  segmentBtnActive: {
    backgroundColor: theme.colors.primary,
  },
  segmentText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  body: {
    flex: 1,
  },
});
