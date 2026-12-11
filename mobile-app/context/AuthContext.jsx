import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { normalizeUsername, validateUsername } from '../../shared/chat/validation';
import { getSupabaseClient, isSupabaseConfigured } from '../services/supabase';
import { hashPassword, verifyPassword } from '../utils/crypto';
import { generateUUID } from '../utils/id';
import { getDefaultTimezone } from '../utils/validation';

const ACCOUNTS_KEY = 'studyflow_mobile_accounts_v1';
const SESSION_KEY = 'studyflow_mobile_auth_session_v1';

export function getDefaultProfileFields() {
  return {
    fullName: '',
    username: '',
    phone: '',
    dob: '',
    institution: '',
    course: '',
    yearOrSemester: '',
    preparingFor: '',
    cityCountry: '',
    timezone: getDefaultTimezone(),
    dailyTargetHours: 5,
    bio: '',
  };
}

async function safeGetItem(key) {
  if (Platform.OS === 'web' && typeof window === 'undefined') return null;
  return AsyncStorage.getItem(key);
}

async function safeSetItem(key, val) {
  if (Platform.OS === 'web' && typeof window === 'undefined') return;
  await AsyncStorage.setItem(key, val);
}

async function safeRemoveItem(key) {
  if (Platform.OS === 'web' && typeof window === 'undefined') return;
  await AsyncStorage.removeItem(key);
}

async function loadAccounts() {
  try {
    const raw = await safeGetItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function saveAccounts(accounts) {
  await safeSetItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

function mapFriendlyAuthError(err) {
  const code = String(err?.code || err?.message || '').toLowerCase();
  if (code.includes('already') || code.includes('duplicate') || code.includes('409')) {
    return 'An account with this email is already registered. Try logging in instead.';
  }
  if (code.includes('username_taken') || code.includes('idx_profiles_username_ci')) {
    return 'That username is already taken. Please choose another one.';
  }
  if (code.includes('weak') || code.includes('password_short')) {
    return 'Please choose a stronger password (at least 8 characters).';
  }
  if (code.includes('rate') || code.includes('too_many') || code.includes('429')) {
    return 'Too many attempts right now. Please wait a moment and try again.';
  }
  if (code.includes('network') || code.includes('fetch')) {
    return 'Network connection error. Please check your connection and try again.';
  }
  if (code.includes('invalid_credentials') || code.includes('invalid login')) {
    return 'Incorrect email or password. Please check and try again.';
  }
  if (code.includes('email not confirmed')) {
    return 'Please confirm your email address from your inbox before logging in.';
  }
  return 'Something went wrong while completing your request. Please try again.';
}

function stripPasswordHash(account) {
  if (!account) return null;
  const { passwordHash: _ignored, ...safeUser } = account;
  return safeUser;
}

function mapSupabaseProfileRow(authUser, row) {
  const meta = authUser?.user_metadata || {};
  return {
    id: authUser.id,
    email: row?.email || authUser.email || '',
    fullName: row?.full_name ?? meta.full_name ?? '',
    username: row?.username ?? meta.username ?? '',
    phone: row?.phone ?? meta.phone ?? '',
    dob: row?.dob ?? meta.dob ?? '',
    institution: row?.institution ?? meta.institution ?? '',
    course: row?.course ?? meta.course ?? '',
    yearOrSemester: row?.year_or_semester ?? meta.year_or_semester ?? '',
    preparingFor: row?.preparing_for ?? meta.preparing_for ?? '',
    cityCountry: row?.city_country ?? meta.city_country ?? '',
    timezone: row?.timezone || meta.timezone || getDefaultTimezone(),
    dailyTargetHours: Number(row?.daily_target_hours ?? meta.daily_target_hours ?? 5),
    bio: row?.bio ?? meta.bio ?? '',
    createdAt: row?.created_at || authUser.created_at,
    updatedAt: row?.updated_at || authUser.updated_at || new Date().toISOString(),
  };
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);

  const loadSupabaseProfile = useCallback(async (client, authUser) => {
    if (!authUser) {
      setUser(null);
      return null;
    }
    const { data } = await client
      .from('profiles')
      .select('*')
      .eq('id', authUser.id)
      .maybeSingle();
    const mapped = mapSupabaseProfileRow(authUser, data);
    setUser(mapped);
    return mapped;
  }, []);

  useEffect(() => {
    let mounted = true;
    const supabase = getSupabaseClient();

    if (supabase) {
      supabase.auth
        .getSession()
        .then(async ({ data }) => {
          if (!mounted) return;
          const authUser = data.session?.user ?? null;
          if (authUser) {
            await loadSupabaseProfile(supabase, authUser);
          } else {
            setUser(null);
          }
          if (mounted) setIsCheckingSession(false);
        })
        .catch(() => {
          if (mounted) setIsCheckingSession(false);
        });

      const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
        if (!mounted) return;
        const authUser = session?.user ?? null;
        if (authUser) {
          loadSupabaseProfile(supabase, authUser);
        } else {
          setUser(null);
        }
      });

      return () => {
        mounted = false;
        listener.subscription.unsubscribe();
      };
    }

    (async () => {
      try {
        const sessionRaw = await safeGetItem(SESSION_KEY);
        if (sessionRaw) {
          const session = JSON.parse(sessionRaw);
          if (session?.userId) {
            const accounts = await loadAccounts();
            const found = accounts.find((acc) => acc.id === session.userId);
            if (found && mounted) {
              setUser(stripPasswordHash(found));
            } else if (!found) {
              await safeRemoveItem(SESSION_KEY);
            }
          }
        }
      } catch {
        // Ignore corrupt session
      } finally {
        if (mounted) setIsCheckingSession(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [loadSupabaseProfile]);

  const checkUsernameAvailable = useCallback(
    async (username) => {
      const clean = normalizeUsername(username);
      if (validateUsername(clean, { required: true })) return false;

      const supabase = getSupabaseClient();
      if (supabase) {
        const { data, error } = await supabase.rpc('check_username_available', {
          p_username: clean,
        });
        if (error) throw new Error(mapFriendlyAuthError(error));
        return Boolean(data);
      }

      const accounts = await loadAccounts();
      return !accounts.some(
        (acc) => normalizeUsername(acc.username) === clean && acc.id !== user?.id
      );
    },
    [user?.id]
  );

  const signUp = useCallback(
    async ({ email, password, profile }) => {
      try {
        const normalizedEmail = String(email ?? '').trim().toLowerCase();
        const cleanUsername = normalizeUsername(profile?.username || '');
        if (cleanUsername && validateUsername(cleanUsername, { required: true })) {
          return { error: validateUsername(cleanUsername, { required: true }) };
        }

        const supabase = getSupabaseClient();
        if (supabase) {
          if (cleanUsername) {
            const available = await checkUsernameAvailable(cleanUsername);
            if (!available) {
              return { error: mapFriendlyAuthError({ code: 'username_taken' }) };
            }
          }

          const defaults = getDefaultProfileFields();
          const parsedTarget = Number(profile?.dailyTargetHours);
          const safeTargetHours =
            !Number.isNaN(parsedTarget) && parsedTarget >= 0.5 && parsedTarget <= 16
              ? parsedTarget
              : defaults.dailyTargetHours;

          const { data, error } = await supabase.auth.signUp({
            email: normalizedEmail,
            password,
            options: {
              data: {
                full_name: String(profile?.fullName ?? '').trim(),
                username: cleanUsername,
                phone: String(profile?.phone ?? '').trim(),
                dob: String(profile?.dob ?? '').trim(),
                institution: String(profile?.institution ?? '').trim(),
                course: String(profile?.course ?? '').trim(),
                year_or_semester: String(profile?.yearOrSemester ?? '').trim(),
                preparing_for: String(profile?.preparingFor ?? '').trim(),
                city_country: String(profile?.cityCountry ?? '').trim(),
                timezone: String(profile?.timezone || defaults.timezone),
                daily_target_hours: safeTargetHours,
                bio: String(profile?.bio ?? '').trim(),
              },
            },
          });

          if (error) {
            return { error: mapFriendlyAuthError(error) };
          }
          if (!data.session) {
            return { user: null, error: null, requiresEmailConfirmation: true };
          }
          const loaded = await loadSupabaseProfile(supabase, data.user);
          return { user: loaded, error: null, requiresEmailConfirmation: false };
        }

        const accounts = await loadAccounts();
        if (accounts.some((acc) => acc.email === normalizedEmail)) {
          return { error: mapFriendlyAuthError({ code: 'already_registered' }) };
        }
        if (cleanUsername && accounts.some((acc) => normalizeUsername(acc.username) === cleanUsername)) {
          return { error: mapFriendlyAuthError({ code: 'username_taken' }) };
        }
        if (String(password ?? '').length < 8) {
          return { error: mapFriendlyAuthError({ code: 'weak_password' }) };
        }

        const passwordHash = await hashPassword(password);
        const now = new Date().toISOString();
        const defaults = getDefaultProfileFields();
        const parsedTarget = Number(profile?.dailyTargetHours);
        const safeTargetHours =
          !Number.isNaN(parsedTarget) && parsedTarget >= 0.5 && parsedTarget <= 16
            ? parsedTarget
            : defaults.dailyTargetHours;

        const newAccount = {
          id: generateUUID(),
          email: normalizedEmail,
          passwordHash,
          fullName: String(profile?.fullName ?? '').trim(),
          username: cleanUsername,
          phone: String(profile?.phone ?? '').trim(),
          dob: String(profile?.dob ?? '').trim(),
          institution: String(profile?.institution ?? '').trim(),
          course: String(profile?.course ?? '').trim(),
          yearOrSemester: String(profile?.yearOrSemester ?? '').trim(),
          preparingFor: String(profile?.preparingFor ?? '').trim(),
          cityCountry: String(profile?.cityCountry ?? '').trim(),
          timezone: String(profile?.timezone || defaults.timezone),
          dailyTargetHours: safeTargetHours,
          bio: String(profile?.bio ?? '').trim(),
          createdAt: now,
          updatedAt: now,
        };

        await saveAccounts([...accounts, newAccount]);
        await safeSetItem(SESSION_KEY, JSON.stringify({ userId: newAccount.id }));
        const safeUser = stripPasswordHash(newAccount);
        setUser(safeUser);
        return { user: safeUser, error: null, requiresEmailConfirmation: false };
      } catch (err) {
        return { error: mapFriendlyAuthError(err) };
      }
    },
    [checkUsernameAvailable, loadSupabaseProfile]
  );

  const logIn = useCallback(
    async ({ email, password, rememberMe = true }) => {
      try {
        const normalizedEmail = String(email ?? '').trim().toLowerCase();
        const supabase = getSupabaseClient();
        if (supabase) {
          const { data, error } = await supabase.auth.signInWithPassword({
            email: normalizedEmail,
            password,
          });
          if (error) return { error: mapFriendlyAuthError(error) };
          const loaded = await loadSupabaseProfile(supabase, data.user);
          return { user: loaded, error: null };
        }

        const accounts = await loadAccounts();
        const found = accounts.find((acc) => acc.email === normalizedEmail);
        if (!found) {
          return { error: mapFriendlyAuthError({ code: 'invalid_credentials' }) };
        }

        const ok = await verifyPassword(password, found.passwordHash);
        if (!ok) {
          return { error: mapFriendlyAuthError({ code: 'invalid_credentials' }) };
        }

        if (rememberMe) {
          await safeSetItem(SESSION_KEY, JSON.stringify({ userId: found.id }));
        } else {
          await safeRemoveItem(SESSION_KEY);
        }

        const safeUser = stripPasswordHash(found);
        setUser(safeUser);
        return { user: safeUser, error: null };
      } catch (err) {
        return { error: mapFriendlyAuthError(err) };
      }
    },
    [loadSupabaseProfile]
  );

  const sendPasswordReset = useCallback(async (email) => {
    const normalizedEmail = String(email ?? '').trim().toLowerCase();
    if (!normalizedEmail) {
      return { error: 'Please enter your email address.' };
    }
    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail);
      if (error) return { error: mapFriendlyAuthError(error) };
      return {
        error: null,
        message: 'If an account exists for that email, a password reset link has been sent.',
      };
    }
    return {
      error: null,
      message:
        'If an account exists for that email, a password reset link has been sent. (Demo mode: email delivery requires Supabase Auth.)',
    };
  }, []);

  const updateProfile = useCallback(
    async (updates) => {
      if (!user) return { error: 'You must be logged in to update your profile.' };
      try {
        const cleanUsername =
          updates.username !== undefined
            ? normalizeUsername(updates.username)
            : normalizeUsername(user.username);

        if (cleanUsername && validateUsername(cleanUsername, { required: true })) {
          return { error: validateUsername(cleanUsername, { required: true }) };
        }

        const supabase = getSupabaseClient();
        if (supabase) {
          const parsedTarget = Number(updates.dailyTargetHours);
          const safeTargetHours =
            updates.dailyTargetHours !== undefined &&
            !Number.isNaN(parsedTarget) &&
            parsedTarget >= 0.5 &&
            parsedTarget <= 16
              ? parsedTarget
              : user.dailyTargetHours;

          const dbUpdates = {
            full_name:
              updates.fullName !== undefined ? String(updates.fullName).trim() : user.fullName,
            username: cleanUsername,
            phone: updates.phone !== undefined ? String(updates.phone).trim() : user.phone,
            dob:
              updates.dob !== undefined
                ? String(updates.dob).trim() || null
                : user.dob || null,
            institution:
              updates.institution !== undefined
                ? String(updates.institution).trim()
                : user.institution,
            course: updates.course !== undefined ? String(updates.course).trim() : user.course,
            year_or_semester:
              updates.yearOrSemester !== undefined
                ? String(updates.yearOrSemester).trim()
                : user.yearOrSemester,
            preparing_for:
              updates.preparingFor !== undefined
                ? String(updates.preparingFor).trim()
                : user.preparingFor,
            city_country:
              updates.cityCountry !== undefined
                ? String(updates.cityCountry).trim()
                : user.cityCountry,
            timezone: updates.timezone !== undefined ? String(updates.timezone) : user.timezone,
            daily_target_hours: safeTargetHours,
            bio: updates.bio !== undefined ? String(updates.bio).trim() : user.bio,
          };

          const { data, error } = await supabase
            .from('profiles')
            .update(dbUpdates)
            .eq('id', user.id)
            .select('*')
            .single();

          if (error) return { error: mapFriendlyAuthError(error) };

          const mapped = mapSupabaseProfileRow({ id: user.id, email: user.email }, data);
          setUser(mapped);
          return { user: mapped, error: null };
        }

        const accounts = await loadAccounts();
        if (
          cleanUsername &&
          accounts.some((acc) => normalizeUsername(acc.username) === cleanUsername && acc.id !== user.id)
        ) {
          return { error: mapFriendlyAuthError({ code: 'username_taken' }) };
        }

        let updatedSafeUser = null;
        const nextAccounts = accounts.map((acc) => {
          if (acc.id !== user.id) return acc;
          const parsedTarget = Number(updates.dailyTargetHours);
          const safeTargetHours =
            updates.dailyTargetHours !== undefined &&
            !Number.isNaN(parsedTarget) &&
            parsedTarget >= 0.5 &&
            parsedTarget <= 16
              ? parsedTarget
              : acc.dailyTargetHours;

          const next = {
            ...acc,
            fullName:
              updates.fullName !== undefined ? String(updates.fullName).trim() : acc.fullName,
            username: cleanUsername,
            phone: updates.phone !== undefined ? String(updates.phone).trim() : acc.phone,
            dob: updates.dob !== undefined ? String(updates.dob).trim() : acc.dob,
            institution:
              updates.institution !== undefined
                ? String(updates.institution).trim()
                : acc.institution,
            course: updates.course !== undefined ? String(updates.course).trim() : acc.course,
            yearOrSemester:
              updates.yearOrSemester !== undefined
                ? String(updates.yearOrSemester).trim()
                : acc.yearOrSemester,
            preparingFor:
              updates.preparingFor !== undefined
                ? String(updates.preparingFor).trim()
                : acc.preparingFor,
            cityCountry:
              updates.cityCountry !== undefined
                ? String(updates.cityCountry).trim()
                : acc.cityCountry,
            timezone: updates.timezone !== undefined ? String(updates.timezone) : acc.timezone,
            dailyTargetHours: safeTargetHours,
            bio: updates.bio !== undefined ? String(updates.bio).trim() : acc.bio,
            updatedAt: new Date().toISOString(),
          };
          updatedSafeUser = stripPasswordHash(next);
          return next;
        });

        await saveAccounts(nextAccounts);
        if (updatedSafeUser) {
          setUser(updatedSafeUser);
        }
        return { user: updatedSafeUser, error: null };
      } catch (err) {
        return { error: mapFriendlyAuthError(err) };
      }
    },
    [user]
  );

  const setMyUsername = useCallback(
    async (username) => {
      const clean = normalizeUsername(username);
      const err = validateUsername(clean, { required: true });
      if (err) return { error: err };

      const supabase = getSupabaseClient();
      if (supabase) {
        try {
          const { data, error } = await supabase.rpc('set_my_username', { p_username: clean });
          if (error) return { error: mapFriendlyAuthError(error) };
          const nextUser = user ? { ...user, username: String(data || clean) } : null;
          setUser(nextUser);
          return { username: String(data || clean), error: null };
        } catch (e) {
          return { error: mapFriendlyAuthError(e) };
        }
      }

      const res = await updateProfile({ username: clean });
      return { username: res.user?.username || clean, error: res.error };
    },
    [user, updateProfile]
  );

  const logOut = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut().catch(() => undefined);
    }
    await safeRemoveItem(SESSION_KEY);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      isCheckingSession,
      isSupabaseConfigured,
      isLocalAuthMode: !isSupabaseConfigured,
      checkUsernameAvailable,
      setMyUsername,
      signUp,
      logIn,
      sendPasswordReset,
      updateProfile,
      logOut,
    }),
    [
      user,
      isCheckingSession,
      checkUsernameAvailable,
      setMyUsername,
      signUp,
      logIn,
      sendPasswordReset,
      updateProfile,
      logOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
