import React from 'react';

export function TypingIndicator({ typingUsers }) {
  if (!typingUsers || typingUsers.length === 0) {
    return <div className="chat-typing-slot" aria-live="polite" />;
  }

  let text = '';
  if (typingUsers.length === 1) {
    text = `${typingUsers[0].name} is typing…`;
  } else if (typingUsers.length === 2) {
    text = `${typingUsers[0].name} and ${typingUsers[1].name} are typing…`;
  } else {
    text = `${typingUsers[0].name} and ${typingUsers.length - 1} others are typing…`;
  }

  return (
    <div className="chat-typing-slot chat-typing-active" aria-live="polite" role="status">
      <span className="chat-typing-dots" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      <span>{text}</span>
    </div>
  );
}
