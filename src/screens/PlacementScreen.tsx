import React, { useMemo, useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { usePrepTick } from '../context/PrepTickContext';
import { theme } from '../theme/tokens';
import { DsaSheetView } from '../components/DsaSheetView';
import { AptitudeView } from '../components/AptitudeView';
import { SqlSheetView } from '../components/SqlSheetView';
import { ResumePrepView } from '../components/ResumePrepView';
import { StatsScreen } from './StatsScreen';

type PrepSegment = 'dsa_sheet' | 'aptitude' | 'sql' | 'resume';

export const PlacementScreen: React.FC = () => {
  const { placementQuestions, aptitudeTopics, resumeQuestions } = usePrepTick();

  const [prepSegment, setPrepSegment] = useState<PrepSegment>('dsa_sheet');
  const [statsOpen, setStatsOpen] = useState(false);

  const summaryLine = useMemo(() => {
    const dsaSolved = placementQuestions.filter(
      (q) => q.topic === 'DSA' && q.status === 'Solved'
    ).length;
    const sqlSolved = placementQuestions.filter(
      (q) => q.topic === 'SQL' && q.status === 'Solved'
    ).length;
    const aptDone = aptitudeTopics.filter((a) => a.status === 'Completed').length;
    const resumeReady = resumeQuestions.filter((r) => r.isPrepared).length;
    return `${dsaSolved} DSA · ${sqlSolved} SQL · ${aptDone} Apt · ${resumeReady} Resume`;
  }, [placementQuestions, aptitudeTopics, resumeQuestions]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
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

      {/* DSA | Aptitude | SQL | Resume */}
      <View style={styles.segmentWrap}>
        <View style={styles.segmentBar}>
          {(
            [
              { key: 'dsa_sheet', label: 'DSA' },
              { key: 'aptitude', label: 'Aptitude' },
              { key: 'sql', label: 'SQL' },
              { key: 'resume', label: 'Resume' },
            ] as Array<{ key: PrepSegment; label: string }>
          ).map((seg) => {
            const active = prepSegment === seg.key;
            return (
              <TouchableOpacity
                key={seg.key}
                style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                onPress={() => setPrepSegment(seg.key)}
              >
                <Text
                  style={[
                    styles.segmentText,
                    active && styles.segmentTextActive,
                  ]}
                >
                  {seg.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {prepSegment === 'dsa_sheet' && <DsaSheetView />}
      {prepSegment === 'aptitude' && <AptitudeView />}
      {prepSegment === 'sql' && <SqlSheetView />}
      {prepSegment === 'resume' && <ResumePrepView />}

      <Modal
        visible={statsOpen}
        animationType="slide"
        onRequestClose={() => setStatsOpen(false)}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['top', 'bottom']}>
          <View style={styles.statsModalHeader}>
            <TouchableOpacity
              style={styles.statsCloseBtn}
              onPress={() => setStatsOpen(false)}
            >
              <Ionicons name="arrow-back" size={20} color={theme.colors.textPrimary} />
              <Text style={styles.statsCloseText}>Back to Prep</Text>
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
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  subtitle: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 2,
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
  segmentBtnActive: {
    backgroundColor: theme.colors.primary,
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
