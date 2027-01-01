import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { usePrepTick } from '../context/PrepTickContext';
import { getContrastTextColor, theme } from '../theme/tokens';
import { RootTabParamList } from '../navigation/RootNavigator';
import { AptitudeView } from '../components/AptitudeView';
import { DsaSheetView } from '../components/DsaSheetView';
import { ResumePrepView } from '../components/ResumePrepView';
import { TcsQuestionsView } from '../components/TcsQuestionsView';
import { GlossyBackground } from '../components/GlossyBackground';
import { StatsScreen } from './StatsScreen';

type PlacementSegment = 'aptitude' | 'dsa_sheet' | 'tcs_questions' | 'resume';

export const MockReviseScreen: React.FC = () => {
  const { placementQuestions, aptitudeTopics, resumeQuestions, tcsQuestions, accentColor } =
    usePrepTick();
  const route = useRoute<RouteProp<RootTabParamList, 'Revise'>>();

  const [segment, setSegment] = useState<PlacementSegment>(
    route.params?.initialSegment ?? 'aptitude'
  );
  const [statsOpen, setStatsOpen] = useState(false);

  useEffect(() => {
    if (route.params?.initialSegment) {
      setSegment(route.params.initialSegment);
    }
  }, [route.params?.initialSegment, route.params?.nonce]);

  const summaryLine = useMemo(() => {
    const aptDone = aptitudeTopics.filter((a) => a.status === 'Completed').length;
    const dsaList = placementQuestions.filter((q) => q.topic === 'DSA');
    const dsaSolved = dsaList.filter((q) => q.status === 'Solved').length;
    const tcsDone = tcsQuestions.filter((t) => t.isCompleted).length;
    const resumeReady = resumeQuestions.filter((r) => r.isPrepared).length;
    return `${aptDone}/${aptitudeTopics.length} Apt · ${dsaSolved}/${dsaList.length} DSA · ${tcsDone}/${tcsQuestions.length} TCS · ${resumeReady}/${resumeQuestions.length} Res`;
  }, [aptitudeTopics, placementQuestions, tcsQuestions, resumeQuestions]);

  const activeText = getContrastTextColor(accentColor);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <GlossyBackground />
      <View style={styles.headerRow}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={styles.screenTitle}>Placement Prep</Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {summaryLine}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.statsPill}
          onPress={() => setStatsOpen(true)}
        >
          <Ionicons name="bar-chart-outline" size={15} color={theme.colors.primaryText} />
          <Text style={styles.statsPillText}>Stats</Text>
        </TouchableOpacity>
      </View>

      {/* Aptitude | DSA | TCS NQT | Resume */}
      <View style={styles.segmentWrap}>
        <View style={styles.segmentBar}>
          {(
            [
              { key: 'aptitude', label: 'Aptitude' },
              { key: 'dsa_sheet', label: 'DSA' },
              { key: 'tcs_questions', label: 'TCS NQT' },
              { key: 'resume', label: 'Resume' },
            ] as Array<{ key: PlacementSegment; label: string }>
          ).map((seg) => {
            const active = segment === seg.key;
            return (
              <TouchableOpacity
                key={seg.key}
                style={[styles.segmentBtn, active && { backgroundColor: accentColor }]}
                onPress={() => setSegment(seg.key)}
              >
                <Text
                  style={[
                    styles.segmentText,
                    active && { color: activeText, fontWeight: '700' },
                  ]}
                  numberOfLines={1}
                >
                  {seg.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {segment === 'aptitude' && (
        <AptitudeView
          focusItemId={
            route.params?.initialSegment === 'aptitude'
              ? route.params?.focusItemId
              : undefined
          }
          focusNonce={route.params?.nonce}
        />
      )}
      {segment === 'dsa_sheet' && (
        <DsaSheetView
          focusItemId={
            route.params?.initialSegment === 'dsa_sheet'
              ? route.params?.focusItemId
              : undefined
          }
          focusNonce={route.params?.nonce}
        />
      )}
      {segment === 'tcs_questions' && <TcsQuestionsView />}
      {segment === 'resume' && <ResumePrepView />}

      <Modal
        visible={statsOpen}
        animationType="slide"
        onRequestClose={() => setStatsOpen(false)}
      >
        <SafeAreaView
          style={{ flex: 1, backgroundColor: theme.colors.background }}
          edges={['top', 'bottom']}
        >
          <View style={styles.statsModalHeader}>
            <TouchableOpacity
              style={styles.statsCloseBtn}
              onPress={() => setStatsOpen(false)}
            >
              <Ionicons name="arrow-back" size={20} color={theme.colors.textPrimary} />
              <Text style={styles.statsCloseText}>Back to Placement Prep</Text>
            </TouchableOpacity>
          </View>
          <StatsScreen embedded />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  statsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.primarySoft,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: theme.radius.full,
  },
  statsPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.primaryText,
  },
  statsModalHeader: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  statsCloseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  statsCloseText: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.textPrimary,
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
  segmentText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
});
