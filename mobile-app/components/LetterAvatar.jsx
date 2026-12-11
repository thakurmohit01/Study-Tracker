import { User } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '../constants/Theme';

const SIZE_MAP = {
  sm: { diameter: 32, fontSize: 13, iconSize: 16 },
  md: { diameter: 40, fontSize: 16, iconSize: 20 },
  lg: { diameter: 96, fontSize: 38, iconSize: 40 },
};

export function getAvatarInitial(name) {
  const raw = String(name ?? '').trim();
  if (!raw) return '';
  const cleaned = raw.replace(/^[^\p{L}\p{N}]+/u, '');
  if (!cleaned) return '';
  const firstChar = Array.from(cleaned)[0];
  return firstChar ? firstChar.toUpperCase() : '';
}

export function LetterAvatar({ name, size = 'md', style }) {
  const theme = useAppTheme();
  const spec = SIZE_MAP[size] || SIZE_MAP.md;
  const letter = getAvatarInitial(name);

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={letter ? `Profile picture, letter ${letter}` : 'Profile picture'}
      style={[
        styles.circle,
        {
          width: spec.diameter,
          height: spec.diameter,
          borderRadius: spec.diameter / 2,
          backgroundColor: theme.accentSoft,
          borderColor: theme.border,
        },
        style,
      ]}>
      {letter ? (
        <Text
          accessible={false}
          style={[
            styles.letter,
            {
              color: theme.accent,
              fontSize: spec.fontSize,
            },
          ]}>
          {letter}
        </Text>
      ) : (
        <User size={spec.iconSize} color={theme.accent} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letter: {
    fontWeight: '600',
    includeFontPadding: false,
    textAlign: 'center',
  },
});
