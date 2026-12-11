export function normalizeUsername(value) {
  return String(value ?? '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
}

export function validateUsername(value, { required = false } = {}) {
  const raw = String(value ?? '').trim();
  if (!raw) {
    return required ? 'Username is required.' : '';
  }
  const clean = normalizeUsername(raw);
  if (clean.length < 3 || clean.length > 20) {
    return 'Username must be 3 to 20 characters.';
  }
  if (!/^[a-z]/.test(clean)) {
    return 'Username must start with a lowercase letter (a-z).';
  }
  if (!/^[a-z][a-z0-9_]{2,19}$/.test(clean)) {
    return 'Use only lowercase letters, numbers, and underscores (_).';
  }
  return '';
}

export function formatAtUsername(username) {
  const clean = normalizeUsername(username);
  return clean ? `@${clean}` : '';
}

export function validateGroupName(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return 'Group name is required.';
  if (trimmed.length < 2) return 'Group name must be at least 2 characters.';
  if (trimmed.length > 40) return 'Group name must be 40 characters or fewer.';
  return '';
}

export function validateMessageBody(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return 'Message cannot be empty.';
  if (trimmed.length > 2000) return 'Message cannot exceed 2000 characters.';
  return '';
}

export function formatMessageTime(isoString) {
  if (!isoString) return '';
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function getMessageDayKey(isoString) {
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '';
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatMessageDayLabel(dayKeyOrIso) {
  if (!dayKeyOrIso) return '';
  const dayKey = /^\d{4}-\d{2}-\d{2}$/.test(String(dayKeyOrIso))
    ? String(dayKeyOrIso)
    : getMessageDayKey(dayKeyOrIso);
  if (!dayKey) return '';

  const now = new Date();
  const todayKey = getMessageDayKey(now.toISOString());
  const yest = new Date(now);
  yest.setDate(yest.getDate() - 1);
  const yestKey = getMessageDayKey(yest.toISOString());

  if (dayKey === todayKey) return 'Today';
  if (dayKey === yestKey) return 'Yesterday';

  const [y, m, d] = dayKey.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: now.getFullYear() !== y ? 'numeric' : undefined,
  });
}

/**
 * Splits plain text into safe text segments and clickable https/http links.
 * No HTML is ever parsed or injected.
 */
export function parsePlainTextWithLinks(text) {
  const raw = String(text ?? '');
  const urlRegex = /(https?:\/\/[^\s<>"']+)/gi;
  const parts = [];
  let lastIdx = 0;
  let match;

  while ((match = urlRegex.exec(raw)) !== null) {
    if (match.index > lastIdx) {
      const chunk = raw.slice(lastIdx, match.index);
      parts.push({ type: 'text', text: chunk, value: chunk });
    }
    const url = match[0];
    parts.push({ type: 'link', text: url, href: url, value: url });
    lastIdx = match.index + url.length;
  }

  if (lastIdx < raw.length) {
    const chunk = raw.slice(lastIdx);
    parts.push({ type: 'text', text: chunk, value: chunk });
  }

  return parts.length > 0 ? parts : [{ type: 'text', text: raw, value: raw }];
}
