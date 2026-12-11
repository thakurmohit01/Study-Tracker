import React from 'react';
import { StyleSheet, View } from 'react-native';

import { useAppTheme } from '../../constants/Theme';

export function PresenceDot({ online }) {
  const theme = useAppTheme();
  if (!online) return null;
  return (
    <View
      accessibilityLabel="Online"
      style={[
        styles.dot,
        { backgroundColor: theme.success, borderColor: theme.card },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  dot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
  },
});
