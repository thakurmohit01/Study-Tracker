import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '../../constants/Theme';

export function TypingIndicator({ typingUsers }) {
  const theme = useAppTheme();
  if (!typingUsers || typingUsers.length === 0) return null;

  let text = '';
  if (typingUsers.length === 1) {
    text = `${typingUsers[0].name} is typing…`;
  } else if (typingUsers.length === 2) {
    text = `${typingUsers[0].name} and ${typingUsers[1].name} are typing…`;
  } else {
    text = `${typingUsers[0].name} and ${typingUsers.length - 1} others are typing…`;
  }

  return (
    <View style={[styles.wrap, { backgroundColor: theme.bg }]} accessibilityLiveRegion="polite">
      <Text style={[styles.text, { color: theme.accent }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
  },
});
