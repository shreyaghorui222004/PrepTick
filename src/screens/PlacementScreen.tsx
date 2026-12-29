import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePrepTick } from '../context/PrepTickContext';
import { theme } from '../theme/tokens';
import { SqlSheetView } from '../components/SqlSheetView';
import { LlmPrepView } from '../components/LlmPrepView';
import { GlossyBackground } from '../components/GlossyBackground';

type PrepSegment = 'sql' | 'llm';

export const PlacementScreen: React.FC = () => {
  const { placementQuestions, llmQuestions, accentColor } = usePrepTick();

  const [prepSegment, setPrepSegment] = useState<PrepSegment>('sql');

  const summaryLine = useMemo(() => {
    const sqlSolved = placementQuestions.filter(
      (q) => q.topic === 'SQL' && q.status === 'Solved'
    ).length;
    const sqlTotal = placementQuestions.filter((q) => q.topic === 'SQL').length;
    const llmPrepared = llmQuestions.filter((q) => q.isPrepared).length;
    return `${sqlSolved}/${sqlTotal} SQL · ${llmPrepared}/${llmQuestions.length} LLM`;
  }, [placementQuestions, llmQuestions]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <GlossyBackground />
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.screenTitle}>Prep Sheets</Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {summaryLine}
          </Text>
        </View>
      </View>

      {/* SQL | LLM */}
      <View style={styles.segmentWrap}>
        <View style={styles.segmentBar}>
          {(
            [
              { key: 'sql', label: 'SQL' },
              { key: 'llm', label: `LLM (${llmQuestions.length})` },
            ] as Array<{ key: PrepSegment; label: string }>
          ).map((seg) => {
            const active = prepSegment === seg.key;
            return (
              <TouchableOpacity
                key={seg.key}
                style={[styles.segmentBtn, active && { backgroundColor: accentColor }]}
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

      {prepSegment === 'sql' ? <SqlSheetView /> : <LlmPrepView />}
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
    fontSize: 22,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 2,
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
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
});
