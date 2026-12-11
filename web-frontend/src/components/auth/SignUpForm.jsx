import React, { useState } from 'react';

import { getDefaultProfileFields, useAuth } from '../../context/AuthContext.jsx';
import { useStudy } from '../../context/StudyContext.jsx';
import { SignUpStepAccount } from './SignUpStepAccount.jsx';
import { SignUpStepProfile } from './SignUpStepProfile.jsx';

export function SignUpForm({ onSwitchToLogin }) {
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
      <div className="auth-form">
        <div className="form-alert form-alert-success" role="status" aria-live="polite">
          <strong>Check your email to confirm your account</strong>
          <div style={{ marginTop: 6 }}>
            We sent a confirmation link to <strong>{confirmEmailSent}</strong>. Confirm your email, then log in.
          </div>
        </div>
        <button type="button" className="btn btn-primary btn-full" onClick={onSwitchToLogin}>
          Go to Log in
        </button>
      </div>
    );
  }

  return (
    <div className="signup-wrapper">
      <div className="step-progress" aria-label={`Step ${step} of 2`}>
        <div className="step-progress-header">
          <span className="step-progress-text">Step {step} of 2</span>
          <span className="step-progress-sub">
            {step === 1 ? 'Account details' : 'Profile details'}
          </span>
        </div>
        <div className="step-progress-track">
          <div className="step-progress-fill" style={{ width: step === 1 ? '50%' : '100%' }} />
        </div>
      </div>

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
    </div>
  );
}
