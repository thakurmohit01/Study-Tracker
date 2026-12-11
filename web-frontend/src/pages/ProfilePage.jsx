import { Save } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

import { normalizeUsername, validateUsername } from '../../../shared/chat/validation.js';
import { LetterAvatar } from '../components/LetterAvatar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useStudy } from '../context/StudyContext.jsx';
import {
  COMMON_TIMEZONES,
  getDefaultTimezone,
  validateDailyTargetHours,
  validateFullName,
  validateOptionalBio,
  validateOptionalPhone,
} from '../utils/validation.js';

export function ProfilePage() {
  const { user, updateProfile, checkUsernameAvailable, isSupabaseConfigured } = useAuth();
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
    dailyTargetHours: 5,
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
      dailyTargetHours: user.dailyTargetHours ?? 5,
      bio: user.bio || '',
    });
  }, [user]);

  const timezoneOptions = useMemo(() => {
    if (!form.timezone || COMMON_TIMEZONES.includes(form.timezone)) {
      return COMMON_TIMEZONES;
    }
    return [form.timezone, ...COMMON_TIMEZONES];
  }, [form.timezone]);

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
        if (!cancelled) {
          setUsernameStatus(available ? 'available' : 'taken');
        }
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

  const handleSave = async (e) => {
    e.preventDefault();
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
    <>
      <h1 style={{ margin: 0, fontSize: 26 }}>Profile</h1>

      <div className="card">
        <div className="profile-header">
          <LetterAvatar name={form.fullName || form.username} size="lg" />
          <div className="profile-header-meta">
            <h2 className="profile-header-name">{form.fullName.trim() || user.email}</h2>
            <div className="profile-header-email">{user.email}</div>
            <div className="profile-header-note">
              {isSupabaseConfigured
                ? 'Synced with your Supabase account. Updating your name updates your avatar everywhere.'
                : 'Saved locally in your browser (demo/local mode). Updating your name updates your avatar everywhere.'}
            </div>
          </div>
        </div>
      </div>

      <form className="card" onSubmit={handleSave} noValidate>
        <strong>Personal & Study Details</strong>

        <div className="profile-fields-grid">
          <div className="field-group">
            <label className="field-label" htmlFor="profile-fullname">
              Full name <span aria-hidden="true">*</span>
            </label>
            <input
              id="profile-fullname"
              className={`input ${touched.fullName && fullNameErr ? 'input-invalid' : ''}`.trim()}
              type="text"
              value={form.fullName}
              onChange={(e) => handleChange('fullName', e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, fullName: true }))}
              autoComplete="name"
              maxLength={60}
              aria-invalid={Boolean(touched.fullName && fullNameErr)}
              aria-describedby={touched.fullName && fullNameErr ? 'profile-fullname-error' : undefined}
            />
            {touched.fullName && fullNameErr && (
              <div id="profile-fullname-error" className="field-error" role="alert" aria-live="polite">
                {fullNameErr}
              </div>
            )}
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="profile-username">
              Username (used for Chat)
            </label>
            <div className="username-input-wrap">
              <span className="username-at-prefix" aria-hidden="true">@</span>
              <input
                id="profile-username"
                className={`input username-input-field ${usernameDisplayErr ? 'input-invalid' : ''}`.trim()}
                type="text"
                value={form.username}
                onChange={(e) => handleChange('username', normalizeUsername(e.target.value))}
                onBlur={() => setTouched((t) => ({ ...t, username: true }))}
                autoComplete="username"
                maxLength={20}
                placeholder="alex_m"
                aria-invalid={Boolean(usernameDisplayErr)}
                aria-describedby="profile-username-hint"
              />
            </div>
            {usernameDisplayErr ? (
              <div id="profile-username-hint" className="field-error" role="alert" aria-live="polite">
                {usernameDisplayErr}
              </div>
            ) : cleanUsername && cleanUsername !== currentCleanUsername ? (
              <div
                id="profile-username-hint"
                className={`field-hint ${usernameStatus === 'available' ? 'field-hint-success' : ''}`.trim()}
                aria-live="polite">
                {usernameStatus === 'checking'
                  ? 'Checking availability…'
                  : usernameStatus === 'available'
                  ? `@${cleanUsername} is available`
                  : '3–20 chars: lowercase letters, numbers, underscores'}
              </div>
            ) : (
              <div id="profile-username-hint" className="field-hint">
                Shown as @{cleanUsername || 'username'} to friends in Chat.
              </div>
            )}
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="profile-phone">
              Phone number
            </label>
            <input
              id="profile-phone"
              className={`input ${touched.phone && phoneErr ? 'input-invalid' : ''}`.trim()}
              type="tel"
              value={form.phone}
              onChange={(e) => handleChange('phone', e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
              autoComplete="tel"
              placeholder="Digits only (7–15)"
              aria-invalid={Boolean(touched.phone && phoneErr)}
              aria-describedby={touched.phone && phoneErr ? 'profile-phone-error' : undefined}
            />
            {touched.phone && phoneErr && (
              <div id="profile-phone-error" className="field-error" role="alert" aria-live="polite">
                {phoneErr}
              </div>
            )}
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="profile-dob">
              Date of birth
            </label>
            <input
              id="profile-dob"
              className="input"
              type="date"
              value={form.dob}
              onChange={(e) => handleChange('dob', e.target.value)}
              autoComplete="bday"
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="profile-institution">
              Institution / school / university
            </label>
            <input
              id="profile-institution"
              className="input"
              type="text"
              value={form.institution}
              onChange={(e) => handleChange('institution', e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="profile-course">
              Course or field of study
            </label>
            <input
              id="profile-course"
              className="input"
              type="text"
              value={form.course}
              onChange={(e) => handleChange('course', e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="profile-year">
              Year or semester
            </label>
            <input
              id="profile-year"
              className="input"
              type="text"
              value={form.yearOrSemester}
              onChange={(e) => handleChange('yearOrSemester', e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="profile-prep">
              Currently preparing for
            </label>
            <input
              id="profile-prep"
              className="input"
              type="text"
              value={form.preparingFor}
              onChange={(e) => handleChange('preparingFor', e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="profile-city">
              City / country
            </label>
            <input
              id="profile-city"
              className="input"
              type="text"
              value={form.cityCountry}
              onChange={(e) => handleChange('cityCountry', e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="profile-timezone">
              Time zone
            </label>
            <select
              id="profile-timezone"
              className="input"
              value={form.timezone}
              onChange={(e) => handleChange('timezone', e.target.value)}>
              {timezoneOptions.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="profile-target">
              Daily study target (hours)
            </label>
            <input
              id="profile-target"
              className={`input ${touched.dailyTargetHours && targetErr ? 'input-invalid' : ''}`.trim()}
              type="number"
              min="0.5"
              max="16"
              step="0.5"
              value={form.dailyTargetHours}
              onChange={(e) => handleChange('dailyTargetHours', e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, dailyTargetHours: true }))}
              aria-invalid={Boolean(touched.dailyTargetHours && targetErr)}
              aria-describedby={touched.dailyTargetHours && targetErr ? 'profile-target-error' : undefined}
            />
            {touched.dailyTargetHours && targetErr && (
              <div id="profile-target-error" className="field-error" role="alert" aria-live="polite">
                {targetErr}
              </div>
            )}
          </div>
        </div>

        <div className="field-group">
          <div className="row-between">
            <label className="field-label" htmlFor="profile-bio">
              Short bio
            </label>
            <span className="bio-counter">{form.bio.length}/160</span>
          </div>
          <textarea
            id="profile-bio"
            className={`textarea ${touched.bio && bioErr ? 'input-invalid' : ''}`.trim()}
            rows={3}
            value={form.bio}
            onChange={(e) => handleChange('bio', e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, bio: true }))}
            maxLength={160}
            aria-invalid={Boolean(touched.bio && bioErr)}
            aria-describedby={touched.bio && bioErr ? 'profile-bio-error' : undefined}
          />
          {touched.bio && bioErr && (
            <div id="profile-bio-error" className="field-error" role="alert" aria-live="polite">
              {bioErr}
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="form-alert form-alert-error" role="alert" aria-live="polite">
            {errorMsg}
          </div>
        )}
        {statusMsg && (
          <div className="form-alert form-alert-success" role="status" aria-live="polite">
            {statusMsg}
          </div>
        )}

        <button type="submit" className="btn btn-primary" disabled={hasErrors || saving}>
          <Save size={16} aria-hidden="true" />
          {saving ? 'Saving…' : 'Save profile'}
        </button>
      </form>
    </>
  );
}
