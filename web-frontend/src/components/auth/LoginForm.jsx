import React, { useState } from 'react';

import { useAuth } from '../../context/AuthContext.jsx';
import { validateEmail, validatePassword } from '../../utils/validation.js';
import { PasswordInput } from './PasswordInput.jsx';

export function LoginForm({ onForgotPassword }) {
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

  const handleSubmit = async (e) => {
    e.preventDefault();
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
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <div className="field-group">
        <label className="field-label" htmlFor="login-email">
          Email <span aria-hidden="true">*</span>
        </label>
        <input
          id="login-email"
          className={`input ${touched.email && emailErr ? 'input-invalid' : ''}`.trim()}
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setFormError('');
          }}
          onBlur={() => setTouched((t) => ({ ...t, email: true }))}
          autoComplete="email"
          placeholder="you@example.com"
          aria-invalid={Boolean(touched.email && emailErr)}
          aria-describedby={touched.email && emailErr ? 'login-email-error' : undefined}
        />
        {touched.email && emailErr && (
          <div id="login-email-error" className="field-error" role="alert" aria-live="polite">
            {emailErr}
          </div>
        )}
      </div>

      <PasswordInput
        id="login-password"
        label="Password"
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
          setFormError('');
        }}
        onBlur={() => setTouched((t) => ({ ...t, password: true }))}
        autoComplete="current-password"
        placeholder="Enter your password"
        error={touched.password ? passwordErr : ''}
        required
      />

      <div className="row-between">
        <label className="checkbox-label" htmlFor="login-remember">
          <input
            id="login-remember"
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
          />
          <span>Remember me</span>
        </label>

        <button type="button" className="link-btn" onClick={onForgotPassword}>
          Forgot password?
        </button>
      </div>

      {formError && (
        <div className="form-alert form-alert-error" role="alert" aria-live="polite">
          {formError}
        </div>
      )}

      <button
        type="submit"
        className="btn btn-primary btn-full"
        disabled={!isValid || submitting}>
        {submitting ? 'Logging in…' : 'Log in'}
      </button>
    </form>
  );
}
