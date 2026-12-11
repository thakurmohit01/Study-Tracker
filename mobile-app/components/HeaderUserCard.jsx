import { router, usePathname } from 'expo-router';
import { ChevronDown, LogOut, User } from 'lucide-react-native';
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '../constants/Theme';
import { useAuth } from '../context/AuthContext';
import { LetterAvatar } from './LetterAvatar';

export function HeaderUserCard() {
  const theme = useAppTheme();
  const { user, logOut } = useAuth();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  if (!user) return null;

  const isProfileActive = pathname === '/profile';
  const displayName = user.fullName || user.username || user.email;

  const openProfile = () => {
    setMenuOpen(false);
    if (pathname !== '/profile') {
      router.push('/profile');
    }
  };

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.pill,
          {
            backgroundColor: isProfileActive ? theme.accentSoft : theme.cardMuted,
            borderColor: theme.border,
          },
        ]}>
        <Pressable
          onPress={openProfile}
          accessibilityRole="button"
          accessibilityLabel="View profile"
          style={styles.mainBtn}>
          <LetterAvatar name={user.fullName || user.username} size="sm" />
          <Text
            numberOfLines={1}
            style={[
              styles.nameText,
              { color: isProfileActive ? theme.accent : theme.text },
            ]}>
            {displayName}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setMenuOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Open profile menu"
          hitSlop={6}
          style={styles.chevronBtn}>
          <ChevronDown
            size={15}
            color={isProfileActive ? theme.accent : theme.textMuted}
          />
        </Pressable>
      </View>

      <Modal
        visible={menuOpen}
        transparent
        animationType="none"
        onRequestClose={() => setMenuOpen(false)}>
        <View style={styles.modalContainer}>
          <Pressable
            style={[StyleSheet.absoluteFill, styles.backdrop]}
            onPress={() => setMenuOpen(false)}
          />
          <View
            style={[
              styles.menu,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}>
            <View style={[styles.menuHeader, { borderBottomColor: theme.border }]}>
              <Text style={[styles.menuName, { color: theme.text }]} numberOfLines={1}>
                {displayName}
              </Text>
              <Text style={[styles.menuEmail, { color: theme.textMuted }]} numberOfLines={1}>
                {user.email}
              </Text>
            </View>

            <Pressable onPress={openProfile} style={styles.menuItem}>
              <User size={16} color={theme.text} />
              <Text style={[styles.menuItemText, { color: theme.text }]}>View profile</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setMenuOpen(false);
                logOut();
              }}
              style={styles.menuItem}>
              <LogOut size={16} color={theme.danger} />
              <Text style={[styles.menuItemText, { color: theme.danger }]}>Log out</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    paddingLeft: 3,
    paddingRight: 6,
    paddingVertical: 3,
    maxWidth: 175,
  },
  mainBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexShrink: 1,
  },
  nameText: {
    fontSize: 13,
    fontWeight: '600',
    maxWidth: 90,
  },
  chevronBtn: {
    paddingLeft: 4,
    paddingVertical: 4,
  },
  modalContainer: {
    flex: 1,
    alignItems: 'flex-end',
    paddingTop: 58,
    paddingRight: 16,
  },
  backdrop: {
    backgroundColor: 'rgba(0,0,0,0.3)',
    zIndex: 1,
  },
  menu: {
    zIndex: 2,
    width: 220,
    borderRadius: 14,
    borderWidth: 1,
    padding: 8,
    gap: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 10,
  },
  menuHeader: {
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderBottomWidth: 1,
    marginBottom: 4,
  },
  menuName: {
    fontSize: 14,
    fontWeight: '700',
  },
  menuEmail: {
    fontSize: 12,
    marginTop: 2,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 8,
  },
  menuItemText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
