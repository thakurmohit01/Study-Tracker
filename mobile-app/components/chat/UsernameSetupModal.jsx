import { AtSign } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { normalizeUsername, validateUsername } from '../../../shared/chat/validation';
import { useAppTheme } from '../../constants/Theme';
import { useAuth } from '../../context/AuthContext';

export function UsernameSetupModal({ visible }) {
  const theme = useAppTheme();
  const { checkUsernameAvailable, setMyUsername } = useAuth();
  const [username, setUsername] = useState('');
  const [touched, setTouched] = useState(false);
  const [status, setStatus] = useState('idle');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const clean = normalizeUsername(username);
  const validationErr = validateUsername(clean, { required: true });

  useEffect(() => {
    if (!clean || validationErr) {
      setStatus('idle');
      return;
    }
    let cancelled = false;
    setStatus('checking');
    const timer = setTimeout(async () => {
      try {
        const available = await checkUsernameAvailable(clean);
        if (!cancelled) setStatus(available ? 'available' : 'taken');
      } catch {
        if (!cancelled) setStatus('idle');
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [clean, validationErr, checkUsernameAvailable]);

  const showError =
    (touched && validationErr) || (status === 'taken' ? 'That username is already taken.' : '');
  const canSubmit = Boolean(clean && !validationErr && status === 'available' && !submitting);

  const handleSubmit = async () => {
    setTouched(true);
    if (!canSubmit) return;
    setSubmitting(true);
    setSubmitError('');
    const res = await setMyUsername(clean);
    setSubmitting(false);
    if (res?.error) setSubmitError(res.error);
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={[styles.backdrop, { backgroundColor: theme.bg }]}>
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.headerRow}>
            <View style={[styles.iconBox, { backgroundColor: theme.accentSoft }]}>
              <AtSign size={18} color={theme.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: theme.text }]}>Choose your username</Text>
              <Text style={[styles.subtitle, { color: theme.textMuted }]}>
                Friends find and invite you using @username.
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.inputRow,
              {
                backgroundColor: theme.inputBg,
                borderColor: showError ? theme.danger : theme.border,
              },
            ]}>
            <Text style={[styles.prefix, { color: theme.textMuted }]}>@</Text>
            <TextInput
              value={username}
              onChangeText={(v) => {
                setUsername(normalizeUsername(v));
                setSubmitError('');
              }}
              onBlur={() => setTouched(true)}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={20}
              placeholder="alex_m"
              placeholderTextColor={theme.textMuted}
              style={[styles.input, { color: theme.text }]}
            />
          </View>

          {showError ? (
            <Text style={[styles.feedback, { color: theme.danger }]}>{showError}</Text>
          ) : clean && status === 'checking' ? (
            <Text style={[styles.feedback, { color: theme.textMuted }]}>Checking availability…</Text>
          ) : clean && status === 'available' ? (
            <Text style={[styles.feedback, { color: theme.success }]}>@{clean} is available</Text>
          ) : (
            <Text style={[styles.feedback, { color: theme.textMuted }]}>
              3–20 characters: lowercase letters, numbers, underscores, starting with a letter.
            </Text>
          )}

          {submitError ? (
            <Text style={[styles.feedback, { color: theme.danger }]}>{submitError}</Text>
          ) : null}

          <Pressable
            onPress={handleSubmit}
            disabled={!canSubmit}
            style={[
              styles.btn,
              { backgroundColor: canSubmit ? theme.accent : theme.cardMuted },
            ]}>
            <Text
              style={[
                styles.btnText,
                { color: canSubmit ? theme.onAccent : theme.textMuted },
              ]}>
              {submitting ? 'Saving…' : 'Continue to Chat'}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 46,
  },
  prefix: {
    fontSize: 15,
    fontWeight: '700',
    marginRight: 4,
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 10,
  },
  feedback: {
    fontSize: 12,
    fontWeight: '600',
  },
  btn: {
    minHeight: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
