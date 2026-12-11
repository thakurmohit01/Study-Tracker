import { Eye, EyeOff } from 'lucide-react';
import React, { useState } from 'react';

import { getPasswordStrength } from '../../utils/validation.js';

export function PasswordInput({
  id,
  label,
  value,
  onChange,
  onBlur,
  autoComplete = 'current-password',
  placeholder = '',
  error = '',
  showStrength = false,
  required = false,
}) {
  const [visible, setVisible] = useState(false);
  const strength = showStrength ? getPasswordStrength(value) : null;
  const errorId = `${id}-error`;

  return (
    <div className="field-group">
      <label className="field-label" htmlFor={id}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>

      <div className="password-wrap">
        <input
          id={id}
          className={`input password-input ${error ? 'input-invalid' : ''}`.trim()}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          autoComplete={autoComplete}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
        />
        <button
          type="button"
          className="password-toggle"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}>
          {visible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
        </button>
      </div>

      {showStrength && value.length > 0 && (
        <div className="strength-row" aria-live="polite">
          <div className="strength-track">
            <div className={`strength-fill strength-${strength}`} />
          </div>
          <span className={`strength-label strength-text-${strength}`}>
            Strength: {strength}
          </span>
        </div>
      )}

      {error && (
        <div id={errorId} className="field-error" role="alert" aria-live="polite">
          {error}
        </div>
      )}
    </div>
  );
}
