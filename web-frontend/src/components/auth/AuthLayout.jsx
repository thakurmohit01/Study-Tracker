import { GraduationCap } from 'lucide-react';
import React, { useCallback } from 'react';

import { useAuth } from '../../context/AuthContext.jsx';

export function AuthLayout({ title, subtitle = '', children, footer = null }) {
  const { isSupabaseConfigured } = useAuth();

  // Keep focused registration/login fields visible above mobile soft keyboards
  const handleFocusCapture = useCallback((e) => {
    const el = e.target;
    if (!el || !['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return;
    if (typeof window !== 'undefined' && window.innerWidth <= 900) {
      setTimeout(() => {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 180);
    }
  }, []);

  return (
    <div className="auth-page" onFocusCapture={handleFocusCapture}>
      <div className="auth-card card">
        <div className="auth-brand">
          <div className="auth-logo-badge" aria-hidden="true">
            <GraduationCap size={24} />
          </div>
          <span className="auth-brand-name">StudyFlow</span>
        </div>

        <div className="auth-header">
          <h1 className="auth-title">{title}</h1>
          {subtitle && <p className="auth-subtitle">{subtitle}</p>}
        </div>

        {children}

        {!isSupabaseConfigured && (
          <div className="auth-demo-note">
            Local demo mode: accounts are stored hashed in this browser&apos;s storage for local/demo use only.
          </div>
        )}

        {footer && <div className="auth-footer">{footer}</div>}
      </div>
    </div>
  );
}
