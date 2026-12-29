import React from 'react';
import { StyleSheet, View } from 'react-native';

/**
 * Pure React Native smoked-glass ambient backdrop:
 * neutral obsidian depth + soft warm-white top glass sheen (zero cold blue cast).
 */
export const GlossyBackground: React.FC = () => {
  return (
    <View style={styles.overlay} pointerEvents="none">
      {/* Upper smoked-glass soft ambient bloom */}
      <View style={styles.topBloomOuter} />
      <View style={styles.topBloomInner} />
      {/* Subtle warm copper-amber whisper (upper right) */}
      <View style={styles.warmGlow} />
      {/* Soft charcoal-white lower mist */}
      <View style={styles.bottomMist} />
      {/* Hairline glass top highlight */}
      <View style={styles.topSheenLine} />
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  topBloomOuter: {
    position: 'absolute',
    top: -170,
    alignSelf: 'center',
    width: 480,
    height: 310,
    borderRadius: 240,
    backgroundColor: 'rgba(255, 255, 255, 0.032)',
  },
  topBloomInner: {
    position: 'absolute',
    top: -210,
    alignSelf: 'center',
    width: 310,
    height: 260,
    borderRadius: 155,
    backgroundColor: 'rgba(255, 255, 255, 0.025)',
  },
  warmGlow: {
    position: 'absolute',
    top: 40,
    right: -130,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(234, 140, 58, 0.045)',
  },
  bottomMist: {
    position: 'absolute',
    bottom: -160,
    left: -110,
    width: 340,
    height: 300,
    borderRadius: 170,
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  topSheenLine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
  },
});
