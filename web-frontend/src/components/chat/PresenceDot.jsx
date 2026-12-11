import React from 'react';

export function PresenceDot({ online, label }) {
  if (!online) return null;
  return (
    <span
      className="chat-presence-dot"
      role="status"
      aria-label={label || 'Online'}
      title={label || 'Online'}
    />
  );
}
