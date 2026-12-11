import { Eye, EyeOff } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useAppTheme } from '../../constants/Theme';
import { getPasswordStrength } from '../../utils/validation';

export function PasswordInput({
  label,
  value,
  onChangeText,
  onBlur,
  placeholder = '',
  error = '',
  showStrength = false,
  required = false,
  autoComplete = 'current-password',
  returnKeyType = 'done',
  onSubmitEditing,
}) {
  const theme = useAppTheme();
  const [visible, setVisible] = useState(false);
  const strength = showStrength ? getPasswordStrength(value) : null;

  const strengthColor =
    strength === 'strong'
      ? theme.success
      : strength === 'okay'
        ? theme.streak
        : theme.danger;

  const strengthWidth = strength === 'strong' ? '100%' : strength === 'okay' ? '66%' : '33%';

  return (
    <View style={styles.group}>
      <Text style={[styles.label, { color: theme.text }]}>
        {label}
        {required ? ' *' : ''}
      </Text>

      <View style={styles.inputWrap}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onBlur={onBlur}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoComplete={autoComplete}
          placeholder={placeholder}
          placeholderTextColor={theme.textMuted}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          style={[
            styles.input,
            {
              backgroundColor: theme.inputBg,
              color: theme.text,
              borderColor: error ? theme.danger : theme.border,
            },
          ]}
        />
        <Pressable
          onPress={() => setVisible((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={visible ? 'Hide password' : 'Show password'}
          hitSlop={8}
          style={styles.eyeBtn}>
          {visible ? (
            <EyeOff size={18} color={theme.textMuted} />
          ) : (
            <Eye size={18} color={theme.textMuted} />
          )}
        </Pressable>
      </View>

      {showStrength && value.length > 0 && (
        <View style={styles.strengthRow}>
          <View style={[styles.strengthTrack, { backgroundColor: theme.cardMuted }]}>
            <View
              style={[
                styles.strengthFill,
                { width: strengthWidth, backgroundColor: strengthColor },
              ]}
            />
          </View>
          <Text style={[styles.strengthText, { color: strengthColor }]}>
            Strength: {strength}
          </Text>
        </View>
      )}

      {!!error && <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  inputWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
    paddingRight: 42,
    fontSize: 14,
  },
  eyeBtn: {
    position: 'absolute',
    right: 10,
    padding: 4,
  },
  strengthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  strengthTrack: {
    flex: 1,
    height: 5,
    borderRadius: 999,
    overflow: 'hidden',
  },
  strengthFill: {
    height: '100%',
    borderRadius: 999,
  },
  strengthText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
