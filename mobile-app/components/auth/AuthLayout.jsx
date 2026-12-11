import { GraduationCap } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { useAppTheme } from '../../constants/Theme';
import { useAuth } from '../../context/AuthContext';

export function AuthLayout({ title, subtitle = '', children, footer = null }) {
  const theme = useAppTheme();
  const { isSupabaseConfigured } = useAuth();
  const { width } = useWindowDimensions();
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e?.endCoordinates?.height || 0);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const isCompact = width < 380;
  const horizontalPad = isCompact ? 12 : width >= 768 ? 28 : 16;

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: theme.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 16 : 0}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: horizontalPad,
            paddingTop: isCompact ? 18 : 28,
            paddingBottom: keyboardHeight > 0 ? keyboardHeight + 48 : 36,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              padding: isCompact ? 16 : 22,
              maxWidth: width >= 768 ? 580 : 520,
            },
          ]}>
          <View style={styles.brandRow}>
            <View
              style={[
                styles.logoBadge,
                { backgroundColor: theme.accentSoft, borderColor: theme.border },
              ]}>
              <GraduationCap size={24} color={theme.accent} />
            </View>
            <Text style={[styles.brandName, { color: theme.text }]}>StudyFlow</Text>
          </View>

          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
            {!!subtitle && (
              <Text style={[styles.subtitle, { color: theme.textMuted }]}>{subtitle}</Text>
            )}
          </View>

          {children}

          {!isSupabaseConfigured && (
            <View
              style={[
                styles.demoNoteBox,
                { backgroundColor: theme.bg, borderColor: theme.border },
              ]}>
              <Text style={[styles.demoNoteText, { color: theme.textMuted }]}>
                Local demo mode: accounts are stored hashed on this device for local/demo use only.
              </Text>
            </View>
          )}

          {!!footer && (
            <View style={[styles.footer, { borderTopColor: theme.border }]}>{footer}</View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    gap: 16,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  logoBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 22,
    fontWeight: '800',
  },
  header: {
    alignItems: 'center',
    gap: 4,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    textAlign: 'center',
  },
  demoNoteBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
  },
  demoNoteText: {
    fontSize: 12,
    textAlign: 'center',
  },
  footer: {
    borderTopWidth: 1,
    paddingTop: 14,
    alignItems: 'center',
  },
});
