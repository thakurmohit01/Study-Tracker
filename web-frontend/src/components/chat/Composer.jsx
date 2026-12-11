import { Send, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

const MAX_LENGTH = 2000;

export function Composer({
  disabled,
  editingMessage,
  onCancelEdit,
  onSaveEdit,
  onSend,
  onTypingChange,
}) {
  const [text, setText] = useState('');
  const textareaRef = useRef(null);

  useEffect(() => {
    if (editingMessage) {
      setText(editingMessage.body || '');
      textareaRef.current?.focus();
    } else {
      setText('');
    }
  }, [editingMessage]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [text]);

  const trimmed = text.trim();
  const tooLong = text.length > MAX_LENGTH;
  const canSend = Boolean(trimmed && !tooLong && !disabled);

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!canSend) return;

    const toSend = trimmed;
    setText('');
    onTypingChange(false);

    if (editingMessage) {
      await onSaveEdit(editingMessage.id, toSend);
    } else {
      await onSend(toSend);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    } else if (e.key === 'Escape' && editingMessage) {
      onCancelEdit();
    }
  };

  const handleChange = (e) => {
    const next = e.target.value;
    setText(next);
    if (!editingMessage) {
      onTypingChange(Boolean(next.trim()));
    }
  };

  return (
    <form className="chat-composer-wrap" onSubmit={handleSubmit}>
      {editingMessage && (
        <div className="chat-editing-banner">
          <span>Editing message</span>
          <button
            type="button"
            className="btn btn-outline btn-xs"
            onClick={onCancelEdit}
            aria-label="Cancel editing">
            <X size={13} aria-hidden="true" />
            <span>Cancel</span>
          </button>
        </div>
      )}

      <div className="chat-composer-row">
        <textarea
          ref={textareaRef}
          rows={1}
          className="textarea chat-composer-input"
          value={text}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onBlur={() => onTypingChange(false)}
          placeholder={editingMessage ? 'Edit your message…' : 'Write a message…'}
          aria-label={editingMessage ? 'Edit message' : 'Message input'}
          disabled={disabled}
        />
        <button
          type="submit"
          className="btn btn-primary chat-send-btn"
          disabled={!canSend}
          aria-label={editingMessage ? 'Save edited message' : 'Send message'}>
          <Send size={16} aria-hidden="true" />
        </button>
      </div>

      {text.length >= 1650 && (
        <div
          className={`chat-char-counter ${tooLong ? 'over' : ''}`.trim()}
          aria-live="polite">
          {text.length} / {MAX_LENGTH}
        </div>
      )}
    </form>
  );
}
