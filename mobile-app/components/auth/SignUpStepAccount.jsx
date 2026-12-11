import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useAppTheme } from '../../constants/Theme';
import {
  validateConfirmPassword,
  validateEmail,
  validateFullName,
  validatePassword,
} from '../../utils/validation';
import { LetterAvatar } from '../LetterAvatar';
import { PasswordInput } from './PasswordInput';

export function SignUpStepAccount({ values, onChange, onNext }) {
  const theme = useAppTheme();
  const [touched, setTouched] = useState({
    fullName: false,
    email: false,
    password: false,
    confirmPassword: false,
  });

  const fullNameErr = validateFullName(values.fullName);
  const emailErr = validateEmail(values.email);
  const passwordErr = validatePassword(values.password);
  const confirmErr = validateConfirmPassword(values.password, values.confirmPassword);
  const isValid = !fullNameErr && !emailErr && !passwordErr && !confirmErr;

  const handleContinue = () => {
    setTouched({
      fullName: true,
      email: true,
      password: true,
      confirmPassword: true,
    });
    if (!isValid) return;
    onNext();
  };

  return (
    <View style={styles.form}>
      <View style={styles.avatarCenter}>
        <LetterAvatar name={values.fullName} size="lg" />
      </View>

      <View style={styles.group}>
        <Text style={[styles.label, { color: theme.text }]}>Full name *</Text>
        <TextInput
          value={values.fullName}
          onChangeText={(val) => onChange('fullName', val)}
          onBlur={() => setTouched((t) => ({ ...t, fullName: true }))}
          autoComplete="name"
          maxLength={60}
          placeholder="e.g., Alex Morgan"
          placeholderTextColor={theme.textMuted}
          style={[
            styles.input,
            {
              backgroundColor: theme.inputBg,
              color: theme.text,
              borderColor: touched.fullName && fullNameErr ? theme.danger : theme.border,
            },
          ]}
        />
        {touched.fullName && fullNameErr && (
          <Text style={[styles.errorText, { color: theme.danger }]}>{fullNameErr}</Text>
        )}
      </View>

      <View style={styles.group}>
        <Text style={[styles.label, { color: theme.text }]}>Email *</Text>
        <TextInput
          value={values.email}
          onChangeText={(val) => onChange('email', val)}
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
        value={values.password}
        onChangeText={(val) => onChange('password', val)}
        onBlur={() => setTouched((t) => ({ ...t, password: true }))}
        autoComplete="new-password"
        placeholder="At least 8 characters"
        error={touched.password ? passwordErr : ''}
        showStrength
        required
      />

      <PasswordInput
        label="Confirm password"
        value={values.confirmPassword}
        onChangeText={(val) => onChange('confirmPassword', val)}
        onBlur={() => setTouched((t) => ({ ...t, confirmPassword: true }))}
        autoComplete="new-password"
        placeholder="Re-enter your password"
        error={touched.confirmPassword ? confirmErr : ''}
        onSubmitEditing={handleContinue}
        required
      />

      <Pressable
        onPress={handleContinue}
        disabled={!isValid}
        style={[
          styles.primaryBtn,
          { backgroundColor: theme.accent, opacity: isValid ? 1 : 0.55 },
        ]}>
        <Text style={[styles.primaryBtnText, { color: theme.onAccent }]}>Continue</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 14,
  },
  avatarCenter: {
    alignItems: 'center',
    paddingVertical: 4,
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
