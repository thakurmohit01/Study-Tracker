import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useAppTheme } from '../../constants/Theme';
import { useAuth } from '../../context/AuthContext';
import { validateEmail } from '../../utils/validation';

export function ForgotPassword({ onBack }) {
  const theme = useAppTheme();
  const { sendPasswordReset } = useAuth();

  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmMsg, setConfirmMsg] = useState('');

  const emailErr = validateEmail(email);

  const handleSubmit = async () => {
    setTouched(true);
    setErrorMsg('');
    setConfirmMsg('');
    if (emailErr || submitting) return;

    setSubmitting(true);
    const res = await sendPasswordReset(email);
    setSubmitting(false);

    if (res.error) {
      setErrorMsg(res.error);
    } else {
      setConfirmMsg(res.message);
    }
  };

  return (
    <View style={styles.form}>
      <View style={styles.group}>
        <Text style={[styles.label, { color: theme.text }]}>Email *</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          onBlur={() => setTouched(true)}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          placeholder="you@example.com"
          placeholderTextColor={theme.textMuted}
          style={[
            styles.input,
            {
              backgroundColor: theme.inputBg,
              color: theme.text,
              borderColor: touched && emailErr ? theme.danger : theme.border,
            },
          ]}
        />
        {touched && emailErr && (
          <Text style={[styles.errorText, { color: theme.danger }]}>{emailErr}</Text>
        )}
      </View>

      {!!errorMsg && (
        <View style={[styles.alertBox, { backgroundColor: theme.dangerSoft, borderColor: theme.border }]}>
          <Text style={[styles.alertText, { color: theme.danger }]}>{errorMsg}</Text>
        </View>
      )}

      {!!confirmMsg && (
        <View style={[styles.alertBox, { backgroundColor: theme.successSoft, borderColor: theme.border }]}>
          <Text style={[styles.alertText, { color: theme.success }]}>{confirmMsg}</Text>
        </View>
      )}

      <Pressable
        onPress={handleSubmit}
        disabled={Boolean(emailErr) || submitting}
        style={[
          styles.primaryBtn,
          { backgroundColor: theme.accent, opacity: Boolean(emailErr) || submitting ? 0.55 : 1 },
        ]}>
        <Text style={[styles.primaryBtnText, { color: theme.onAccent }]}>
          {submitting ? 'Sending…' : 'Send reset email'}
        </Text>
      </Pressable>

      <Pressable
        onPress={onBack}
        style={[
          styles.outlineBtn,
          { backgroundColor: theme.cardMuted, borderColor: theme.border },
        ]}>
        <Text style={[styles.outlineBtnText, { color: theme.text }]}>Back to Log in</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 14,
  },
  group: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
  },
  alertBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
  },
  alertText: {
    fontSize: 13,
    fontWeight: '600',
  },
  primaryBtn: {
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  outlineBtn: {
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 12,
    alignItems: 'center',
  },
  outlineBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
