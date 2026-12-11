import { Tabs } from 'expo-router';
import {
  BellRing,
  BookOpenCheck,
  LayoutDashboard,
  MessageSquare,
  Moon,
  Sun,
  Timer,
} from 'lucide-react-native';
import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { HeaderUserCard } from '../../components/HeaderUserCard';
import { useClientOnlyValue } from '../../components/useClientOnlyValue';
import { useAppTheme, useThemeMode } from '../../constants/Theme';
import { useChat } from '../../context/ChatContext';

export default function TabLayout() {
  const theme = useAppTheme();
  const { themeMode, toggleTheme } = useThemeMode();
  const { totalUnread, totalInvitesCount } = useChat();

  const headerRight = () => (
    <View style={styles.headerRight}>
      <Pressable
        onPress={toggleTheme}
        accessibilityRole="button"
        accessibilityLabel={themeMode === 'gruvbox' ? 'Switch to light theme' : 'Switch to dark theme'}
        style={[
          styles.themeBtn,
          { backgroundColor: theme.cardMuted, borderColor: theme.border },
        ]}>
        {themeMode === 'gruvbox' ? (
          <Sun size={16} color={theme.gold} />
        ) : (
          <Moon size={16} color={theme.text} />
        )}
      </Pressable>
      <HeaderUserCard />
    </View>
  );

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: theme.textMuted,
        tabBarStyle: {
          backgroundColor: theme.tabBg,
          borderTopColor: theme.border,
          height: Platform.OS === 'web' ? 62 : 64,
          paddingBottom: 8,
          paddingTop: 6,
        },
        headerStyle: {
          backgroundColor: theme.card,
          borderBottomColor: theme.border,
          borderBottomWidth: 1,
        },
        headerTintColor: theme.text,
        headerShadowVisible: false,
        headerShown: useClientOnlyValue(false, true),
        headerRight,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size }) => <LayoutDashboard size={size ?? 22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="timer"
        options={{
          title: 'Timer',
          tabBarIcon: ({ color, size }) => <Timer size={size ?? 22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="reminders"
        options={{
          title: 'Reminders',
          tabBarIcon: ({ color, size }) => <BellRing size={size ?? 22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="journal"
        options={{
          title: 'Journal & Plan',
          tabBarIcon: ({ color, size }) => <BookOpenCheck size={size ?? 22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: 'Chat',
          tabBarIcon: ({ color, size }) => <MessageSquare size={size ?? 22} color={color} />,
          tabBarBadge:
            totalUnread > 0
              ? totalUnread > 99
                ? '99+'
                : totalUnread
              : totalInvitesCount > 0
              ? '!'
              : undefined,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginRight: 12,
  },
  themeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
