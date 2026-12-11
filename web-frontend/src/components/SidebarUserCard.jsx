import { ChevronUp, LogOut, User } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { useAuth } from '../context/AuthContext.jsx';
import { LetterAvatar } from './LetterAvatar.jsx';

export function SidebarUserCard({ isActive, onOpenProfile }) {
  const { user, logOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const itemRefs = useRef([]);

  useEffect(() => {
    if (!menuOpen) return;

    const handleClickOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (menuOpen) {
      requestAnimationFrame(() => {
        itemRefs.current[0]?.focus();
      });
    }
  }, [menuOpen]);

  if (!user) return null;

  const displayName = user.fullName || user.username || user.email;

  const handleMenuKeyDown = (e, index) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      itemRefs.current[(index + 1) % 2]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      itemRefs.current[(index + 1) % 2]?.focus();
    } else if (e.key === 'Tab') {
      setMenuOpen(false);
    }
  };

  const handleTriggerKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setMenuOpen((prev) => !prev);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setMenuOpen(true);
    }
  };

  return (
    <div className="sidebar-user-wrap" ref={wrapRef}>
      {menuOpen && (
        <div className="profile-popover-menu" role="menu" aria-label="Profile options">
          <button
            ref={(el) => {
              itemRefs.current[0] = el;
            }}
            type="button"
            role="menuitem"
            className="profile-popover-item"
            onKeyDown={(e) => handleMenuKeyDown(e, 0)}
            onClick={() => {
              setMenuOpen(false);
              onOpenProfile();
            }}>
            <User size={15} aria-hidden="true" />
            <span>View profile</span>
          </button>
          <button
            ref={(el) => {
              itemRefs.current[1] = el;
            }}
            type="button"
            role="menuitem"
            className="profile-popover-item profile-popover-danger"
            onKeyDown={(e) => handleMenuKeyDown(e, 1)}
            onClick={() => {
              setMenuOpen(false);
              logOut();
            }}>
            <LogOut size={15} aria-hidden="true" />
            <span>Log out</span>
          </button>
        </div>
      )}

      <div className={`sidebar-user-card ${isActive ? 'active' : ''}`.trim()}>
        <button
          type="button"
          className="sidebar-user-main"
          onClick={onOpenProfile}
          aria-current={isActive ? 'page' : undefined}
          title={displayName}>
          <LetterAvatar name={user.fullName || user.username} size="md" />
          <div className="sidebar-user-info">
            <span className="sidebar-user-name">{displayName}</span>
            <span className="sidebar-user-email">{user.email}</span>
          </div>
        </button>

        <button
          ref={triggerRef}
          type="button"
          className="sidebar-user-chevron"
          aria-label="Open profile menu"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
          onKeyDown={handleTriggerKeyDown}>
          <ChevronUp
            size={16}
            aria-hidden="true"
            style={{
              transform: menuOpen ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.15s ease',
            }}
          />
        </button>
      </div>
    </div>
  );
}
