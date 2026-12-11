import { Palette, Save } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { normalizeUsername, validateUsername } from '../../shared/chat/validation';
import { LetterAvatar } from '../components/LetterAvatar';
import { TimezonePicker } from '../components/TimezonePicker';
import { PageContainer } from '../components/ui/PageContainer';
import { useAppTheme, useThemeMode } from '../constants/Theme';
import { useAuth } from '../context/AuthContext';
import { useStudy } from '../context/StudyContext';
import {
  getDefaultTimezone,
  validateDailyTargetHours,
  validateFullName,
  validateOptionalBio,
  validateOptionalPhone,
} from '../utils/validation';

export default function ProfileScreen() {
  const theme = useAppTheme();
  const { themeMode, setThemeMode } = useThemeMode();
  const { user, updateProfile, checkUsernameAvailable } = useAuth();
  const { setDailyTargetMinutes } = useStudy();

  const [form, setForm] = useState({
    fullName: '',
    username: '',
    phone: '',
    dob: '',
    institution: '',
    course: '',
    yearOrSemester: '',
    preparingFor: '',
    cityCountry: '',
    timezone: getDefaultTimezone(),
    dailyTargetHours: '5',
    bio: '',
  });
  const [touched, setTouched] = useState({
    fullName: false,
    username: false,
    phone: false,
    bio: false,
    dailyTargetHours: false,
  });
  const [usernameStatus, setUsernameStatus] = useState('idle');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!user) return;
    setForm({
      fullName: user.fullName || '',
      username: user.username || '',
      phone: user.phone || '',
      dob: user.dob || '',
      institution: user.institution || '',
      course: user.course || '',
      yearOrSemester: user.yearOrSemester || '',
      preparingFor: user.preparingFor || '',
      cityCountry: user.cityCountry || '',
      timezone: user.timezone || getDefaultTimezone(),
      dailyTargetHours: String(user.dailyTargetHours ?? 5),
      bio: user.bio || '',
    });
  }, [user]);

  const cleanUsername = normalizeUsername(form.username);
  const currentCleanUsername = normalizeUsername(user?.username);
  const usernameErr = validateUsername(form.username, { required: false });

  useEffect(() => {
    if (!cleanUsername || usernameErr || cleanUsername === currentCleanUsername) {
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
  }, [cleanUsername, currentCleanUsername, usernameErr, checkUsernameAvailable]);

  if (!user) return null;

  const fullNameErr = validateFullName(form.fullName);
  const phoneErr = validateOptionalPhone(form.phone);
  const bioErr = validateOptionalBio(form.bio);
  const targetErr = validateDailyTargetHours(form.dailyTargetHours);
  const usernameTaken = Boolean(cleanUsername && cleanUsername !== currentCleanUsername && usernameStatus === 'taken');
  const usernameDisplayErr = (touched.username && usernameErr) || (usernameTaken ? 'That username is already taken.' : '');
  const hasErrors = Boolean(fullNameErr || usernameErr || usernameTaken || phoneErr || bioErr || targetErr);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setStatusMsg('');
    setErrorMsg('');
  };

  const handleSave = async () => {
    setTouched({ fullName: true, username: true, phone: true, bio: true, dailyTargetHours: true });
    if (hasErrors || saving) return;

    setSaving(true);
    setStatusMsg('');
    setErrorMsg('');
    const res = await updateProfile(form);
    setSaving(false);

    if (res.error) {
      setErrorMsg(res.error);
      return;
    }

    const hours = Number(form.dailyTargetHours || 5);
    if (!Number.isNaN(hours) && hours >= 0.5 && hours <= 16) {
      setDailyTargetMinutes(Math.round(hours * 60));
    }
    setStatusMsg('Profile updated.');
  };

  return (
    <PageContainer>
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.headerRow}>
          <LetterAvatar name={form.fullName || form.username} size="lg" />
          <View style={styles.headerMeta}>
            <Text style={[styles.headerName, { color: theme.text }]}>
              {form.fullName.trim() || user.email}
            </Text>
            <Text style={[styles.headerEmail, { color: theme.textMuted }]}>{user.email}</Text>
            <Text style={[styles.headerNote, { color: theme.textMuted }]}>
              Saved locally on this device (demo/local mode). Updating your name updates your avatar everywhere.
            </Text>
          </View>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.sectionTitleRow}>
          <Palette size={18} color={theme.accent} />
          <Text style={[styles.cardTitle, { color: theme.text }]}>Theme Appearance</Text>
        </View>
        <View style={styles.themeRow}>
          <Pressable
            onPress={() => setThemeMode('gruvbox')}
            style={[
              styles.themeChip,
              {
                backgroundColor: themeMode === 'gruvbox' ? theme.accentSoft : theme.cardMuted,
                borderColor: themeMode === 'gruvbox' ? theme.accent : theme.border,
              },
            ]}>
            <Text
              style={[
                styles.themeChipText,
                { color: themeMode === 'gruvbox' ? theme.accent : theme.text },
              ]}>
              Dark
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setThemeMode('light')}
            style={[
              styles.themeChip,
              {
                backgroundColor: themeMode === 'light' ? theme.accentSoft : theme.cardMuted,
                borderColor: themeMode === 'light' ? theme.accent : theme.border,
              },
            ]}>
            <Text
              style={[
                styles.themeChipText,
                { color: themeMode === 'light' ? theme.accent : theme.text },
              ]}>
              Light
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>Personal & Study Details</Text>

        <View style={styles.group}>
          <Text style={[styles.label, { color: theme.text }]}>Full name *</Text>
          <TextInput
            value={form.fullName}
            onChangeText={(v) => handleChange('fullName', v)}
            onBlur={() => setTouched((t) => ({ ...t, fullName: true }))}
            autoComplete="name"
            maxLength={60}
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
          <Text style={[styles.label, { color: theme.text }]}>Username (used for Chat)</Text>
          <View
            style={[
              styles.input,
              {
                flexDirection: 'row',
                alignItems: 'center',
                paddingVertical: 0,
                backgroundColor: theme.inputBg,
                borderColor: usernameDisplayErr ? theme.danger : theme.border,
              },
            ]}>
            <Text style={{ color: theme.textMuted, fontWeight: '700', marginRight: 4 }}>@</Text>
            <TextInput
              value={form.username}
              onChangeText={(v) => handleChange('username', normalizeUsername(v))}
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
          {usernameDisplayErr ? (
            <Text style={[styles.errorText, { color: theme.danger }]}>{usernameDisplayErr}</Text>
          ) : cleanUsername && cleanUsername !== currentCleanUsername ? (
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
              Shown as @{cleanUsername || 'username'} to friends in Chat.
            </Text>
          )}
        </View>

        <View style={styles.group}>
          <Text style={[styles.label, { color: theme.text }]}>Phone number</Text>
          <TextInput
            value={form.phone}
            onChangeText={(v) => handleChange('phone', v)}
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
            value={form.dob}
            onChangeText={(v) => handleChange('dob', v)}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={theme.textMuted}
            style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border }]}
          />
        </View>

        <View style={styles.group}>
          <Text style={[styles.label, { color: theme.text }]}>Institution / school / university</Text>
          <TextInput
            value={form.institution}
            onChangeText={(v) => handleChange('institution', v)}
            style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border }]}
          />
        </View>

        <View style={styles.group}>
          <Text style={[styles.label, { color: theme.text }]}>Course or field of study</Text>
          <TextInput
            value={form.course}
            onChangeText={(v) => handleChange('course', v)}
            style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border }]}
          />
        </View>

        <View style={styles.group}>
          <Text style={[styles.label, { color: theme.text }]}>Year or semester</Text>
          <TextInput
            value={form.yearOrSemester}
            onChangeText={(v) => handleChange('yearOrSemester', v)}
            style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border }]}
          />
        </View>

        <View style={styles.group}>
          <Text style={[styles.label, { color: theme.text }]}>Currently preparing for</Text>
          <TextInput
            value={form.preparingFor}
            onChangeText={(v) => handleChange('preparingFor', v)}
            style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border }]}
          />
        </View>

        <View style={styles.group}>
          <Text style={[styles.label, { color: theme.text }]}>City / country</Text>
          <TextInput
            value={form.cityCountry}
            onChangeText={(v) => handleChange('cityCountry', v)}
            style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border }]}
          />
        </View>

        <View style={styles.group}>
          <Text style={[styles.label, { color: theme.text }]}>Time zone</Text>
          <TimezonePicker
            value={form.timezone}
            onChange={(tz) => handleChange('timezone', tz)}
          />
        </View>

        <View style={styles.group}>
          <Text style={[styles.label, { color: theme.text }]}>Daily study target (hours)</Text>
          <TextInput
            value={form.dailyTargetHours}
            onChangeText={(v) => handleChange('dailyTargetHours', v)}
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
            <Text style={[styles.counter, { color: theme.textMuted }]}>{form.bio.length}/160</Text>
          </View>
          <TextInput
            value={form.bio}
            onChangeText={(v) => handleChange('bio', v)}
            onBlur={() => setTouched((t) => ({ ...t, bio: true }))}
            multiline
            numberOfLines={3}
            maxLength={160}
            textAlignVertical="top"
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

        {!!errorMsg && (
          <View style={[styles.alertBox, { backgroundColor: theme.dangerSoft, borderColor: theme.border }]}>
            <Text style={[styles.alertText, { color: theme.danger }]}>{errorMsg}</Text>
          </View>
        )}
        {!!statusMsg && (
          <View style={[styles.alertBox, { backgroundColor: theme.successSoft, borderColor: theme.border }]}>
            <Text style={[styles.alertText, { color: theme.success }]}>{statusMsg}</Text>
          </View>
        )}

        <Pressable
          onPress={handleSave}
          disabled={hasErrors || saving}
          style={[
            styles.saveBtn,
            { backgroundColor: theme.accent, opacity: hasErrors || saving ? 0.55 : 1 },
          ]}>
          <Save size={16} color={theme.onAccent} />
          <Text style={[styles.saveBtnText, { color: theme.onAccent }]}>
            {saving ? 'Saving…' : 'Save profile'}
          </Text>
        </Pressable>
      </View>
    </PageContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 16,
  },
  headerMeta: {
    flex: 1,
    minWidth: 180,
    gap: 3,
  },
  headerName: {
    fontSize: 20,
    fontWeight: '800',
  },
  headerEmail: {
    fontSize: 13,
  },
  headerNote: {
    fontSize: 12,
    marginTop: 4,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  themeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  themeChip: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  themeChipText: {
    fontSize: 13,
    fontWeight: '700',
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
    minHeight: 84,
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
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 10,
    paddingVertical: 13,
    marginTop: 4,
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
