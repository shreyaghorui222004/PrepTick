import React from 'react';
import { StyleSheet, View } from 'react-native';

/**
 * Quiet hairline top rim without heavy glows, blurs, or gradients.
 */
export const GlossyBackground: React.FC = () => {
  return (
    <View style={styles.overlay} pointerEvents="none">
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
    height: 1,
  },
  topSheenLine: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
});
