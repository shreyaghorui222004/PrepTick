import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { theme } from '../theme/tokens';

interface CircularRingProps {
  /** Progress value between 0 and 1 */
  progress: number;
  size?: number;
  strokeWidth?: number;
  color: string;
  trackColor?: string;
  centerLabel: string;
  centerSub?: string;
}

export const CircularRing: React.FC<CircularRingProps> = ({
  progress,
  size = 76,
  strokeWidth = 7,
  color,
  trackColor = theme.colors.surfaceAlt,
  centerLabel,
  centerSub,
}) => {
  const clamped = Math.max(0, Math.min(1, progress));
  const half = size / 2;

  const rightAngle = -135 + Math.min(0.5, clamped) * 360;
  const leftAngle = -135 + Math.max(0, clamped - 0.5) * 360;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* Background Track */}
      <View
        style={{
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: half,
          borderWidth: strokeWidth,
          borderColor: trackColor,
        }}
      />

      {/* Right Half Sweep (0% -> 50%) */}
      <View
        style={{
          position: 'absolute',
          right: 0,
          top: 0,
          width: half,
          height: size,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            position: 'absolute',
            left: -half,
            top: 0,
            width: size,
            height: size,
            borderRadius: half,
            borderWidth: strokeWidth,
            borderTopColor: color,
            borderRightColor: color,
            borderBottomColor: 'transparent',
            borderLeftColor: 'transparent',
            transform: [{ rotate: `${rightAngle}deg` }],
          }}
        />
      </View>

      {/* Left Half Sweep (50% -> 100%) */}
      {clamped > 0.5 && (
        <View
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: half,
            height: size,
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: size,
              height: size,
              borderRadius: half,
              borderWidth: strokeWidth,
              borderBottomColor: color,
              borderLeftColor: color,
              borderTopColor: 'transparent',
              borderRightColor: 'transparent',
              transform: [{ rotate: `${leftAngle}deg` }],
            }}
          />
        </View>
      )}

      {/* Center Text */}
      <View style={styles.center}>
        <Text style={styles.centerLabel} numberOfLines={1}>
          {centerLabel}
        </Text>
        {centerSub ? (
          <Text style={styles.centerSub} numberOfLines={1}>
            {centerSub}
          </Text>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  centerLabel: {
    fontSize: 13.5,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  centerSub: {
    fontSize: 10,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
});
