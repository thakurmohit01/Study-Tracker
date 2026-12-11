import { Bell, X } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '../../constants/Theme';
import { useStudy } from '../../context/StudyContext';

export function ToastBanner() {
  const theme = useAppTheme();
  const { toast, dismissToast } = useStudy();

  if (!toast) return null;

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      <View
        style={[
          styles.banner,
          {
            backgroundColor: theme.card,
            borderColor: theme.primary,
          },
        ]}>
        <View style={[styles.iconWrap, { backgroundColor: theme.primarySoft }]}>
          <Bell size={18} color={theme.primary} />
        </View>
        <View style={styles.textWrap}>
          <Text style={[styles.title, { color: theme.text }]}>{toast.title}</Text>
          <Text style={[styles.body, { color: theme.textMuted }]}>{toast.body}</Text>
        </View>
        <Pressable onPress={dismissToast} hitSlop={8}>
          <X size={18} color={theme.textMuted} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 12,
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 100,
  },
  banner: {
    width: '100%',
    maxWidth: 520,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
  },
  body: {
    fontSize: 12,
  },
});
