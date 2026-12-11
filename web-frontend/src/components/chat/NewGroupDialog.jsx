import { Plus, Search, Users, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import {
  normalizeUsername,
  validateGroupName,
  validateUsername,
} from '../../../../shared/chat/validation.js';
import { useDialogA11y } from '../../hooks/useDialogA11y.js';
import { chatService, mapChatError } from '../../services/chatService.js';
import { LetterAvatar } from '../LetterAvatar.jsx';

const MAX_INVITEES = 49; // creator + 49 = 50 max members

export function NewGroupDialog({ isOpen, onClose, friends, onCreateGroup }) {
  const [name, setName] = useState('');
  const [touchedName, setTouchedName] = useState(false);
  const [inviteQuery, setInviteQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selectedUsers, setSelectedUsers] = useState([]); // Array<{ username, display_name }>
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const dialogRef = useDialogA11y({ isOpen, onClose });

  useEffect(() => {
    if (!isOpen) {
      setName('');
      setTouchedName(false);
      setInviteQuery('');
      setResults([]);
      setSelectedUsers([]);
      setError('');
    }
  }, [isOpen]);

  const cleanQuery = normalizeUsername(inviteQuery);

  useEffect(() => {
    if (!isOpen || cleanQuery.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const rows = await chatService.searchUsers(cleanQuery);
        if (!cancelled) setResults(rows);
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 280);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, cleanQuery]);

  if (!isOpen) return null;

  const nameErr = validateGroupName(name);
  const canAddMore = selectedUsers.length < MAX_INVITEES;
  const isSelected = (uname) => selectedUsers.some((u) => u.username === uname);

  const toggleSelect = (userObj) => {
    const uname = normalizeUsername(userObj.username);
    if (!uname) return;
    if (isSelected(uname)) {
      setSelectedUsers((prev) => prev.filter((u) => u.username !== uname));
      return;
    }
    if (!canAddMore) {
      setError('Groups are limited to 50 members.');
      return;
    }
    setError('');
    setSelectedUsers((prev) => [
      ...prev,
      { username: uname, display_name: userObj.display_name || `@${uname}` },
    ]);
  };

  const handleAddExactUsername = () => {
    const err = validateUsername(cleanQuery, { required: true });
    if (err) {
      setError(err);
      return;
    }
    if (!isSelected(cleanQuery)) {
      toggleSelect({ username: cleanQuery, display_name: `@${cleanQuery}` });
      setInviteQuery('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouchedName(true);
    if (nameErr || submitting) return;

    setSubmitting(true);
    setError('');
    try {
      await onCreateGroup(
        name.trim(),
        selectedUsers.map((u) => u.username)
      );
      onClose();
    } catch (err) {
      setError(mapChatError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmit = !nameErr && !submitting;

  return (
    <div
      className="chat-modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}>
      <div
        ref={dialogRef}
        className="chat-modal chat-modal-wide card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-group-title"
        tabIndex={-1}>
        <div className="chat-modal-header">
          <div className="chat-modal-title-wrap">
            <span className="chat-modal-icon" aria-hidden="true">
              <Users size={18} />
            </span>
            <div>
              <h2 id="new-group-title" className="chat-modal-title">
                New study group
              </h2>
              <p className="muted chat-modal-subtitle">
                Invited people receive an invite and join after accepting.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-xs chat-icon-btn"
            onClick={onClose}
            aria-label="Close New group dialog">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="chat-modal-body chat-modal-scroll-body" noValidate>
          <div className="field-group">
            <label className="field-label" htmlFor="new-group-name">
              Group name <span className="req-star">*</span>
            </label>
            <input
              id="new-group-name"
              type="text"
              className={`input ${touchedName && nameErr ? 'input-invalid' : ''}`.trim()}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => setTouchedName(true)}
              maxLength={40}
              placeholder="e.g., GATE 2027 Sprint"
              aria-invalid={Boolean(touchedName && nameErr)}
            />
            {touchedName && nameErr && (
              <div className="field-error" role="alert" aria-live="polite">
                {nameErr}
              </div>
            )}
          </div>

          {selectedUsers.length > 0 && (
            <div className="chat-chip-list" aria-label="Selected invitees">
              {selectedUsers.map((u) => (
                <span key={u.username} className="chat-member-chip">
                  <span>@{u.username}</span>
                  <button
                    type="button"
                    className="chat-chip-remove"
                    onClick={() => toggleSelect(u)}
                    aria-label={`Remove @${u.username}`}>
                    <X size={12} aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="field-group">
            <label className="field-label" htmlFor="new-group-invite-input">
              Invite friends by username ({selectedUsers.length}/{MAX_INVITEES})
            </label>
            <div className="chat-inline-input-row">
              <div className="chat-search-wrap" style={{ flex: 1 }}>
                <Search size={15} className="chat-search-icon" aria-hidden="true" />
                <input
                  id="new-group-invite-input"
                  type="text"
                  className="input chat-search-input"
                  value={inviteQuery}
                  onChange={(e) => setInviteQuery(normalizeUsername(e.target.value))}
                  placeholder="Type username to search or add..."
                />
              </div>
              {cleanQuery.length >= 3 && !isSelected(cleanQuery) && (
                <button
                  type="button"
                  className="btn btn-soft btn-xs chat-touch-btn"
                  onClick={handleAddExactUsername}>
                  <Plus size={14} aria-hidden="true" />
                  <span>Add @{cleanQuery}</span>
                </button>
              )}
            </div>
          </div>

          {cleanQuery.length >= 2 && (
            <div className="chat-sublist">
              <div className="chat-sublist-title">Search results</div>
              {searching ? (
                <div className="muted chat-sublist-note">Searching…</div>
              ) : results.length === 0 ? (
                <div className="muted chat-sublist-note">No matching users.</div>
              ) : (
                results.map((u) => {
                  const added = isSelected(u.username);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      className={`chat-quick-pick-row ${added ? 'selected' : ''}`.trim()}
                      onClick={() => toggleSelect(u)}>
                      <LetterAvatar name={u.display_name || u.username} size="sm" />
                      <span className="chat-quick-pick-meta">
                        <span>{u.display_name || `@${u.username}`}</span>
                        <span className="muted">@{u.username}</span>
                      </span>
                      <span className="chat-quick-pick-state">
                        {added ? 'Added' : 'Invite'}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}

          {friends.length > 0 && (
            <div className="chat-sublist">
              <div className="chat-sublist-title">Quick-pick from friends</div>
              <div className="chat-quick-pick-grid">
                {friends.map((f) => {
                  const added = isSelected(f.username);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      className={`chat-quick-pick-row ${added ? 'selected' : ''}`.trim()}
                      onClick={() => toggleSelect(f)}>
                      <LetterAvatar name={f.display_name || f.username} size="sm" />
                      <span className="chat-quick-pick-meta">
                        <span>{f.display_name || `@${f.username}`}</span>
                        <span className="muted">@{f.username}</span>
                      </span>
                      <span className="chat-quick-pick-state">
                        {added ? 'Added' : 'Invite'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {error && (
            <div className="form-alert form-alert-error" role="alert" aria-live="polite">
              {error}
            </div>
          )}

          <div className="chat-modal-actions">
            <button type="button" className="btn btn-outline" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
              {submitting ? 'Creating…' : 'Create group'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
