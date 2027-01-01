import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useRoute } from '@react-navigation/native';
import { usePrepTick } from '../context/PrepTickContext';
import { RootTabParamList } from '../navigation/RootNavigator';
import { getContrastTextColor, theme } from '../theme/tokens';
import { SqlSheetView } from '../components/SqlSheetView';
import { LlmPrepView } from '../components/LlmPrepView';
import { FinanceTodoView } from '../components/FinanceTodoView';
import { GlossyBackground } from '../components/GlossyBackground';

type PrepSegment = 'sql' | 'llm' | 'finance';

export const PlacementScreen: React.FC = () => {
  const { placementQuestions, llmQuestions, financeTasks, accentColor } = usePrepTick();
  const route = useRoute<RouteProp<RootTabParamList, 'Prep'>>();

  const [prepSegment, setPrepSegment] = useState<PrepSegment>(
    route.params?.initialSegment ?? 'sql'
  );

  useEffect(() => {
    if (route.params?.initialSegment) {
      setPrepSegment(route.params.initialSegment);
    }
  }, [route.params?.initialSegment, route.params?.nonce]);

  const summaryLine = useMemo(() => {
    const sqlSolved = placementQuestions.filter(
      (q) => q.topic === 'SQL' && q.status === 'Solved'
    ).length;
    const sqlTotal = placementQuestions.filter((q) => q.topic === 'SQL').length;
    const llmPrepared = llmQuestions.filter((q) => q.isPrepared).length;
    const finDone = financeTasks.filter((f) => f.isCompleted).length;
    return `${sqlSolved}/${sqlTotal} SQL · ${llmPrepared}/${llmQuestions.length} LLM · ${finDone}/${financeTasks.length} Fin`;
  }, [placementQuestions, llmQuestions, financeTasks]);

  const activeText = getContrastTextColor(accentColor);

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

      {/* SQL | LLM | Finance */}
      <View style={styles.segmentWrap}>
        <View style={styles.segmentBar}>
          {(
            [
              { key: 'sql', label: 'SQL' },
              { key: 'llm', label: `LLM (${llmQuestions.length})` },
              { key: 'finance', label: 'Finance' },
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

      {prepSegment === 'sql' && (
        <SqlSheetView
          focusItemId={
            route.params?.initialSegment === 'sql'
              ? route.params?.focusItemId
              : undefined
          }
          focusNonce={route.params?.nonce}
        />
      )}
      {prepSegment === 'llm' && (
        <LlmPrepView
          focusItemId={
            route.params?.initialSegment === 'llm'
              ? route.params?.focusItemId
              : undefined
          }
          focusNonce={route.params?.nonce}
        />
      )}
      {prepSegment === 'finance' && (
        <FinanceTodoView
          focusItemId={
            route.params?.initialSegment === 'finance'
              ? route.params?.focusItemId
              : undefined
          }
          focusNonce={route.params?.nonce}
        />
      )}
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
});
