import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '../../constants/Theme';
import { getDefaultProfileFields, useAuth } from '../../context/AuthContext';
import { useStudy } from '../../context/StudyContext';
import { SignUpStepAccount } from './SignUpStepAccount';
import { SignUpStepProfile } from './SignUpStepProfile';

export function SignUpForm({ onSwitchToLogin }) {
  const theme = useAppTheme();
  const { signUp } = useAuth();
  const { setDailyTargetMinutes } = useStudy();

  const [step, setStep] = useState(1);
  const [account, setAccount] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [profile, setProfile] = useState(() => {
    const defaults = getDefaultProfileFields();
    return {
      username: defaults.username,
      phone: defaults.phone,
      dob: defaults.dob,
      institution: defaults.institution,
      course: defaults.course,
      yearOrSemester: defaults.yearOrSemester,
      preparingFor: defaults.preparingFor,
      cityCountry: defaults.cityCountry,
      timezone: defaults.timezone,
      dailyTargetHours: defaults.dailyTargetHours,
      bio: defaults.bio,
    };
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmEmailSent, setConfirmEmailSent] = useState('');

  const handleAccountChange = (field, value) => {
    setAccount((prev) => ({ ...prev, [field]: value }));
    setFormError('');
  };

  const handleProfileChange = (field, value) => {
    setProfile((prev) => ({ ...prev, [field]: value }));
    setFormError('');
  };

  const submitAccount = async (includeProfileFields) => {
    if (submitting) return;
    setSubmitting(true);
    setFormError('');

    const payloadProfile = includeProfileFields
      ? { fullName: account.fullName, ...profile }
      : {
          fullName: account.fullName,
          timezone: profile.timezone,
          dailyTargetHours: 5,
        };

    const res = await signUp({
      email: account.email,
      password: account.password,
      profile: payloadProfile,
    });

    setSubmitting(false);

    if (res.error) {
      setFormError(res.error);
      return;
    }

    const hours = Number(payloadProfile.dailyTargetHours || 5);
    if (!Number.isNaN(hours) && hours >= 0.5 && hours <= 16) {
      setDailyTargetMinutes(Math.round(hours * 60));
    }

    if (res.requiresEmailConfirmation) {
      setConfirmEmailSent(account.email);
    }
  };

  if (confirmEmailSent) {
    return (
      <View style={styles.wrapper}>
        <View
          style={[
            styles.confirmBox,
            { backgroundColor: theme.successSoft, borderColor: theme.border },
          ]}>
          <Text style={[styles.confirmTitle, { color: theme.success }]}>
            Check your email to confirm your account
          </Text>
          <Text style={[styles.confirmBody, { color: theme.text }]}>
            We sent a confirmation link to {confirmEmailSent}. Confirm your email, then log in.
          </Text>
        </View>
        <Pressable
          onPress={onSwitchToLogin}
          style={[styles.primaryBtn, { backgroundColor: theme.accent }]}>
          <Text style={[styles.primaryBtnText, { color: theme.onAccent }]}>Go to Log in</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      <View style={styles.progressBlock}>
        <View style={styles.progressHeader}>
          <Text style={[styles.progressStep, { color: theme.accent }]}>Step {step} of 2</Text>
          <Text style={[styles.progressLabel, { color: theme.textMuted }]}>
            {step === 1 ? 'Account details' : 'Profile details'}
          </Text>
        </View>
        <View style={[styles.progressTrack, { backgroundColor: theme.cardMuted }]}>
          <View
            style={[
              styles.progressFill,
              { backgroundColor: theme.accent, width: step === 1 ? '50%' : '100%' },
            ]}
          />
        </View>
      </View>

      {step === 1 ? (
        <SignUpStepAccount
          values={account}
          onChange={handleAccountChange}
          onNext={() => setStep(2)}
        />
      ) : (
        <SignUpStepProfile
          fullName={account.fullName}
          values={profile}
          onChange={handleProfileChange}
          onBack={() => {
            setFormError('');
            setStep(1);
          }}
          onSkip={() => submitAccount(false)}
          onSubmit={() => submitAccount(true)}
          submitting={submitting}
          formError={formError}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 16,
  },
  progressBlock: {
    gap: 6,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressStep: {
    fontSize: 12,
    fontWeight: '700',
  },
  progressLabel: {
    fontSize: 12,
  },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  confirmBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  confirmTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  confirmBody: {
    fontSize: 13,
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
