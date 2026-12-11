import { Check, ChevronDown, ChevronRight, Users, X } from 'lucide-react';
import React, { useState } from 'react';

import { LetterAvatar } from '../LetterAvatar.jsx';

export function InvitesSection({
  friendRequests,
  groupInvites,
  onRespondFriendRequest,
  onRespondGroupInvite,
}) {
  const total = friendRequests.length + groupInvites.length;
  const [expanded, setExpanded] = useState(true);
  const [busyKey, setBusyKey] = useState('');
  const [actionError, setActionError] = useState('');

  if (total === 0) return null;

  const handleFriendAction = async (requestId, action) => {
    setBusyKey(`fr-${requestId}-${action}`);
    setActionError('');
    try {
      await onRespondFriendRequest(requestId, action);
    } catch (err) {
      setActionError(err?.message || 'Could not update friend request.');
    } finally {
      setBusyKey('');
    }
  };

  const handleGroupAction = async (conversationId, action) => {
    setBusyKey(`gi-${conversationId}-${action}`);
    setActionError('');
    try {
      await onRespondGroupInvite(conversationId, action);
    } catch (err) {
      setActionError(err?.message || 'Could not update group invite.');
    } finally {
      setBusyKey('');
    }
  };

  return (
    <div className="chat-invites-section">
      <button
        type="button"
        className="chat-invites-toggle"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}>
        <span className="chat-invites-toggle-left">
          {expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          <span>Invites</span>
          <span className="chat-badge-pill">{total}</span>
        </span>
      </button>

      {expanded && (
        <div className="chat-invites-list">
          {actionError && (
            <div className="field-error" role="alert" aria-live="polite">
              {actionError}
            </div>
          )}

          {friendRequests.map((req) => (
            <div key={req.id} className="chat-invite-row">
              <LetterAvatar name={req.sender_display_name || req.sender_username} size="sm" />
              <div className="chat-invite-info">
                <div className="chat-invite-name">
                  {req.sender_display_name || `@${req.sender_username}`}
                </div>
                <div className="chat-invite-sub">
                  @{req.sender_username} · Friend request
                </div>
              </div>
              <div className="chat-invite-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-xs chat-touch-btn"
                  disabled={Boolean(busyKey)}
                  onClick={() => handleFriendAction(req.id, 'accept')}
                  aria-label={`Accept friend request from ${req.sender_username}`}>
                  <Check size={14} aria-hidden="true" />
                  <span>Accept</span>
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-xs chat-touch-btn"
                  disabled={Boolean(busyKey)}
                  onClick={() => handleFriendAction(req.id, 'decline')}
                  aria-label={`Decline friend request from ${req.sender_username}`}>
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}

          {groupInvites.map((inv) => (
            <div key={inv.conversation_id} className="chat-invite-row">
              <div className="chat-group-avatar chat-group-avatar-sm" aria-hidden="true">
                <Users size={15} />
              </div>
              <div className="chat-invite-info">
                <div className="chat-invite-name">{inv.group_name}</div>
                <div className="chat-invite-sub">
                  Invited by @{inv.inviter_username || 'member'}
                </div>
              </div>
              <div className="chat-invite-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-xs chat-touch-btn"
                  disabled={Boolean(busyKey)}
                  onClick={() => handleGroupAction(inv.conversation_id, 'accept')}
                  aria-label={`Accept invite to ${inv.group_name}`}>
                  <Check size={14} aria-hidden="true" />
                  <span>Join</span>
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-xs chat-touch-btn"
                  disabled={Boolean(busyKey)}
                  onClick={() => handleGroupAction(inv.conversation_id, 'decline')}
                  aria-label={`Decline invite to ${inv.group_name}`}>
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
