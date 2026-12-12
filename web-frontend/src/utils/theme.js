export const THEME_STORAGE_KEY = 'studyflow-theme';
export const MODE_STORAGE_KEY = 'studyflow-mode';

export const DEFAULT_THEME = 'nord-forest';
export const DEFAULT_MODE = 'system';

export const THEMES = [
  {
    id: 'nord-forest',
    label: 'Nord Forest',
    swatchDark: '#a3be8c',
    swatchLight: '#3d7a4f',
  },
  {
    id: 'classic',
    label: 'Classic',
    swatchDark: '#fe8019',
    swatchLight: '#4f46e5',
  },
];

export const MODES = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
];

const BUILTIN_NORD_SUBJECT_COLORS = {
  mathematics: 'var(--subject-1)',
  programming: 'var(--subject-2)',
  science: 'var(--subject-3)',
  'reading & notes': 'var(--subject-4)',
  dsa: 'var(--subject-5)',
};

export const NORD_SUBJECT_CYCLE = ['#d08770', '#88c0d0', '#5e81ac'];
const NORD_SUBJECT_CYCLE_VARS = ['var(--subject-6)', 'var(--subject-7)', 'var(--subject-8)'];

export const NORD_SUBJECT_SWATCHES = [
  '#81a1c1',
  '#a3be8c',
  '#ebcb8b',
  '#b48ead',
  '#bf616a',
  '#d08770',
  '#88c0d0',
  '#5e81ac',
];

export const CLASSIC_SUBJECT_SWATCHES = [
  '#4F46E5',
  '#059669',
  '#D97706',
  '#DB2777',
  '#0891B2',
  '#7C3AED',
  '#DC2626',
];

const NORD_HEX_SET = new Set(NORD_SUBJECT_SWATCHES.map((c) => c.toLowerCase()));

export function resolveSystemMode() {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'dark';
}

export function getSubjectColor(subject, subjects = [], theme = DEFAULT_THEME) {
  if (!subject) return 'var(--text-muted)';
  if (theme !== 'nord-forest') {
    return subject.color || 'var(--accent)';
  }

  const normalized = (subject.name || '').trim().toLowerCase();
  if (BUILTIN_NORD_SUBJECT_COLORS[normalized]) {
    return BUILTIN_NORD_SUBJECT_COLORS[normalized];
  }

  if (subject.color && NORD_HEX_SET.has(subject.color.toLowerCase())) {
    return subject.color;
  }

  let customIdx = 0;
  for (const item of subjects) {
    const itemName = (item.name || '').trim().toLowerCase();
    if (BUILTIN_NORD_SUBJECT_COLORS[itemName]) continue;
    if (item.id === subject.id) {
      return NORD_SUBJECT_CYCLE_VARS[customIdx % NORD_SUBJECT_CYCLE_VARS.length];
    }
    customIdx += 1;
  }

  return NORD_SUBJECT_CYCLE_VARS[0];
}

export function getNextNewSubjectColor(subjects = [], theme = DEFAULT_THEME) {
  if (theme !== 'nord-forest') {
    return CLASSIC_SUBJECT_SWATCHES[subjects.length % CLASSIC_SUBJECT_SWATCHES.length];
  }
  const customCount = subjects.filter((s) => {
    const name = (s.name || '').trim().toLowerCase();
    return !BUILTIN_NORD_SUBJECT_COLORS[name];
  }).length;
  return NORD_SUBJECT_CYCLE[customCount % NORD_SUBJECT_CYCLE.length];
}
