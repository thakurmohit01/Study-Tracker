import React, { useState } from 'react';

import { useAuth } from '../../context/AuthContext.jsx';
import { validateEmail } from '../../utils/validation.js';

export function ForgotPassword({ onBack }) {
  const { sendPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmationMsg, setConfirmationMsg] = useState('');

  const emailErr = validateEmail(email);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched(true);
    setErrorMsg('');
    setConfirmationMsg('');
    if (emailErr || submitting) return;

    setSubmitting(true);
    const res = await sendPasswordReset(email);
    setSubmitting(false);

    if (res.error) {
      setErrorMsg(res.error);
    } else {
      setConfirmationMsg(res.message);
    }
  };

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <div className="field-group">
        <label className="field-label" htmlFor="reset-email">
          Email <span aria-hidden="true">*</span>
        </label>
        <input
          id="reset-email"
          className={`input ${touched && emailErr ? 'input-invalid' : ''}`.trim()}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onBlur={() => setTouched(true)}
          autoComplete="email"
          placeholder="you@example.com"
          aria-invalid={Boolean(touched && emailErr)}
          aria-describedby={touched && emailErr ? 'reset-email-error' : undefined}
        />
        {touched && emailErr && (
          <div id="reset-email-error" className="field-error" role="alert" aria-live="polite">
            {emailErr}
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="form-alert form-alert-error" role="alert" aria-live="polite">
          {errorMsg}
        </div>
      )}

      {confirmationMsg && (
        <div className="form-alert form-alert-success" role="status" aria-live="polite">
          {confirmationMsg}
        </div>
      )}

      <button type="submit" className="btn btn-primary btn-full" disabled={Boolean(emailErr) || submitting}>
        {submitting ? 'Sending…' : 'Send reset email'}
      </button>

      <button type="button" className="btn btn-outline btn-full" onClick={onBack}>
        Back to Log in
      </button>
    </form>
  );
}
