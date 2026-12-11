import { Bell, Search, UserPlus, Users } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { ConversationRow } from './ConversationRow.jsx';
import { InvitesSection } from './InvitesSection.jsx';

export function ConversationList({
  conversations,
  loading,
  error,
  onRetry,
  selectedId,
  onSelectConversation,
  onlineUserIds,
  friendRequests,
  groupInvites,
  onRespondFriendRequest,
  onRespondGroupInvite,
  onOpenFindFriend,
  onOpenNewGroup,
  notifPermission,
  onEnableNotifications,
}) {
  const [filter, setFilter] = useState('');

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => {
      const name = (c.type === 'group' ? c.name : c.other_display_name) || '';
      const handle = c.other_username || '';
      const preview = c.last_message_preview || '';
      return (
        name.toLowerCase().includes(q) ||
        handle.toLowerCase().includes(q) ||
        preview.toLowerCase().includes(q)
      );
    });
  }, [conversations, filter]);

  return (
    <section className="chat-list-pane" aria-label="Conversations">
      <div className="chat-list-header">
        <div className="chat-list-title-row">
          <h2 className="chat-pane-heading">Messages</h2>
          <div className="chat-list-actions">
            {notifPermission === 'default' && (
              <button
                type="button"
                className="btn btn-outline btn-xs chat-icon-btn"
                onClick={onEnableNotifications}
                title="Enable desktop notifications"
                aria-label="Enable desktop notifications">
                <Bell size={15} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              className="btn btn-soft btn-xs chat-header-action-btn"
              onClick={onOpenFindFriend}
              aria-label="Find friend by username">
              <UserPlus size={15} aria-hidden="true" />
              <span>Find friend</span>
            </button>
            <button
              type="button"
              className="btn btn-primary btn-xs chat-header-action-btn"
              onClick={onOpenNewGroup}
              aria-label="Create new group chat">
              <Users size={15} aria-hidden="true" />
              <span>New group</span>
            </button>
          </div>
        </div>

        <div className="chat-search-wrap">
          <Search size={15} className="chat-search-icon" aria-hidden="true" />
          <input
            type="search"
            className="input chat-search-input"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter conversations..."
            aria-label="Filter conversations"
          />
        </div>
      </div>

      <div className="chat-list-scroll">
        <InvitesSection
          friendRequests={friendRequests}
          groupInvites={groupInvites}
          onRespondFriendRequest={onRespondFriendRequest}
          onRespondGroupInvite={onRespondGroupInvite}
        />

        {error && (
          <div className="chat-pane-alert" role="alert">
            <div className="form-alert form-alert-error">{error}</div>
            <button type="button" className="btn btn-outline btn-xs" onClick={onRetry}>
              Retry
            </button>
          </div>
        )}

        {loading && conversations.length === 0 ? (
          <div className="chat-skeleton-list" aria-label="Loading conversations">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="chat-skeleton-row">
                <div className="chat-skeleton-avatar" />
                <div className="chat-skeleton-lines">
                  <div className="chat-skeleton-line chat-skeleton-line-lg" />
                  <div className="chat-skeleton-line chat-skeleton-line-sm" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="chat-empty-state">
            <p className="muted">
              {conversations.length === 0
                ? 'No chats yet. Find a friend by username to start chatting.'
                : 'No conversations match that filter.'}
            </p>
            {conversations.length === 0 && (
              <button type="button" className="btn btn-soft" onClick={onOpenFindFriend}>
                <UserPlus size={15} aria-hidden="true" />
                <span>Find friend</span>
              </button>
            )}
          </div>
        ) : (
          <div className="chat-convo-rows" role="list">
            {filtered.map((c) => {
              const isOnline =
                c.type === 'direct' && c.other_user_id
                  ? onlineUserIds.has(c.other_user_id)
                  : false;
              return (
                <ConversationRow
                  key={c.id}
                  conversation={c}
                  isSelected={c.id === selectedId}
                  isOnline={isOnline}
                  onSelect={onSelectConversation}
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
