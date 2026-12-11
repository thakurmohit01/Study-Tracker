import { AtSign } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { normalizeUsername, validateUsername } from '../../../../shared/chat/validation.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDialogA11y } from '../../hooks/useDialogA11y.js';

export function UsernameSetupDialog({ isOpen }) {
  const { checkUsernameAvailable, setMyUsername } = useAuth();
  const [username, setUsername] = useState('');
  const [touched, setTouched] = useState(false);
  const [status, setStatus] = useState('idle'); // idle | checking | available | taken
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const dialogRef = useDialogA11y({ isOpen, allowClose: false });

  const clean = normalizeUsername(username);
  const validationErr = validateUsername(clean, { required: true });

  useEffect(() => {
    if (!clean || validationErr) {
      setStatus('idle');
      return;
    }
    let cancelled = false;
    setStatus('checking');
    const timer = setTimeout(async () => {
      try {
        const available = await checkUsernameAvailable(clean);
        if (!cancelled) {
          setStatus(available ? 'available' : 'taken');
        }
      } catch {
        if (!cancelled) setStatus('idle');
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [clean, validationErr, checkUsernameAvailable]);

  if (!isOpen) return null;

  const isTaken = status === 'taken';
  const showError = (touched && validationErr) || (isTaken ? 'That username is already taken.' : '');
  const canSubmit = Boolean(clean && !validationErr && status === 'available' && !submitting);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (!canSubmit) return;
    setSubmitting(true);
    setSubmitError('');
    const res = await setMyUsername(clean);
    setSubmitting(false);
    if (res?.error) {
      setSubmitError(res.error);
    }
  };

  return (
    <div className="chat-modal-backdrop">
      <div
        ref={dialogRef}
        className="chat-modal card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="username-setup-title"
        tabIndex={-1}>
        <div className="chat-modal-header">
          <div className="chat-modal-title-wrap">
            <span className="chat-modal-icon" aria-hidden="true">
              <AtSign size={18} />
            </span>
            <div>
              <h2 id="username-setup-title" className="chat-modal-title">
                Choose your username
              </h2>
              <p className="muted chat-modal-subtitle">
                Friends search and invite you using your @username.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="chat-modal-body" noValidate>
          <div className="field-group">
            <label className="field-label" htmlFor="setup-username-input">
              Username
            </label>
            <div className="username-input-wrap">
              <span className="username-at-prefix" aria-hidden="true">@</span>
              <input
                id="setup-username-input"
                type="text"
                className={`input username-input-field ${showError ? 'input-invalid' : ''}`.trim()}
                value={username}
                onChange={(e) => {
                  setUsername(normalizeUsername(e.target.value));
                  setSubmitError('');
                }}
                onBlur={() => setTouched(true)}
                placeholder="alex_m"
                maxLength={20}
                autoComplete="username"
                aria-invalid={Boolean(showError)}
                aria-describedby="setup-username-feedback"
              />
            </div>

            {showError ? (
              <div id="setup-username-feedback" className="field-error" role="alert" aria-live="polite">
                {showError}
              </div>
            ) : clean && status === 'checking' ? (
              <div id="setup-username-feedback" className="field-hint" aria-live="polite">
                Checking availability…
              </div>
            ) : clean && status === 'available' ? (
              <div
                id="setup-username-feedback"
                className="field-hint field-hint-success"
                aria-live="polite">
                @{clean} is available
              </div>
            ) : (
              <div id="setup-username-feedback" className="field-hint">
                3–20 characters, lowercase letters, numbers, and underscores, starting with a letter.
              </div>
            )}
          </div>

          {submitError && (
            <div className="form-alert form-alert-error" role="alert" aria-live="polite">
              {submitError}
            </div>
          )}

          <div className="chat-modal-actions">
            <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
              {submitting ? 'Saving…' : 'Continue to Chat'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
