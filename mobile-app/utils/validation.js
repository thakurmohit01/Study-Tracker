export function validateFullName(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return 'Full name is required.';
  if (trimmed.length < 2) return 'Full name must be at least 2 characters.';
  if (trimmed.length > 60) return 'Full name must be 60 characters or fewer.';
  return '';
}

export function validateEmail(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return 'Email is required.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return 'Please enter a valid email address.';
  }
  return '';
}

export function getPasswordStrength(password) {
  const value = String(password ?? '');
  if (!value || value.length < 8) return 'weak';

  let score = 0;
  if (value.length >= 10) score += 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1;
  if (/\d/.test(value)) score += 1;
  if (/[^a-zA-Z0-9]/.test(value)) score += 1;

  if (score >= 3) return 'strong';
  if (score >= 1) return 'okay';
  return 'weak';
}

export function validatePassword(value) {
  const str = String(value ?? '');
  if (!str) return 'Password is required.';
  if (str.length < 8) return 'Password must be at least 8 characters.';
  return '';
}

export function validateConfirmPassword(password, confirm) {
  if (!confirm) return 'Please confirm your password.';
  if (password !== confirm) return 'Passwords do not match.';
  return '';
}

export function validateOptionalPhone(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return '';
  if (!/^\d{7,15}$/.test(trimmed)) {
    return 'Phone number must be 7 to 15 digits only.';
  }
  return '';
}

export function validateOptionalBio(value) {
  const str = String(value ?? '');
  if (!str) return '';
  if (str.length > 160) return 'Bio must be 160 characters or fewer.';
  return '';
}

export function validateDailyTargetHours(value) {
  if (value === '' || value === null || value === undefined) return '';
  const num = Number(value);
  if (Number.isNaN(num) || num < 0.5 || num > 16) {
    return 'Daily study target must be between 0.5 and 16 hours.';
  }
  return '';
}

export function getDefaultTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export const COMMON_TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Toronto',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Paris',
  'Europe/Madrid',
  'Africa/Cairo',
  'Africa/Lagos',
  'Asia/Dubai',
  'Asia/Karachi',
  'Asia/Kolkata',
  'Asia/Kathmandu',
  'Asia/Dhaka',
  'Asia/Bangkok',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Australia/Sydney',
  'Pacific/Auckland',
];
