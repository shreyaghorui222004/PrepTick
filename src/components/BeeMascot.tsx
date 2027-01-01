import React from 'react';
import { Image, StyleSheet, View, ViewStyle } from 'react-native';

interface BeeMascotProps {
  size?: number;
  glow?: boolean;
  style?: ViewStyle;
}

export const BeeMascot: React.FC<BeeMascotProps> = ({
  size = 56,
  glow = true,
  style,
}) => {
  return (
    <View
      style={[
        styles.wrap,
        { width: size, height: size },
        glow && styles.nativeGlow,
        style,
      ]}
    >
      <Image
        source={require('../../assets/preptick-bee.gif')}
        style={{ width: size, height: size }}
        resizeMode="contain"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  nativeGlow: {
    shadowColor: '#34D399',
    shadowOpacity: 0.45,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 2 },
  },
});
