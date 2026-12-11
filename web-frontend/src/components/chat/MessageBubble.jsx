import { Copy, Edit2, Flag, MoreHorizontal, RefreshCw, ShieldBan, Trash2 } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import {
  formatMessageTime,
  parsePlainTextWithLinks,
} from '../../../../shared/chat/validation.js';
import { LetterAvatar } from '../LetterAvatar.jsx';

export const MessageBubble = React.memo(function MessageBubble({
  message,
  isOwn,
  isGroup,
  showSenderHeader,
  senderName,
  showSeen,
  onRetry,
  onStartEdit,
  onDelete,
  onReport,
  onBlockSender,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuWrapRef = useRef(null);
  const longPressTimerRef = useRef(null);

  const isDeleted = Boolean(message.deleted_at);
  const isFailed = message.localStatus === 'failed';
  const isSending = message.localStatus === 'sending';
  const isQueued = message.localStatus === 'queued';

  useEffect(() => {
    if (!menuOpen) return;
    const onDocDown = (e) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const segments = isDeleted ? [] : parsePlainTextWithLinks(message.body || '');

  const handleTouchStart = () => {
    if (isDeleted || isSending || isQueued) return;
    longPressTimerRef.current = setTimeout(() => {
      setMenuOpen(true);
    }, 450);
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleCopy = async () => {
    setMenuOpen(false);
    if (!message.body || isDeleted) return;
    try {
      await navigator.clipboard.writeText(message.body);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div
      className={`chat-msg-row ${isOwn ? 'own' : 'other'}`}
      onTouchStart={handleTouchStart}
      onTouchEnd={clearLongPress}
      onTouchCancel={clearLongPress}>
      {!isOwn && isGroup && (
        <div className="chat-msg-avatar-col">
          {showSenderHeader ? (
            <LetterAvatar name={senderName || 'Member'} size="sm" />
          ) : (
            <div className="chat-msg-avatar-spacer" />
          )}
        </div>
      )}

      <div className={`chat-msg-stack ${isOwn ? 'own' : 'other'}`}>
        {!isOwn && isGroup && showSenderHeader && (
          <div className="chat-msg-sender-name">{senderName}</div>
        )}

        <div className={`chat-msg-bubble-line ${isOwn ? 'own' : 'other'}`}>
          <div
            className={`chat-msg-bubble ${isOwn ? 'own' : 'other'} ${
              isDeleted ? 'deleted' : ''
            }`.trim()}>
            {isDeleted ? (
              <span className="chat-msg-deleted-text">This message was deleted</span>
            ) : (
              <div className="chat-msg-text">
                {segments.map((seg, idx) =>
                  seg.type === 'link' ? (
                    <a
                      key={idx}
                      href={seg.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`chat-msg-link ${isOwn ? 'own' : 'other'}`}>
                      {seg.text}
                    </a>
                  ) : (
                    <React.Fragment key={idx}>{seg.text}</React.Fragment>
                  )
                )}
              </div>
            )}

            <div className="chat-msg-meta">
              {message.edited_at && !isDeleted && (
                <span className="chat-msg-edited">edited</span>
              )}
              <span className="chat-msg-time">{formatMessageTime(message.created_at)}</span>
            </div>
          </div>

          {!isDeleted && !isSending && !isQueued && !isFailed && (
            <div ref={menuWrapRef} className="chat-msg-actions-wrap">
              <button
                type="button"
                className="chat-msg-more-btn"
                onClick={() => setMenuOpen((o) => !o)}
                aria-label="Message actions"
                aria-expanded={menuOpen}>
                <MoreHorizontal size={15} aria-hidden="true" />
              </button>

              {menuOpen && (
                <div className={`chat-msg-menu card ${isOwn ? 'own' : 'other'}`} role="menu">
                  <button type="button" role="menuitem" className="chat-msg-menu-item" onClick={handleCopy}>
                    <Copy size={14} aria-hidden="true" />
                    <span>Copy</span>
                  </button>

                  {isOwn ? (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        className="chat-msg-menu-item"
                        onClick={() => {
                          setMenuOpen(false);
                          onStartEdit(message);
                        }}>
                        <Edit2 size={14} aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="chat-msg-menu-item danger"
                        onClick={() => {
                          setMenuOpen(false);
                          onDelete(message.id);
                        }}>
                        <Trash2 size={14} aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        className="chat-msg-menu-item"
                        onClick={() => {
                          setMenuOpen(false);
                          onReport(message);
                        }}>
                        <Flag size={14} aria-hidden="true" />
                        <span>Report</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="chat-msg-menu-item danger"
                        onClick={() => {
                          setMenuOpen(false);
                          onBlockSender(message.sender_id, senderName);
                        }}>
                        <ShieldBan size={14} aria-hidden="true" />
                        <span>Block user</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {isOwn && isSending && <div className="chat-msg-status">Sending…</div>}
        {isOwn && isQueued && <div className="chat-msg-status">Queued offline — will retry</div>}
        {isOwn && isFailed && (
          <button
            type="button"
            className="chat-msg-retry-btn"
            onClick={() => onRetry(message.client_id)}>
            <RefreshCw size={12} aria-hidden="true" />
            <span>Failed, tap to retry</span>
          </button>
        )}
        {isOwn && showSeen && !isFailed && !isSending && !isQueued && (
          <div className="chat-msg-status">Seen</div>
        )}
      </div>
    </div>
  );
});
