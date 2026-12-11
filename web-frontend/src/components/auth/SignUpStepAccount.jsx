import React, { useState } from 'react';

import {
  validateConfirmPassword,
  validateEmail,
  validateFullName,
  validatePassword,
} from '../../utils/validation.js';
import { LetterAvatar } from '../LetterAvatar.jsx';
import { PasswordInput } from './PasswordInput.jsx';

export function SignUpStepAccount({ values, onChange, onNext }) {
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

  const handleSubmit = (e) => {
    e.preventDefault();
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
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <div className="avatar-preview-center">
        <LetterAvatar name={values.fullName} size="lg" />
      </div>

      <div className="field-group">
        <label className="field-label" htmlFor="signup-fullname">
          Full name <span aria-hidden="true">*</span>
        </label>
        <input
          id="signup-fullname"
          className={`input ${touched.fullName && fullNameErr ? 'input-invalid' : ''}`.trim()}
          type="text"
          value={values.fullName}
          onChange={(e) => onChange('fullName', e.target.value)}
          onBlur={() => setTouched((t) => ({ ...t, fullName: true }))}
          autoComplete="name"
          placeholder="e.g., Alex Morgan"
          maxLength={60}
          aria-invalid={Boolean(touched.fullName && fullNameErr)}
          aria-describedby={touched.fullName && fullNameErr ? 'signup-fullname-error' : undefined}
        />
        {touched.fullName && fullNameErr && (
          <div id="signup-fullname-error" className="field-error" role="alert" aria-live="polite">
            {fullNameErr}
          </div>
        )}
      </div>

      <div className="field-group">
        <label className="field-label" htmlFor="signup-email">
          Email <span aria-hidden="true">*</span>
        </label>
        <input
          id="signup-email"
          className={`input ${touched.email && emailErr ? 'input-invalid' : ''}`.trim()}
          type="email"
          value={values.email}
          onChange={(e) => onChange('email', e.target.value)}
          onBlur={() => setTouched((t) => ({ ...t, email: true }))}
          autoComplete="email"
          placeholder="you@example.com"
          aria-invalid={Boolean(touched.email && emailErr)}
          aria-describedby={touched.email && emailErr ? 'signup-email-error' : undefined}
        />
        {touched.email && emailErr && (
          <div id="signup-email-error" className="field-error" role="alert" aria-live="polite">
            {emailErr}
          </div>
        )}
      </div>

      <PasswordInput
        id="signup-password"
        label="Password"
        value={values.password}
        onChange={(e) => onChange('password', e.target.value)}
        onBlur={() => setTouched((t) => ({ ...t, password: true }))}
        autoComplete="new-password"
        placeholder="At least 8 characters"
        error={touched.password ? passwordErr : ''}
        showStrength
        required
      />

      <PasswordInput
        id="signup-confirm-password"
        label="Confirm password"
        value={values.confirmPassword}
        onChange={(e) => onChange('confirmPassword', e.target.value)}
        onBlur={() => setTouched((t) => ({ ...t, confirmPassword: true }))}
        autoComplete="new-password"
        placeholder="Re-enter your password"
        error={touched.confirmPassword ? confirmErr : ''}
        required
      />

      <button type="submit" className="btn btn-primary btn-full" disabled={!isValid}>
        Continue
      </button>
    </form>
  );
}
