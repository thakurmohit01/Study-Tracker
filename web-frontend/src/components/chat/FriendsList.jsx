import { MessageSquare, UserMinus } from 'lucide-react';
import React, { useState } from 'react';

import { LetterAvatar } from '../LetterAvatar.jsx';
import { PresenceDot } from './PresenceDot.jsx';

export function FriendsList({
  friends,
  onlineUserIds,
  onMessageFriend,
  onRemoveFriend,
}) {
  const [confirmId, setConfirmId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  if (friends.length === 0) {
    return (
      <div className="chat-empty-inline">
        No friends yet. Search by @username above to add study partners.
      </div>
    );
  }

  const handleRemove = async (friendId) => {
    setBusyId(friendId);
    setError('');
    try {
      await onRemoveFriend(friendId);
      setConfirmId(null);
    } catch (err) {
      setError(err?.message || 'Could not remove friend.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="chat-friends-list">
      {error && (
        <div className="form-alert form-alert-error" role="alert" aria-live="polite">
          {error}
        </div>
      )}

      {friends.map((friend) => {
        const displayName = friend.display_name || `@${friend.username}`;
        const isOnline = onlineUserIds.has(friend.id);
        const isConfirming = confirmId === friend.id;

        return (
          <div key={friend.id} className="chat-user-result-row">
            <div className="chat-convo-avatar-wrap">
              <LetterAvatar name={displayName} size="sm" />
              <PresenceDot online={isOnline} label={`${displayName} is online`} />
            </div>

            <div className="chat-user-result-info">
              <div className="chat-user-result-name">{displayName}</div>
              <div className="chat-user-result-handle">
                @{friend.username}
                {isOnline ? ' · Online' : ''}
              </div>
            </div>

            {isConfirming ? (
              <div className="chat-inline-confirm">
                <button
                  type="button"
                  className="btn btn-danger btn-xs chat-touch-btn"
                  disabled={busyId === friend.id}
                  onClick={() => handleRemove(friend.id)}>
                  {busyId === friend.id ? 'Removing…' : 'Remove'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-xs chat-touch-btn"
                  disabled={busyId === friend.id}
                  onClick={() => setConfirmId(null)}>
                  Cancel
                </button>
              </div>
            ) : (
              <div className="chat-user-result-actions">
                <button
                  type="button"
                  className="btn btn-soft btn-xs chat-touch-btn"
                  onClick={() => onMessageFriend(friend.id)}>
                  <MessageSquare size={14} aria-hidden="true" />
                  <span>Message</span>
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-xs chat-touch-btn"
                  aria-label={`Remove ${displayName} from friends`}
                  onClick={() => setConfirmId(friend.id)}>
                  <UserMinus size={14} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
