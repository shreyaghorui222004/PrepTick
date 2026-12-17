import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import {
  getCompanyAvatarColor,
  getCompanyInitials,
  resolveCompanyDomain,
} from '../utils/companyLogo';

interface CompanyLogoProps {
  name: string;
  careersUrl?: string;
  size?: number;
}

export const CompanyLogo: React.FC<CompanyLogoProps> = ({
  name,
  careersUrl = '',
  size = 38,
}) => {
  const [failed, setFailed] = useState(false);
  const domain = resolveCompanyDomain(name, careersUrl);
  const faviconUrl = domain
    ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`
    : '';

  if (!faviconUrl || failed) {
    return (
      <View
        style={[
          styles.fallback,
          {
            width: size,
            height: size,
            borderRadius: Math.round(size * 0.26),
            backgroundColor: getCompanyAvatarColor(name),
          },
        ]}
      >
        <Text style={[styles.fallbackText, { fontSize: Math.round(size * 0.34) }]}>
          {getCompanyInitials(name)}
        </Text>
      </View>
    );
  }

  const iconSize = Math.round(size * 0.65);

  return (
    <View
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.26),
        },
      ]}
    >
      <Image
        source={{ uri: faviconUrl }}
        style={{ width: iconSize, height: iconSize }}
        resizeMode="contain"
        onError={() => setFailed(true)}
        onLoad={(e) => {
          const src = e.nativeEvent?.source;
          if (src && src.width <= 16 && src.height <= 16) {
            setFailed(true);
          }
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  tile: {
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackText: {
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
