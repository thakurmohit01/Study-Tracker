import { BellOff, Users } from 'lucide-react';
import React from 'react';

import { formatMessageTime } from '../../../../shared/chat/validation.js';
import { LetterAvatar } from '../LetterAvatar.jsx';
import { PresenceDot } from './PresenceDot.jsx';

export const ConversationRow = React.memo(function ConversationRow({
  conversation,
  isSelected,
  isOnline,
  onSelect,
}) {
  const isGroup = conversation.type === 'group';
  const title = isGroup
    ? conversation.name || 'Study group'
    : conversation.other_display_name ||
      (conversation.other_username ? `@${conversation.other_username}` : 'Friend');

  const timeText = conversation.last_message_at
    ? formatMessageTime(conversation.last_message_at)
    : '';
  const unreadCount = Number(conversation.unread_count) || 0;
  const preview =
    conversation.last_message_preview ||
    (isGroup ? 'No messages yet' : 'Say hi to start studying together');

  return (
    <button
      type="button"
      className={`chat-convo-row ${isSelected ? 'active' : ''}`.trim()}
      onClick={() => onSelect(conversation.id)}
      aria-current={isSelected ? 'true' : undefined}>
      <div className="chat-convo-avatar-wrap">
        {isGroup ? (
          <LetterAvatar name={title} size="md" />
        ) : (
          <LetterAvatar name={title} size="md" />
        )}
        {!isGroup && <PresenceDot online={isOnline} label={`${title} is online`} />}
      </div>

      <div className="chat-convo-meta">
        <div className="chat-convo-top">
          <div className="chat-convo-title-wrap">
            {isGroup && (
              <span className="chat-group-chip-icon" aria-hidden="true" title="Group chat">
                <Users size={13} />
              </span>
            )}
            <span className="chat-convo-title">{title}</span>
            {isGroup && conversation.member_count > 0 && (
              <span className="chat-convo-count">({conversation.member_count})</span>
            )}
          </div>
          <span className="chat-convo-time">{timeText}</span>
        </div>

        <div className="chat-convo-bottom">
          <span className="chat-convo-preview">{preview}</span>
          <span className="chat-convo-badges">
            {conversation.muted && (
              <BellOff size={13} className="muted" aria-label="Muted" title="Muted" />
            )}
            {unreadCount > 0 && !conversation.muted && (
              <span className="chat-badge-pill">{unreadCount > 99 ? '99+' : unreadCount}</span>
            )}
          </span>
        </div>
      </div>
    </button>
  );
});
