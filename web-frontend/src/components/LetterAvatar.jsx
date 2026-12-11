import { User } from 'lucide-react';
import React from 'react';

const SIZE_MAP = {
  sm: { diameter: 32, fontSize: 13, iconSize: 16 },
  md: { diameter: 40, fontSize: 16, iconSize: 20 },
  lg: { diameter: 96, fontSize: 38, iconSize: 40 },
};

export function getAvatarInitial(name) {
  const raw = String(name ?? '').trim();
  if (!raw) return '';
  const cleaned = raw.replace(/^[^\p{L}\p{N}]+/u, '');
  if (!cleaned) return '';
  const firstChar = Array.from(cleaned)[0];
  return firstChar ? firstChar.toUpperCase() : '';
}

export function LetterAvatar({ name, size = 'md', className = '' }) {
  const spec = SIZE_MAP[size] || SIZE_MAP.md;
  const letter = getAvatarInitial(name);

  return (
    <div
      className={`letter-avatar ${className}`.trim()}
      role="img"
      aria-label={letter ? `Profile picture, letter ${letter}` : 'Profile picture'}
      style={{
        width: spec.diameter,
        height: spec.diameter,
        fontSize: spec.fontSize,
      }}>
      {letter ? (
        <span aria-hidden="true">{letter}</span>
      ) : (
        <User size={spec.iconSize} aria-hidden="true" />
      )}
    </div>
  );
}
