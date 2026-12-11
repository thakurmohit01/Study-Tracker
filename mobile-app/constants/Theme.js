import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

const THEME_KEY = 'studyflow_mobile_theme_v1';

export const SUBJECT_COLORS = [
  '#4F46E5',
  '#059669',
  '#D97706',
  '#DB2777',
  '#0891B2',
  '#7C3AED',
  '#DC2626',
  '#0D9488',
];

export const LIGHT_PALETTE = {
  mode: 'light',
  bg: '#F6F3EC',
  sidebar: '#EFEBE2',
  card: '#FFFFFF',
  cardAlt: '#ECE8DE',
  cardMuted: '#ECE8DE',
  border: '#E4DFD3',
  text: '#1F1D2B',
  textMuted: '#6B6880',
  primary: '#4F46E5',
  accent: '#4F46E5',
  accentHover: '#4338CA',
  primarySoft: '#E8E6FB',
  accentSoft: '#E8E6FB',
  onAccent: '#FFFFFF',
  gold: '#4F46E5',
  ringPctColor: '#1F1D2B',
  success: '#059669',
  successSoft: '#ECFDF5',
  warning: '#D97706',
  streak: '#D97706',
  warningSoft: '#FEF3C7',
  danger: '#DC2626',
  dangerSoft: '#FEF2F2',
  tabBg: '#EFEBE2',
  inputBg: '#F6F3EC',
};

export const GRUVBOX_PALETTE = {
  mode: 'gruvbox',
  bg: '#1D1B18',
  sidebar: '#1D1B18',
  card: '#282520',
  cardAlt: '#3C3836',
  cardMuted: '#3C3836',
  border: '#3C3836',
  text: '#EBDBB2',
  textMuted: '#A89984',
  primary: '#FE8019',
  accent: '#FE8019',
  accentHover: '#FABD2F',
  primarySoft: 'rgba(254, 128, 25, 0.14)',
  accentSoft: 'rgba(254, 128, 25, 0.14)',
  onAccent: '#1D1B18',
  gold: '#FABD2F',
  ringPctColor: '#FABD2F',
  success: '#B8BB26',
  successSoft: 'rgba(184, 187, 38, 0.14)',
  warning: '#FABD2F',
  streak: '#FABD2F',
  warningSoft: 'rgba(250, 189, 47, 0.14)',
  danger: '#FB4934',
  dangerSoft: 'rgba(251, 73, 52, 0.14)',
  tabBg: '#1D1B18',
  inputBg: '#1D1B18',
};

const ThemeModeContext = createContext({
  themeMode: 'gruvbox',
  setThemeMode: () => {},
  toggleTheme: () => {},
});

export function ThemeModeProvider({ children }) {
  const [themeMode, setThemeModeState] = useState('gruvbox');

  useEffect(() => {
    if (Platform.OS === 'web' && typeof window === 'undefined') return;
    AsyncStorage.getItem(THEME_KEY)
      .then((saved) => {
        if (saved === 'light' || saved === 'gruvbox') {
          setThemeModeState(saved);
        }
      })
      .catch(() => undefined);
  }, []);

  const setThemeMode = useCallback((next) => {
    const valid = next === 'light' ? 'light' : 'gruvbox';
    setThemeModeState(valid);
    if (!(Platform.OS === 'web' && typeof window === 'undefined')) {
      AsyncStorage.setItem(THEME_KEY, valid).catch(() => undefined);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeModeState((curr) => {
      const next = curr === 'gruvbox' ? 'light' : 'gruvbox';
      if (!(Platform.OS === 'web' && typeof window === 'undefined')) {
        AsyncStorage.setItem(THEME_KEY, next).catch(() => undefined);
      }
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ themeMode, setThemeMode, toggleTheme }),
    [themeMode, setThemeMode, toggleTheme]
  );

  return <ThemeModeContext.Provider value={value}>{children}</ThemeModeContext.Provider>;
}

export function useThemeMode() {
  return useContext(ThemeModeContext);
}

export function useAppTheme() {
  const { themeMode } = useThemeMode();
  return themeMode === 'light' ? LIGHT_PALETTE : GRUVBOX_PALETTE;
}
