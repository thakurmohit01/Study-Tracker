import { Check } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useAppTheme } from '../../constants/Theme';
import { useAuth } from '../../context/AuthContext';
import { validateEmail, validatePassword } from '../../utils/validation';
import { PasswordInput } from './PasswordInput';

export function LoginForm({ onForgotPassword }) {
  const theme = useAppTheme();
  const { logIn } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [touched, setTouched] = useState({ email: false, password: false });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const emailErr = validateEmail(email);
  const passwordErr = validatePassword(password);
  const isValid = !emailErr && !passwordErr;

  const handleSubmit = async () => {
    setTouched({ email: true, password: true });
    setFormError('');
    if (!isValid || submitting) return;

    setSubmitting(true);
    const res = await logIn({ email, password, rememberMe });
    setSubmitting(false);
    if (res.error) {
      setFormError(res.error);
    }
  };

  return (
    <View style={styles.form}>
      <View style={styles.group}>
        <Text style={[styles.label, { color: theme.text }]}>Email *</Text>
        <TextInput
          value={email}
          onChangeText={(val) => {
            setEmail(val);
            setFormError('');
          }}
          onBlur={() => setTouched((t) => ({ ...t, email: true }))}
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
              borderColor: touched.email && emailErr ? theme.danger : theme.border,
            },
          ]}
        />
        {touched.email && emailErr && (
          <Text style={[styles.errorText, { color: theme.danger }]}>{emailErr}</Text>
        )}
      </View>

      <PasswordInput
        label="Password"
        value={password}
        onChangeText={(val) => {
          setPassword(val);
          setFormError('');
        }}
        onBlur={() => setTouched((t) => ({ ...t, password: true }))}
        autoComplete="current-password"
        placeholder="Enter your password"
        error={touched.password ? passwordErr : ''}
        onSubmitEditing={handleSubmit}
        required
      />

      <View style={styles.optionsRow}>
        <Pressable
          onPress={() => setRememberMe((v) => !v)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: rememberMe }}
          style={styles.rememberRow}>
          <View
            style={[
              styles.checkbox,
              {
                borderColor: rememberMe ? theme.accent : theme.border,
                backgroundColor: rememberMe ? theme.accent : 'transparent',
              },
            ]}>
            {rememberMe && <Check size={12} color={theme.onAccent} />}
          </View>
          <Text style={[styles.rememberText, { color: theme.text }]}>Remember me</Text>
        </Pressable>

        <Pressable onPress={onForgotPassword}>
          <Text style={[styles.linkText, { color: theme.accent }]}>Forgot password?</Text>
        </Pressable>
      </View>

      {!!formError && (
        <View
          style={[
            styles.alertBox,
            { backgroundColor: theme.dangerSoft, borderColor: theme.border },
          ]}>
          <Text style={[styles.alertText, { color: theme.danger }]}>{formError}</Text>
        </View>
      )}

      <Pressable
        onPress={handleSubmit}
        disabled={!isValid || submitting}
        style={[
          styles.primaryBtn,
          {
            backgroundColor: theme.accent,
            opacity: !isValid || submitting ? 0.55 : 1,
          },
        ]}>
        <Text style={[styles.primaryBtnText, { color: theme.onAccent }]}>
          {submitting ? 'Logging in…' : 'Log in'}
        </Text>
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
  optionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rememberText: {
    fontSize: 13,
  },
  linkText: {
    fontSize: 13,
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
});
