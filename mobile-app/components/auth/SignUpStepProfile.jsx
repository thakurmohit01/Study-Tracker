import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { normalizeUsername, validateUsername } from '../../../shared/chat/validation';
import { useAppTheme } from '../../constants/Theme';
import { useAuth } from '../../context/AuthContext';
import {
  validateDailyTargetHours,
  validateOptionalBio,
  validateOptionalPhone,
} from '../../utils/validation';
import { LetterAvatar } from '../LetterAvatar';
import { TimezonePicker } from '../TimezonePicker';

export function SignUpStepProfile({
  fullName,
  values,
  onChange,
  onBack,
  onSkip,
  onSubmit,
  submitting,
  formError,
}) {
  const theme = useAppTheme();
  const { checkUsernameAvailable } = useAuth();
  const [touched, setTouched] = useState({ username: false, phone: false, bio: false, dailyTargetHours: false });
  const [usernameStatus, setUsernameStatus] = useState('idle');

  const cleanUsername = normalizeUsername(values.username);
  const usernameErr = validateUsername(values.username, { required: false });
  const phoneErr = validateOptionalPhone(values.phone);
  const bioErr = validateOptionalBio(values.bio);
  const targetErr = validateDailyTargetHours(values.dailyTargetHours);
  const usernameTaken = Boolean(cleanUsername && usernameStatus === 'taken');
  const hasErrors = Boolean(usernameErr || usernameTaken || phoneErr || bioErr || targetErr);

  useEffect(() => {
    if (!cleanUsername || usernameErr) {
      setUsernameStatus('idle');
      return;
    }
    let cancelled = false;
    setUsernameStatus('checking');
    const timer = setTimeout(async () => {
      try {
        const available = await checkUsernameAvailable(cleanUsername);
        if (!cancelled) setUsernameStatus(available ? 'available' : 'taken');
      } catch {
        if (!cancelled) setUsernameStatus('idle');
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [cleanUsername, usernameErr, checkUsernameAvailable]);

  const handleSubmit = () => {
    setTouched({ username: true, phone: true, bio: true, dailyTargetHours: true });
    if (hasErrors || submitting) return;
    onSubmit();
  };

  const usernameErrorText =
    (touched.username && usernameErr) ||
    (usernameTaken ? 'That username is already taken.' : '');

  return (
    <View style={styles.form}>
      <View style={styles.avatarCenter}>
        <LetterAvatar name={fullName} size="lg" />
        <Text style={[styles.heading, { color: theme.text }]}>Tell us about yourself</Text>
        <Text style={[styles.helper, { color: theme.textMuted }]}>
          All of this is optional. You can change it anytime in Profile.
        </Text>
      </View>

      <View style={styles.group}>
        <Text style={[styles.label, { color: theme.text }]}>Username (recommended for Chat)</Text>
        <View
          style={[
            styles.input,
            {
              flexDirection: 'row',
              alignItems: 'center',
              paddingVertical: 0,
              backgroundColor: theme.inputBg,
              borderColor: usernameErrorText ? theme.danger : theme.border,
            },
          ]}>
          <Text style={{ color: theme.textMuted, fontWeight: '700', marginRight: 4 }}>@</Text>
          <TextInput
            value={values.username}
            onChangeText={(v) => onChange('username', normalizeUsername(v))}
            onBlur={() => setTouched((t) => ({ ...t, username: true }))}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={20}
            autoComplete="username"
            placeholder="alex_m"
            placeholderTextColor={theme.textMuted}
            style={{ flex: 1, color: theme.text, fontSize: 14, paddingVertical: 10 }}
          />
        </View>
        {usernameErrorText ? (
          <Text style={[styles.errorText, { color: theme.danger }]}>{usernameErrorText}</Text>
        ) : cleanUsername ? (
          <Text
            style={{
              fontSize: 12,
              fontWeight: '600',
              color: usernameStatus === 'available' ? theme.success : theme.textMuted,
            }}>
            {usernameStatus === 'checking'
              ? 'Checking availability…'
              : usernameStatus === 'available'
                ? `@${cleanUsername} is available`
                : '3–20 chars: a-z, 0-9, underscores'}
          </Text>
        ) : (
          <Text style={{ fontSize: 12, color: theme.textMuted }}>
            3–20 chars: a-z, 0-9, underscores. Used for finding friends in Chat.
          </Text>
        )}
      </View>

      <View style={styles.group}>
        <Text style={[styles.label, { color: theme.text }]}>Phone number</Text>
        <TextInput
          value={values.phone}
          onChangeText={(v) => onChange('phone', v)}
          onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
          keyboardType="phone-pad"
          autoComplete="tel"
          placeholder="Digits only (7–15)"
          placeholderTextColor={theme.textMuted}
          style={[
            styles.input,
            {
              backgroundColor: theme.inputBg,
              color: theme.text,
              borderColor: touched.phone && phoneErr ? theme.danger : theme.border,
            },
          ]}
        />
        {touched.phone && phoneErr && (
          <Text style={[styles.errorText, { color: theme.danger }]}>{phoneErr}</Text>
        )}
      </View>

      <View style={styles.group}>
        <Text style={[styles.label, { color: theme.text }]}>Date of birth</Text>
        <TextInput
          value={values.dob}
          onChangeText={(v) => onChange('dob', v)}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={theme.textMuted}
          style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border }]}
        />
      </View>

      <View style={styles.group}>
        <Text style={[styles.label, { color: theme.text }]}>Institution / school / university</Text>
        <TextInput
          value={values.institution}
          onChangeText={(v) => onChange('institution', v)}
          placeholder="e.g., State University"
          placeholderTextColor={theme.textMuted}
          style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border }]}
        />
      </View>

      <View style={styles.group}>
        <Text style={[styles.label, { color: theme.text }]}>Course or field of study</Text>
        <TextInput
          value={values.course}
          onChangeText={(v) => onChange('course', v)}
          placeholder="e.g., Computer Science"
          placeholderTextColor={theme.textMuted}
          style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border }]}
        />
      </View>

      <View style={styles.group}>
        <Text style={[styles.label, { color: theme.text }]}>Year or semester</Text>
        <TextInput
          value={values.yearOrSemester}
          onChangeText={(v) => onChange('yearOrSemester', v)}
          placeholder="e.g., Year 3 / Sem 6"
          placeholderTextColor={theme.textMuted}
          style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border }]}
        />
      </View>

      <View style={styles.group}>
        <Text style={[styles.label, { color: theme.text }]}>Currently preparing for</Text>
        <TextInput
          value={values.preparingFor}
          onChangeText={(v) => onChange('preparingFor', v)}
          placeholder="e.g., GATE 2027, Semester exams"
          placeholderTextColor={theme.textMuted}
          style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border }]}
        />
      </View>

      <View style={styles.group}>
        <Text style={[styles.label, { color: theme.text }]}>City / country</Text>
        <TextInput
          value={values.cityCountry}
          onChangeText={(v) => onChange('cityCountry', v)}
          placeholder="e.g., Bengaluru, India"
          placeholderTextColor={theme.textMuted}
          style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border }]}
        />
      </View>

      <View style={styles.group}>
        <Text style={[styles.label, { color: theme.text }]}>Time zone</Text>
        <TimezonePicker
          value={values.timezone}
          onChange={(tz) => onChange('timezone', tz)}
        />
      </View>

      <View style={styles.group}>
        <Text style={[styles.label, { color: theme.text }]}>Daily study target (hours)</Text>
        <TextInput
          value={String(values.dailyTargetHours)}
          onChangeText={(v) => onChange('dailyTargetHours', v)}
          onBlur={() => setTouched((t) => ({ ...t, dailyTargetHours: true }))}
          keyboardType="decimal-pad"
          style={[
            styles.input,
            {
              backgroundColor: theme.inputBg,
              color: theme.text,
              borderColor: touched.dailyTargetHours && targetErr ? theme.danger : theme.border,
            },
          ]}
        />
        {touched.dailyTargetHours && targetErr && (
          <Text style={[styles.errorText, { color: theme.danger }]}>{targetErr}</Text>
        )}
      </View>

      <View style={styles.group}>
        <View style={styles.bioHeader}>
          <Text style={[styles.label, { color: theme.text }]}>Short bio</Text>
          <Text style={[styles.counter, { color: theme.textMuted }]}>{values.bio.length}/160</Text>
        </View>
        <TextInput
          value={values.bio}
          onChangeText={(v) => onChange('bio', v)}
          onBlur={() => setTouched((t) => ({ ...t, bio: true }))}
          multiline
          numberOfLines={3}
          maxLength={160}
          textAlignVertical="top"
          placeholder="A short note about your study goals..."
          placeholderTextColor={theme.textMuted}
          style={[
            styles.textarea,
            {
              backgroundColor: theme.inputBg,
              color: theme.text,
              borderColor: touched.bio && bioErr ? theme.danger : theme.border,
            },
          ]}
        />
        {touched.bio && bioErr && (
          <Text style={[styles.errorText, { color: theme.danger }]}>{bioErr}</Text>
        )}
      </View>

      {!!formError && (
        <View style={[styles.alertBox, { backgroundColor: theme.dangerSoft, borderColor: theme.border }]}>
          <Text style={[styles.alertText, { color: theme.danger }]}>{formError}</Text>
        </View>
      )}

      <View style={styles.actionsRow}>
        <Pressable
          onPress={onBack}
          disabled={submitting}
          style={[styles.outlineBtn, { backgroundColor: theme.cardMuted, borderColor: theme.border }]}>
          <Text style={[styles.outlineBtnText, { color: theme.text }]}>Back</Text>
        </Pressable>

        <Pressable
          onPress={onSkip}
          disabled={submitting}
          style={[styles.softBtn, { backgroundColor: theme.accentSoft, borderColor: theme.border }]}>
          <Text style={[styles.softBtnText, { color: theme.accent }]}>Skip for now</Text>
        </Pressable>

        <Pressable
          onPress={handleSubmit}
          disabled={hasErrors || submitting}
          style={[
            styles.primaryBtn,
            { backgroundColor: theme.accent, opacity: hasErrors || submitting ? 0.55 : 1 },
          ]}>
          <Text style={[styles.primaryBtnText, { color: theme.onAccent }]}>
            {submitting ? 'Creating…' : 'Create account'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 12,
  },
  avatarCenter: {
    alignItems: 'center',
    gap: 6,
    paddingBottom: 4,
  },
  heading: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 4,
  },
  helper: {
    fontSize: 12,
    textAlign: 'center',
  },
  group: {
    gap: 5,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  textarea: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    fontSize: 14,
    minHeight: 80,
  },
  bioHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  counter: {
    fontSize: 12,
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
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  outlineBtn: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  outlineBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  softBtn: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  softBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  primaryBtn: {
    flex: 1,
    minWidth: 130,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
