import { useEffect, useMemo, useState } from 'react';

import { normalizeUsername, validateUsername } from '../../../../shared/chat/validation.js';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  COMMON_TIMEZONES,
  validateDailyTargetHours,
  validateOptionalBio,
  validateOptionalPhone,
} from '../../utils/validation.js';
import { LetterAvatar } from '../LetterAvatar.jsx';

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
  const { checkUsernameAvailable } = useAuth();
  const [touched, setTouched] = useState({ username: false, phone: false, bio: false, dailyTargetHours: false });
  const [usernameStatus, setUsernameStatus] = useState('idle'); // idle | checking | available | taken

  const cleanUsername = normalizeUsername(values.username);
  const usernameErr = validateUsername(values.username, { required: false });
  const phoneErr = validateOptionalPhone(values.phone);
  const bioErr = validateOptionalBio(values.bio);
  const targetErr = validateDailyTargetHours(values.dailyTargetHours);
  const hasErrors = Boolean(
    usernameErr ||
    phoneErr ||
    bioErr ||
    targetErr ||
    (cleanUsername && usernameStatus === 'taken')
  );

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
  }, [cleanUsername, usernameErr, checkUsernameAvailable]);

  const timezoneOptions = useMemo(() => {
    if (!values.timezone || COMMON_TIMEZONES.includes(values.timezone)) {
      return COMMON_TIMEZONES;
    }
    return [values.timezone, ...COMMON_TIMEZONES];
  }, [values.timezone]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setTouched({ username: true, phone: true, bio: true, dailyTargetHours: true });
    if (hasErrors || submitting) return;
    onSubmit();
  };

  const usernameErrorText =
    (touched.username && usernameErr) ||
    (cleanUsername && usernameStatus === 'taken' ? 'That username is already taken.' : '');

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <div className="avatar-preview-center">
        <LetterAvatar name={fullName} size="lg" />
        <h2 className="step-heading">Tell us about yourself</h2>
        <p className="step-helper">
          All of this is optional. You can change it anytime in Profile.
        </p>
      </div>

      <div className="profile-fields-grid">
        <div className="field-group">
          <label className="field-label" htmlFor="signup-username">
            Username (recommended for Chat)
          </label>
          <div className="username-input-wrap">
            <span className="username-at-prefix" aria-hidden="true">@</span>
            <input
              id="signup-username"
              className={`input username-input-field ${usernameErrorText ? 'input-invalid' : ''}`.trim()}
              type="text"
              value={values.username}
              onChange={(e) => onChange('username', normalizeUsername(e.target.value))}
              onBlur={() => setTouched((t) => ({ ...t, username: true }))}
              autoComplete="username"
              maxLength={20}
              placeholder="alex_m"
              aria-invalid={Boolean(usernameErrorText)}
              aria-describedby="signup-username-hint"
            />
          </div>
          {usernameErrorText ? (
            <div id="signup-username-hint" className="field-error" role="alert" aria-live="polite">
              {usernameErrorText}
            </div>
          ) : cleanUsername ? (
            <div
              id="signup-username-hint"
              className={`field-hint ${usernameStatus === 'available' ? 'field-hint-success' : ''}`.trim()}
              aria-live="polite">
              {usernameStatus === 'checking'
                ? 'Checking availability…'
                : usernameStatus === 'available'
                  ? `@${cleanUsername} is available`
                  : 'Lowercase letters, numbers, underscores (3–20 chars)'}
            </div>
          ) : (
            <div id="signup-username-hint" className="field-hint">
              3–20 chars: a-z, 0-9, underscores. Needed for finding friends in Chat.
            </div>
          )}
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="signup-phone">
            Phone number
          </label>
          <input
            id="signup-phone"
            className={`input ${touched.phone && phoneErr ? 'input-invalid' : ''}`.trim()}
            type="tel"
            value={values.phone}
            onChange={(e) => onChange('phone', e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
            autoComplete="tel"
            placeholder="Digits only (7–15)"
            aria-invalid={Boolean(touched.phone && phoneErr)}
            aria-describedby={touched.phone && phoneErr ? 'signup-phone-error' : undefined}
          />
          {touched.phone && phoneErr && (
            <div id="signup-phone-error" className="field-error" role="alert" aria-live="polite">
              {phoneErr}
            </div>
          )}
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="signup-dob">
            Date of birth
          </label>
          <input
            id="signup-dob"
            className="input"
            type="date"
            value={values.dob}
            onChange={(e) => onChange('dob', e.target.value)}
            autoComplete="bday"
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="signup-institution">
            Institution / school / university
          </label>
          <input
            id="signup-institution"
            className="input"
            type="text"
            value={values.institution}
            onChange={(e) => onChange('institution', e.target.value)}
            placeholder="e.g., State University"
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="signup-course">
            Course or field of study
          </label>
          <input
            id="signup-course"
            className="input"
            type="text"
            value={values.course}
            onChange={(e) => onChange('course', e.target.value)}
            placeholder="e.g., Computer Science"
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="signup-year">
            Year or semester
          </label>
          <input
            id="signup-year"
            className="input"
            type="text"
            value={values.yearOrSemester}
            onChange={(e) => onChange('yearOrSemester', e.target.value)}
            placeholder="e.g., Year 3 / Sem 6"
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="signup-prep">
            Currently preparing for
          </label>
          <input
            id="signup-prep"
            className="input"
            type="text"
            value={values.preparingFor}
            onChange={(e) => onChange('preparingFor', e.target.value)}
            placeholder="e.g., GATE 2027, Semester exams"
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="signup-city">
            City / country
          </label>
          <input
            id="signup-city"
            className="input"
            type="text"
            value={values.cityCountry}
            onChange={(e) => onChange('cityCountry', e.target.value)}
            placeholder="e.g., Bengaluru, India"
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="signup-timezone">
            Time zone
          </label>
          <select
            id="signup-timezone"
            className="input"
            value={values.timezone}
            onChange={(e) => onChange('timezone', e.target.value)}>
            {timezoneOptions.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="signup-target">
            Daily study target (hours)
          </label>
          <input
            id="signup-target"
            className={`input ${touched.dailyTargetHours && targetErr ? 'input-invalid' : ''}`.trim()}
            type="number"
            min="0.5"
            max="16"
            step="0.5"
            value={values.dailyTargetHours}
            onChange={(e) => onChange('dailyTargetHours', e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, dailyTargetHours: true }))}
            aria-invalid={Boolean(touched.dailyTargetHours && targetErr)}
            aria-describedby={touched.dailyTargetHours && targetErr ? 'signup-target-error' : undefined}
          />
          {touched.dailyTargetHours && targetErr && (
            <div id="signup-target-error" className="field-error" role="alert" aria-live="polite">
              {targetErr}
            </div>
          )}
        </div>
      </div>

      <div className="field-group">
        <div className="row-between">
          <label className="field-label" htmlFor="signup-bio">
            Short bio
          </label>
          <span className="bio-counter">{values.bio.length}/160</span>
        </div>
        <textarea
          id="signup-bio"
          className={`textarea ${touched.bio && bioErr ? 'input-invalid' : ''}`.trim()}
          rows={3}
          value={values.bio}
          onChange={(e) => onChange('bio', e.target.value)}
          onBlur={() => setTouched((t) => ({ ...t, bio: true }))}
          maxLength={160}
          placeholder="A short note about your study goals..."
          aria-invalid={Boolean(touched.bio && bioErr)}
          aria-describedby={touched.bio && bioErr ? 'signup-bio-error' : undefined}
        />
        {touched.bio && bioErr && (
          <div id="signup-bio-error" className="field-error" role="alert" aria-live="polite">
            {bioErr}
          </div>
        )}
      </div>

      {formError && (
        <div className="form-alert form-alert-error" role="alert" aria-live="polite">
          {formError}
        </div>
      )}

      <div className="signup-actions-row">
        <button type="button" className="btn btn-outline" onClick={onBack} disabled={submitting}>
          Back
        </button>
        <button type="button" className="btn btn-soft" onClick={onSkip} disabled={submitting}>
          Skip for now
        </button>
        <button
          type="submit"
          className="btn btn-primary"
          style={{ flex: 1 }}
          disabled={hasErrors || submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </div>
    </form>
  );
}
