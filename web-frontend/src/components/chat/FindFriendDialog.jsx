import { Check, Copy, MessageSquare, Search, ShieldOff, UserPlus, X } from 'lucide-react';
import React, { useState } from 'react';

import { normalizeUsername } from '../../../../shared/chat/validation.js';
import { useDialogA11y } from '../../hooks/useDialogA11y.js';
import { LetterAvatar } from '../LetterAvatar.jsx';
import { FriendsList } from './FriendsList.jsx';

export function FindFriendDialog({
  isOpen,
  onClose,
  myUsername,
  searchQuery,
  setSearchQuery,
  searchResults,
  searching,
  searchError,
  friends,
  blockedUsers,
  onlineUserIds,
  onSendRequest,
  onCancelRequest,
  onAcceptIncoming,
  onRemoveFriend,
  onMessageFriend,
  onUnblockUser,
}) {
  const [activeTab, setActiveTab] = useState('find'); // find | friends | blocked
  const [copied, setCopied] = useState(false);
  const [busyUserId, setBusyUserId] = useState('');
  const [actionError, setActionError] = useState('');

  const dialogRef = useDialogA11y({ isOpen, onClose });

  if (!isOpen) return null;

  const cleanQuery = normalizeUsername(searchQuery);

  const handleCopy = async () => {
    if (!myUsername) return;
    try {
      await navigator.clipboard.writeText(`@${myUsername}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const runAction = async (userId, fn) => {
    setBusyUserId(userId);
    setActionError('');
    try {
      await fn();
    } catch (err) {
      setActionError(err?.message || 'Action failed.');
    } finally {
      setBusyUserId('');
    }
  };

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
        aria-labelledby="find-friend-title"
        tabIndex={-1}>
        <div className="chat-modal-header">
          <div>
            <h2 id="find-friend-title" className="chat-modal-title">
              Friends & People
            </h2>
            {myUsername && (
              <div className="chat-my-handle-row">
                <span className="muted">Your username:</span>
                <strong className="chat-handle-code">@{myUsername}</strong>
                <button
                  type="button"
                  className="btn btn-outline btn-xs"
                  onClick={handleCopy}
                  aria-label="Copy your username">
                  {copied ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            className="btn btn-outline btn-xs chat-icon-btn"
            onClick={onClose}
            aria-label="Close Find friend dialog">
            <X size={16} />
          </button>
        </div>

        <div className="chat-dialog-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'find'}
            className={`chat-dialog-tab ${activeTab === 'find' ? 'active' : ''}`.trim()}
            onClick={() => setActiveTab('find')}>
            Find friend
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'friends'}
            className={`chat-dialog-tab ${activeTab === 'friends' ? 'active' : ''}`.trim()}
            onClick={() => setActiveTab('friends')}>
            Friends ({friends.length})
          </button>
          {blockedUsers.length > 0 && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'blocked'}
              className={`chat-dialog-tab ${activeTab === 'blocked' ? 'active' : ''}`.trim()}
              onClick={() => setActiveTab('blocked')}>
              Blocked ({blockedUsers.length})
            </button>
          )}
        </div>

        <div className="chat-modal-body chat-modal-scroll-body">
          {actionError && (
            <div className="form-alert form-alert-error" role="alert" aria-live="polite">
              {actionError}
            </div>
          )}

          {activeTab === 'find' && (
            <>
              <div className="chat-search-wrap">
                <Search size={15} className="chat-search-icon" aria-hidden="true" />
                <input
                  type="search"
                  className="input chat-search-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(normalizeUsername(e.target.value))}
                  placeholder="Search by username (min 2 chars)..."
                  aria-label="Search by username"
                />
              </div>

              {searchError && (
                <div className="form-alert form-alert-error" role="alert" aria-live="polite">
                  {searchError}
                </div>
              )}

              {cleanQuery.length < 2 ? (
                <div className="chat-empty-inline">
                  Type at least 2 letters of a person's @username to search.
                </div>
              ) : searching ? (
                <div className="chat-empty-inline" aria-live="polite">
                  Searching…
                </div>
              ) : searchResults.length === 0 ? (
                <div className="chat-empty-inline">
                  No one found with that username.
                </div>
              ) : (
                <div className="chat-results-list">
                  {searchResults.map((person) => {
                    const name = person.display_name || `@${person.username}`;
                    const status = person.relationship_status;
                    const busy = busyUserId === person.id;

                    return (
                      <div key={person.id} className="chat-user-result-row">
                        <LetterAvatar name={name} size="sm" />
                        <div className="chat-user-result-info">
                          <div className="chat-user-result-name">{name}</div>
                          <div className="chat-user-result-handle">@{person.username}</div>
                        </div>

                        <div className="chat-user-result-actions">
                          {status === 'friends' && (
                            <button
                              type="button"
                              className="btn btn-primary btn-xs chat-touch-btn"
                              disabled={busy}
                              onClick={() =>
                                runAction(person.id, async () => {
                                  await onMessageFriend(person.id);
                                  onClose();
                                })
                              }>
                              <MessageSquare size={14} aria-hidden="true" />
                              <span>Message</span>
                            </button>
                          )}

                          {status === 'none' && (
                            <button
                              type="button"
                              className="btn btn-soft btn-xs chat-touch-btn"
                              disabled={busy}
                              onClick={() =>
                                runAction(person.id, () => onSendRequest(person.id))
                              }>
                              <UserPlus size={14} aria-hidden="true" />
                              <span>{busy ? 'Sending…' : 'Add friend'}</span>
                            </button>
                          )}

                          {status === 'requested' && (
                            <button
                              type="button"
                              className="btn btn-outline btn-xs chat-touch-btn"
                              disabled={busy}
                              onClick={() =>
                                runAction(person.id, () => onCancelRequest(person.id))
                              }>
                              <span>{busy ? 'Cancelling…' : 'Request sent (Cancel)'}</span>
                            </button>
                          )}

                          {status === 'incoming' && (
                            <button
                              type="button"
                              className="btn btn-primary btn-xs chat-touch-btn"
                              disabled={busy}
                              onClick={() =>
                                runAction(person.id, () => onAcceptIncoming(person.id))
                              }>
                              <Check size={14} aria-hidden="true" />
                              <span>{busy ? 'Accepting…' : 'Accept'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {activeTab === 'friends' && (
            <FriendsList
              friends={friends}
              onlineUserIds={onlineUserIds}
              onMessageFriend={async (id) => {
                await onMessageFriend(id);
                onClose();
              }}
              onRemoveFriend={onRemoveFriend}
            />
          )}

          {activeTab === 'blocked' && (
            <div className="chat-results-list">
              {blockedUsers.map((b) => (
                <div key={b.blocked_id} className="chat-user-result-row">
                  <LetterAvatar name={b.display_name || b.username} size="sm" />
                  <div className="chat-user-result-info">
                    <div className="chat-user-result-name">
                      {b.display_name || `@${b.username}`}
                    </div>
                    <div className="chat-user-result-handle">@{b.username}</div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline btn-xs chat-touch-btn"
                    disabled={busyUserId === b.blocked_id}
                    onClick={() =>
                      runAction(b.blocked_id, () => onUnblockUser(b.blocked_id))
                    }>
                    <ShieldOff size={14} aria-hidden="true" />
                    <span>Unblock</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
