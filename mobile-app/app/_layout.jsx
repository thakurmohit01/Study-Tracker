import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { GraduationCap } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import 'react-native-reanimated';

import { AuthLayout } from '../components/auth/AuthLayout';
import { ForgotPassword } from '../components/auth/ForgotPassword';
import { LoginForm } from '../components/auth/LoginForm';
import { SignUpForm } from '../components/auth/SignUpForm';
import { ToastBanner } from '../components/ui/ToastBanner';
import { VoiceCallOverlay } from '../components/chat/VoiceCallOverlay';
import { ThemeModeProvider, useAppTheme, useThemeMode } from '../constants/Theme';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { ChatProvider } from '../context/ChatContext';
import { StudyProvider, useStudy } from '../context/StudyContext';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  anchor: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

function AuthScreen() {
  const theme = useAppTheme();
  const [mode, setMode] = useState('login');

  if (mode === 'forgot') {
    return (
      <AuthLayout
        title="Reset password"
        subtitle="Enter your account email and we will send reset instructions.">
        <ForgotPassword onBack={() => setMode('login')} />
      </AuthLayout>
    );
  }

  if (mode === 'signup') {
    return (
      <AuthLayout
        title="Create your account"
        subtitle="Track study sessions, reminders, and daily goals."
        footer={
          <View style={styles.toggleRow}>
            <Text style={[styles.toggleMuted, { color: theme.textMuted }]}>
              Already have an account?{' '}
            </Text>
            <Pressable onPress={() => setMode('login')}>
              <Text style={[styles.toggleLink, { color: theme.accent }]}>Log in</Text>
            </Pressable>
          </View>
        }>
        <SignUpForm onSwitchToLogin={() => setMode('login')} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in to continue your study streak."
      footer={
        <View style={styles.toggleRow}>
          <Text style={[styles.toggleMuted, { color: theme.textMuted }]}>New here? </Text>
          <Pressable onPress={() => setMode('signup')}>
            <Text style={[styles.toggleLink, { color: theme.accent }]}>Create account</Text>
          </Pressable>
        </View>
      }>
      <LoginForm onForgotPassword={() => setMode('forgot')} />
    </AuthLayout>
  );
}

function RootGate() {
  const theme = useAppTheme();
  const { themeMode } = useThemeMode();
  const { user, isCheckingSession } = useAuth();
  const { setDailyTargetMinutes } = useStudy();

  useEffect(() => {
    if (user?.dailyTargetHours) {
      setDailyTargetMinutes(Math.round(Number(user.dailyTargetHours) * 60));
    }
    // Sync user's daily target hours to study context on login/switch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  if (isCheckingSession) {
    return (
      <View style={[styles.loadingPage, { backgroundColor: theme.bg }]}>
        <View style={[styles.loadingCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <GraduationCap size={28} color={theme.accent} />
          <Text style={[styles.loadingTitle, { color: theme.text }]}>StudyFlow</Text>
          <Text style={[styles.loadingSub, { color: theme.textMuted }]}>
            Loading your session…
          </Text>
        </View>
      </View>
    );
  }

  return (
    <ThemeProvider value={themeMode === 'gruvbox' ? DarkTheme : DefaultTheme}>
      <View style={styles.root}>
        <ToastBanner />
        {user ? (
          <>
            <Stack>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen
                name="profile"
                options={{
                  title: 'Profile',
                  headerStyle: { backgroundColor: theme.card },
                  headerTintColor: theme.text,
                  headerShadowVisible: false,
                }}
              />
              <Stack.Screen
                name="chat/[id]"
                options={{
                  headerShown: false,
                }}
              />
              <Stack.Screen
                name="modal"
                options={{ presentation: 'modal', title: 'StudyFlow Info' }}
              />
            </Stack>
            <VoiceCallOverlay />
          </>
        ) : (
          <AuthScreen />
        )}
      </View>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return (
    <ThemeModeProvider>
      <AuthProvider>
        <StudyProvider>
          <ChatProvider>
            <RootGate />
          </ChatProvider>
        </StudyProvider>
      </AuthProvider>
    </ThemeModeProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  loadingPage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  loadingCard: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 16,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 10,
  },
  loadingTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  loadingSub: {
    fontSize: 13,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  toggleMuted: {
    fontSize: 14,
  },
  toggleLink: {
    fontSize: 14,
    fontWeight: '700',
  },
});
