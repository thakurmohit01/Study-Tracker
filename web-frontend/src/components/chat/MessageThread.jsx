import {
  ArrowDown,
  ArrowLeft,
  Bell,
  BellOff,
  Info,
  Phone,
  ShieldBan,
  Users,
  WifiOff,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import {
  formatMessageDayLabel,
  getMessageDayKey,
} from '../../../../shared/chat/validation.js';
import { chatService, mapChatError } from '../../services/chatService.js';
import { LetterAvatar } from '../LetterAvatar.jsx';
import { Composer } from './Composer.jsx';
import { MessageBubble } from './MessageBubble.jsx';
import { PresenceDot } from './PresenceDot.jsx';
import { TypingIndicator } from './TypingIndicator.jsx';

export function MessageThread({
  conversation,
  currentUserId,
  messages,
  loading,
  loadingOlder,
  hasMore,
  error,
  sendError,
  connectionStatus,
  onlineUserIds,
  typingUsers,
  blockedUserIds,
  onLoadOlder,
  onSendMessage,
  onRetryMessage,
  onEditMessage,
  onDeleteMessage,
  onTypingChange,
  onToggleMute,
  onBlockUser,
  onReportContent,
  onOpenGroupInfo,
  onStartVoiceCall,
  isInCall,
  onBackMobile,
  onMarkRead,
}) {
  const scrollRef = useRef(null);
  const isAtBottomRef = useRef(true);
  const prevScrollHeightRef = useRef(0);
  const restoringOlderScrollRef = useRef(false);
  const lastConvoIdRef = useRef(null);

  const [showJumpToBottom, setShowJumpToBottom] = useState(false);
  const [editingMessage, setEditingMessage] = useState(null);
  const [membersMap, setMembersMap] = useState({});
  const [bannerNotice, setBannerNotice] = useState('');
  const [confirmBlockTarget, setConfirmBlockTarget] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [reportReason, setReportReason] = useState('');

  const isGroup = conversation?.type === 'group';

  // Fetch member map for group chats to show names & online count cleanly
  useEffect(() => {
    if (!conversation?.id || !isGroup) {
      setMembersMap({});
      return;
    }
    let cancelled = false;
    chatService
      .getConversationMembers(conversation.id)
      .then((list) => {
        if (cancelled) return;
        const map = {};
        for (const m of list) {
          map[m.user_id] = m;
        }
        setMembersMap(map);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [conversation?.id, isGroup, conversation?.member_count]);

  // Reset thread state when switching conversation
  useEffect(() => {
    setEditingMessage(null);
    setConfirmBlockTarget(null);
    setReportTarget(null);
    setReportReason('');
    setShowJumpToBottom(false);
    isAtBottomRef.current = true;
  }, [conversation?.id]);

  // Mark read on open & window focus
  useEffect(() => {
    if (!conversation?.id) return;
    onMarkRead(conversation.id);
    const onFocus = () => {
      if (document.visibilityState === 'visible') {
        onMarkRead(conversation.id);
      }
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [conversation?.id, messages.length, onMarkRead]);

  // Scroll management: initial open -> bottom, older page -> preserve scroll, new msg -> keep pinned if already at bottom
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !conversation?.id) return;

    if (lastConvoIdRef.current !== conversation.id && !loading) {
      el.scrollTop = el.scrollHeight;
      lastConvoIdRef.current = conversation.id;
      isAtBottomRef.current = true;
      setShowJumpToBottom(false);
      return;
    }

    if (restoringOlderScrollRef.current) {
      const diff = el.scrollHeight - prevScrollHeightRef.current;
      el.scrollTop = diff;
      restoringOlderScrollRef.current = false;
      return;
    }

    if (isAtBottomRef.current) {
      el.scrollTop = el.scrollHeight;
      setShowJumpToBottom(false);
    } else if (messages.length > 0) {
      setShowJumpToBottom(true);
    }
  }, [conversation?.id, messages, loading]);

  const handleScroll = async () => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const atBottom = distanceFromBottom < 80;
    isAtBottomRef.current = atBottom;
    if (atBottom) setShowJumpToBottom(false);

    if (el.scrollTop < 60 && hasMore && !loadingOlder && !restoringOlderScrollRef.current) {
      prevScrollHeightRef.current = el.scrollHeight;
      restoringOlderScrollRef.current = true;
      const loaded = await onLoadOlder();
      if (!loaded) {
        restoringOlderScrollRef.current = false;
      }
    }
  };

  const scrollToBottom = () => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    isAtBottomRef.current = true;
    setShowJumpToBottom(false);
  };

  const visibleMessages = useMemo(
    () => messages.filter((m) => !blockedUserIds.has(m.sender_id)),
    [messages, blockedUserIds]
  );

  // Determine index of last own sent message for "Seen" indicator in direct chats
  const lastOwnSentIndex = useMemo(() => {
    if (isGroup) return -1;
    for (let i = visibleMessages.length - 1; i >= 0; i -= 1) {
      const m = visibleMessages[i];
      if (m.sender_id === currentUserId && !String(m.id).startsWith('temp-')) {
        return i;
      }
    }
    return -1;
  }, [visibleMessages, currentUserId, isGroup]);

  if (!conversation) {
    return (
      <section className="chat-thread-empty" aria-label="Message thread">
        <div className="chat-thread-empty-card card">
          <Users size={28} className="muted" aria-hidden="true" />
          <h3>Select a conversation</h3>
          <p className="muted">
            Pick a friend or study group on the left, or find someone new by @username.
          </p>
        </div>
      </section>
    );
  }

  const title = isGroup
    ? conversation.name || 'Study group'
    : conversation.other_display_name || `@${conversation.other_username || 'friend'}`;

  const directOnline =
    !isGroup && conversation.other_user_id
      ? onlineUserIds.has(conversation.other_user_id)
      : false;

  const groupOnlineCount = isGroup
    ? Object.keys(membersMap).filter((id) => onlineUserIds.has(id)).length
    : 0;

  const isSeenOnLastOwn =
    !isGroup &&
    lastOwnSentIndex >= 0 &&
    Boolean(conversation.other_last_read_at) &&
    new Date(conversation.other_last_read_at).getTime() >=
      new Date(visibleMessages[lastOwnSentIndex].created_at).getTime();

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    if (!reportTarget) return;
    try {
      await onReportContent({
        reportedUserId: reportTarget.sender_id,
        messageId: reportTarget.id,
        reason: reportReason.trim() || 'Inappropriate content',
      });
      setReportTarget(null);
      setReportReason('');
      setBannerNotice('Report submitted for review.');
      setTimeout(() => setBannerNotice(''), 3000);
    } catch (err) {
      setBannerNotice(mapChatError(err));
    }
  };

  const handleConfirmBlock = async () => {
    if (!confirmBlockTarget) return;
    try {
      await onBlockUser(confirmBlockTarget.userId);
      setConfirmBlockTarget(null);
      setBannerNotice('User blocked. Their messages are now hidden.');
      setTimeout(() => setBannerNotice(''), 3000);
    } catch (err) {
      setBannerNotice(mapChatError(err));
    }
  };

  return (
    <section className="chat-thread-pane" aria-label={`Conversation with ${title}`}>
      <header className="chat-thread-header">
        <div className="chat-thread-header-left">
          <button
            type="button"
            className="btn btn-outline btn-xs chat-back-btn"
            onClick={onBackMobile}
            aria-label="Back to conversations">
            <ArrowLeft size={16} aria-hidden="true" />
          </button>

          <div className="chat-convo-avatar-wrap">
            <LetterAvatar name={title} size="md" />
            {!isGroup && <PresenceDot online={directOnline} label={`${title} is online`} />}
          </div>

          <button
            type="button"
            className="chat-thread-title-btn"
            onClick={() => {
              if (isGroup) onOpenGroupInfo();
            }}
            disabled={!isGroup}
            aria-label={isGroup ? 'Open group info' : undefined}>
            <span className="chat-thread-title">{title}</span>
            <span className="chat-thread-subtitle">
              {isGroup
                ? `${conversation.member_count || 1} members · ${Math.max(1, groupOnlineCount)} online`
                : directOnline
                ? 'Online'
                : `@${conversation.other_username || ''}`}
            </span>
          </button>
        </div>

        <div className="chat-thread-header-actions">
          <button
            type="button"
            className="btn btn-soft btn-xs chat-icon-btn"
            onClick={() => onStartVoiceCall(conversation)}
            disabled={isInCall}
            aria-label={isGroup ? 'Start group voice call' : `Voice call ${title}`}
            title={isGroup ? 'Start group voice call' : 'Voice call'}>
            <Phone size={16} />
          </button>

          <button
            type="button"
            className="btn btn-outline btn-xs chat-icon-btn"
            onClick={() => onToggleMute(conversation.id, !conversation.muted)}
            aria-label={conversation.muted ? 'Unmute conversation' : 'Mute conversation'}
            title={conversation.muted ? 'Unmute' : 'Mute'}>
            {conversation.muted ? <BellOff size={16} /> : <Bell size={16} />}
          </button>

          {!isGroup && conversation.other_user_id && (
            <button
              type="button"
              className="btn btn-outline btn-xs chat-icon-btn"
              onClick={() =>
                setConfirmBlockTarget({
                  userId: conversation.other_user_id,
                  name: title,
                })
              }
              aria-label={`Block ${title}`}
              title="Block user">
              <ShieldBan size={16} />
            </button>
          )}

          {isGroup && (
            <button
              type="button"
              className="btn btn-soft btn-xs chat-header-action-btn"
              onClick={onOpenGroupInfo}
              aria-label="Open group info">
              <Info size={15} aria-hidden="true" />
              <span>Group info</span>
            </button>
          )}
        </div>
      </header>

      {connectionStatus !== 'connected' && (
        <div className="chat-connection-banner" role="status" aria-live="polite">
          <WifiOff size={14} aria-hidden="true" />
          <span>
            {connectionStatus === 'offline'
              ? 'You are offline. Messages will send when you reconnect.'
              : 'Reconnecting…'}
          </span>
        </div>
      )}

      {bannerNotice && (
        <div className="chat-connection-banner" role="status" aria-live="polite">
          <span>{bannerNotice}</span>
        </div>
      )}

      {confirmBlockTarget && (
        <div className="chat-inline-action-bar">
          <span>Block {confirmBlockTarget.name}? They won't be able to message or invite you.</span>
          <div className="chat-inline-confirm">
            <button type="button" className="btn btn-danger btn-xs" onClick={handleConfirmBlock}>
              Block
            </button>
            <button
              type="button"
              className="btn btn-outline btn-xs"
              onClick={() => setConfirmBlockTarget(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {reportTarget && (
        <form className="chat-inline-action-bar" onSubmit={handleSubmitReport}>
          <input
            type="text"
            className="input"
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            placeholder="Reason for reporting (optional)..."
            aria-label="Report reason"
            maxLength={300}
            style={{ flex: 1, minHeight: 36 }}
          />
          <button type="submit" className="btn btn-danger btn-xs">
            Submit report
          </button>
          <button
            type="button"
            className="btn btn-outline btn-xs"
            onClick={() => {
              setReportTarget(null);
              setReportReason('');
            }}>
            Cancel
          </button>
        </form>
      )}

      <div
        ref={scrollRef}
        className="chat-messages-scroll"
        onScroll={handleScroll}
        aria-live="polite">
        {loadingOlder && (
          <div className="chat-loading-older">Loading older messages…</div>
        )}

        {loading && visibleMessages.length === 0 ? (
          <div className="chat-skeleton-thread" aria-label="Loading messages">
            <div className="chat-skeleton-bubble left" />
            <div className="chat-skeleton-bubble right" />
            <div className="chat-skeleton-bubble left" />
          </div>
        ) : error ? (
          <div className="form-alert form-alert-error" role="alert">
            {error}
          </div>
        ) : visibleMessages.length === 0 ? (
          <div className="chat-empty-state">
            <p className="muted">No messages yet. Say hello to break the ice!</p>
          </div>
        ) : (
          visibleMessages.map((msg, idx) => {
            const prev = idx > 0 ? visibleMessages[idx - 1] : null;
            const dayKey = getMessageDayKey(msg.created_at);
            const prevDayKey = prev ? getMessageDayKey(prev.created_at) : '';
            const showDateSep = dayKey !== prevDayKey;
            const showSenderHeader =
              !prev || showDateSep || prev.sender_id !== msg.sender_id;

            const memberInfo = membersMap[msg.sender_id];
            const senderName =
              memberInfo?.display_name ||
              (memberInfo?.username ? `@${memberInfo.username}` : '') ||
              (msg.sender_id === conversation.other_user_id
                ? title
                : 'Deleted user');

            return (
              <React.Fragment key={msg.id || msg.client_id}>
                {showDateSep && (
                  <div className="chat-day-separator">
                    <span>{formatMessageDayLabel(msg.created_at)}</span>
                  </div>
                )}

                <MessageBubble
                  message={msg}
                  isOwn={msg.sender_id === currentUserId}
                  isGroup={isGroup}
                  showSenderHeader={showSenderHeader}
                  senderName={senderName}
                  showSeen={idx === lastOwnSentIndex && isSeenOnLastOwn}
                  onRetry={onRetryMessage}
                  onStartEdit={(m) => setEditingMessage(m)}
                  onDelete={onDeleteMessage}
                  onReport={(m) => setReportTarget(m)}
                  onBlockSender={(uid, name) =>
                    setConfirmBlockTarget({ userId: uid, name })
                  }
                />
              </React.Fragment>
            );
          })
        )}
      </div>

      {showJumpToBottom && (
        <div className="chat-jump-wrap">
          <button
            type="button"
            className="btn btn-primary btn-xs chat-jump-btn"
            onClick={scrollToBottom}>
            <ArrowDown size={14} aria-hidden="true" />
            <span>New messages</span>
          </button>
        </div>
      )}

      {sendError && (
        <div className="chat-send-error" role="alert" aria-live="polite">
          {sendError}
        </div>
      )}

      <TypingIndicator typingUsers={typingUsers} />

      <Composer
        disabled={false}
        editingMessage={editingMessage}
        onCancelEdit={() => setEditingMessage(null)}
        onSaveEdit={async (id, newBody) => {
          await onEditMessage(id, newBody);
          setEditingMessage(null);
        }}
        onSend={onSendMessage}
        onTypingChange={onTypingChange}
      />
    </section>
  );
}
