import { Bell, BellOff, Check, Edit3, LogOut, Plus, Shield, UserMinus, Users, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import {
  normalizeUsername,
  validateGroupName,
  validateUsername,
} from '../../../../shared/chat/validation.js';
import { useDialogA11y } from '../../hooks/useDialogA11y.js';
import { chatService, mapChatError } from '../../services/chatService.js';
import { LetterAvatar } from '../LetterAvatar.jsx';
import { PresenceDot } from './PresenceDot.jsx';

export function GroupInfoPanel({
  isOpen,
  onClose,
  conversation,
  currentUserId,
  onlineUserIds,
  friends,
  onToggleMute,
  onGroupUpdated,
  onLeftGroup,
}) {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState('');
  const [inviteUsername, setInviteUsername] = useState('');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState('');
  const [busy, setBusy] = useState(false);

  const dialogRef = useDialogA11y({ isOpen, onClose });
  const isAdmin = conversation?.my_role === 'admin';

  const loadMembers = async () => {
    if (!conversation?.id) return;
    setLoading(true);
    setError('');
    try {
      const list = await chatService.getConversationMembers(conversation.id);
      setMembers(list);
    } catch (err) {
      setError(mapChatError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen || !conversation?.id) return;
    setNewName(conversation.name || '');
    setRenaming(false);
    setConfirmLeave(false);
    setConfirmRemoveId('');
    setActionError('');
    loadMembers();
  }, [isOpen, conversation?.id]);

  if (!isOpen || !conversation) return null;

  const handleRename = async (e) => {
    e.preventDefault();
    const err = validateGroupName(newName);
    if (err) {
      setActionError(err);
      return;
    }
    setBusy(true);
    setActionError('');
    try {
      await chatService.renameGroup(conversation.id, newName.trim());
      setRenaming(false);
      await onGroupUpdated();
    } catch (err2) {
      setActionError(mapChatError(err2));
    } finally {
      setBusy(false);
    }
  };

  const handleInvite = async (usernameToInvite) => {
    const clean = normalizeUsername(usernameToInvite);
    const err = validateUsername(clean, { required: true });
    if (err) {
      setActionError(err);
      return;
    }
    setBusy(true);
    setActionError('');
    try {
      await chatService.inviteToGroup(conversation.id, clean);
      setInviteUsername('');
      await Promise.all([loadMembers(), onGroupUpdated()]);
    } catch (err2) {
      setActionError(mapChatError(err2));
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveMember = async (memberId) => {
    setBusy(true);
    setActionError('');
    try {
      await chatService.removeGroupMember(conversation.id, memberId);
      setConfirmRemoveId('');
      await Promise.all([loadMembers(), onGroupUpdated()]);
    } catch (err) {
      setActionError(mapChatError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    setBusy(true);
    setActionError('');
    try {
      await chatService.leaveGroup(conversation.id);
      onClose();
      await onLeftGroup(conversation.id);
    } catch (err) {
      setActionError(mapChatError(err));
    } finally {
      setBusy(false);
    }
  };

  const memberIds = new Set(members.map((m) => m.user_id));
  const invitableFriends = friends.filter((f) => !memberIds.has(f.id));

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
        aria-labelledby="group-info-title"
        tabIndex={-1}>
        <div className="chat-modal-header">
          <div className="chat-modal-title-wrap">
            <span className="chat-modal-icon" aria-hidden="true">
              <Users size={18} />
            </span>
            <div>
              <h2 id="group-info-title" className="chat-modal-title">
                Group info
              </h2>
              <p className="muted chat-modal-subtitle">
                {conversation.name} · {members.filter((m) => m.status === 'active').length} members
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-xs chat-icon-btn"
            onClick={onClose}
            aria-label="Close group info">
            <X size={16} />
          </button>
        </div>

        <div className="chat-modal-body chat-modal-scroll-body">
          {actionError && (
            <div className="form-alert form-alert-error" role="alert" aria-live="polite">
              {actionError}
            </div>
          )}

          {/* Group name & rename */}
          <div className="chat-info-section">
            {renaming ? (
              <form onSubmit={handleRename} className="chat-inline-input-row">
                <input
                  type="text"
                  className="input"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  maxLength={40}
                  aria-label="New group name"
                />
                <button type="submit" className="btn btn-primary btn-xs chat-touch-btn" disabled={busy}>
                  <Check size={14} />
                  <span>Save</span>
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-xs chat-touch-btn"
                  onClick={() => setRenaming(false)}
                  disabled={busy}>
                  Cancel
                </button>
              </form>
            ) : (
              <div className="chat-info-row">
                <div>
                  <div className="chat-info-label">Group name</div>
                  <div className="chat-info-value">{conversation.name}</div>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    className="btn btn-outline btn-xs chat-touch-btn"
                    onClick={() => setRenaming(true)}>
                    <Edit3 size={14} aria-hidden="true" />
                    <span>Rename</span>
                  </button>
                )}
              </div>
            )}

            <div className="chat-info-row">
              <div>
                <div className="chat-info-label">Notifications</div>
                <div className="muted" style={{ fontSize: 13 }}>
                  {conversation.muted ? 'Muted (no badge or alerts)' : 'Active'}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-xs chat-touch-btn"
                onClick={() => onToggleMute(conversation.id, !conversation.muted)}>
                {conversation.muted ? <Bell size={14} /> : <BellOff size={14} />}
                <span>{conversation.muted ? 'Unmute' : 'Mute'}</span>
              </button>
            </div>
          </div>

          {/* Invite by username */}
          <div className="chat-info-section">
            <div className="chat-sublist-title">Invite friend by username</div>
            <div className="chat-inline-input-row">
              <div className="username-input-wrap" style={{ flex: 1 }}>
                <span className="username-at-prefix" aria-hidden="true">@</span>
                <input
                  type="text"
                  className="input username-input-field"
                  value={inviteUsername}
                  onChange={(e) => setInviteUsername(normalizeUsername(e.target.value))}
                  placeholder="username"
                  aria-label="Invite friend by username"
                />
              </div>
              <button
                type="button"
                className="btn btn-soft btn-xs chat-touch-btn"
                disabled={busy || inviteUsername.length < 3}
                onClick={() => handleInvite(inviteUsername)}>
                <Plus size={14} aria-hidden="true" />
                <span>Invite</span>
              </button>
            </div>

            {invitableFriends.length > 0 && (
              <div className="chat-quick-invite-chips">
                {invitableFriends.slice(0, 8).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className="btn btn-outline btn-xs"
                    disabled={busy}
                    onClick={() => handleInvite(f.username)}>
                    <Plus size={12} aria-hidden="true" />
                    <span>@{f.username}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Members list */}
          <div className="chat-info-section">
            <div className="chat-sublist-title">Members</div>
            {loading ? (
              <div className="muted">Loading members…</div>
            ) : error ? (
              <div className="field-error">{error}</div>
            ) : (
              <div className="chat-results-list">
                {members.map((m) => {
                  const name = m.display_name || `@${m.username}`;
                  const isMe = m.user_id === currentUserId;
                  const online = onlineUserIds.has(m.user_id);

                  return (
                    <div key={m.user_id} className="chat-user-result-row">
                      <div className="chat-convo-avatar-wrap">
                        <LetterAvatar name={name} size="sm" />
                        <PresenceDot online={online} />
                      </div>
                      <div className="chat-user-result-info">
                        <div className="chat-user-result-name">
                          {name} {isMe ? '(You)' : ''}
                          {m.role === 'admin' && (
                            <span className="chat-role-badge">
                              <Shield size={11} aria-hidden="true" /> Admin
                            </span>
                          )}
                          {m.status === 'invited' && (
                            <span className="chat-role-badge chat-role-badge-muted">Invited</span>
                          )}
                        </div>
                        <div className="chat-user-result-handle">@{m.username}</div>
                      </div>

                      {isAdmin && !isMe && (
                        confirmRemoveId === m.user_id ? (
                          <div className="chat-inline-confirm">
                            <button
                              type="button"
                              className="btn btn-danger btn-xs chat-touch-btn"
                              disabled={busy}
                              onClick={() => handleRemoveMember(m.user_id)}>
                              Remove
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-xs chat-touch-btn"
                              onClick={() => setConfirmRemoveId('')}>
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-outline btn-xs chat-touch-btn"
                            aria-label={`Remove ${name} from group`}
                            onClick={() => setConfirmRemoveId(m.user_id)}>
                            <UserMinus size={14} aria-hidden="true" />
                          </button>
                        )
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Leave group */}
          <div className="chat-info-footer">
            {confirmLeave ? (
              <div className="chat-inline-confirm">
                <span className="muted" style={{ fontSize: 13 }}>
                  Leave this group?
                </span>
                <button
                  type="button"
                  className="btn btn-danger btn-xs chat-touch-btn"
                  disabled={busy}
                  onClick={handleLeave}>
                  {busy ? 'Leaving…' : 'Confirm leave'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-xs chat-touch-btn"
                  onClick={() => setConfirmLeave(false)}
                  disabled={busy}>
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-danger btn-xs chat-touch-btn"
                onClick={() => setConfirmLeave(true)}>
                <LogOut size={14} aria-hidden="true" />
                <span>Leave group</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
