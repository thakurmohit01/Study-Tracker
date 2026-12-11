import { useRouter } from 'expo-router';
import {
  BellOff,
  Check,
  ChevronDown,
  ChevronRight,
  MessageSquare,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { formatMessageTime } from '../../../shared/chat/validation';
import { LetterAvatar } from '../../components/LetterAvatar';
import { FindFriendModal } from '../../components/chat/FindFriendModal';
import { NewGroupModal } from '../../components/chat/NewGroupModal';
import { PresenceDot } from '../../components/chat/PresenceDot';
import { UsernameSetupModal } from '../../components/chat/UsernameSetupModal';
import { useAppTheme } from '../../constants/Theme';
import { useAuth } from '../../context/AuthContext';
import { useChat } from '../../context/ChatContext';

export default function ChatTabScreen() {
  const theme = useAppTheme();
  const router = useRouter();
  const { user, isSupabaseConfigured } = useAuth();
  const {
    conversations,
    loading,
    error,
    refreshConversations,
    openOrCreateDirect,
    createGroup,
    friends,
    friendRequests,
    groupInvites,
    blockedUsers,
    searchQuery,
    setSearchQuery,
    searchResults,
    searching,
    searchError,
    sendFriendRequest,
    cancelFriendRequest,
    respondFriendRequest,
    acceptIncomingFromUser,
    removeFriend,
    respondGroupInvite,
    unblockUser,
    onlineUserIds,
  } = useChat();

  const [filter, setFilter] = useState('');
  const [invitesExpanded, setInvitesExpanded] = useState(true);
  const [findOpen, setFindOpen] = useState(false);
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [busyInviteKey, setBusyInviteKey] = useState('');

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => {
      const title = (c.type === 'group' ? c.name : c.other_display_name) || '';
      const handle = c.other_username || '';
      const preview = c.last_message_preview || '';
      return (
        title.toLowerCase().includes(q) ||
        handle.toLowerCase().includes(q) ||
        preview.toLowerCase().includes(q)
      );
    });
  }, [conversations, filter]);

  if (!isSupabaseConfigured) {
    return (
      <View style={[styles.setupWrap, { backgroundColor: theme.bg }]}>
        <View style={[styles.setupCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={[styles.setupIcon, { backgroundColor: theme.accentSoft }]}>
            <MessageSquare size={26} color={theme.accent} />
          </View>
          <Text style={[styles.setupTitle, { color: theme.text }]}>
            Connect Supabase for Real-Time Chat
          </Text>
          <Text style={[styles.setupSub, { color: theme.textMuted }]}>
            Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in
            mobile-app/.env, run the SQL schema script in Supabase, and reload Expo.
          </Text>
        </View>
      </View>
    );
  }

  const needsUsername = Boolean(user && !user.username);
  const invitesCount = friendRequests.length + groupInvites.length;

  const openThread = (id) => {
    router.push(`/chat/${id}`);
  };

  const handleMessageFriend = async (friendId) => {
    const conversationId = await openOrCreateDirect(friendId);
    openThread(conversationId);
  };

  const handleCreateGroup = async (name, usernames) => {
    const conversationId = await createGroup(name, usernames);
    openThread(conversationId);
  };

  const renderHeader = () => (
    <View style={styles.listTop}>
      <View style={styles.actionsRow}>
        <Pressable
          onPress={() => setFindOpen(true)}
          style={[styles.topActionBtn, { backgroundColor: theme.accentSoft }]}>
          <UserPlus size={16} color={theme.accent} />
          <Text style={[styles.topActionText, { color: theme.accent }]}>Find friend</Text>
        </Pressable>
        <Pressable
          onPress={() => setNewGroupOpen(true)}
          style={[styles.topActionBtn, { backgroundColor: theme.accent }]}>
          <Users size={16} color={theme.onAccent} />
          <Text style={[styles.topActionText, { color: theme.onAccent }]}>New group</Text>
        </Pressable>
      </View>

      <View style={[styles.searchBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Search size={16} color={theme.textMuted} />
        <TextInput
          value={filter}
          onChangeText={setFilter}
          placeholder="Filter conversations..."
          placeholderTextColor={theme.textMuted}
          style={[styles.searchInput, { color: theme.text }]}
        />
      </View>

      {invitesCount > 0 && (
        <View style={[styles.invitesBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Pressable
            onPress={() => setInvitesExpanded((v) => !v)}
            style={styles.invitesHeader}>
            <View style={styles.invitesHeaderLeft}>
              {invitesExpanded ? (
                <ChevronDown size={16} color={theme.text} />
              ) : (
                <ChevronRight size={16} color={theme.text} />
              )}
              <Text style={[styles.invitesTitle, { color: theme.text }]}>Invites</Text>
              <View style={[styles.badge, { backgroundColor: theme.accent }]}>
                <Text style={[styles.badgeText, { color: theme.onAccent }]}>{invitesCount}</Text>
              </View>
            </View>
          </Pressable>

          {invitesExpanded && (
            <View style={styles.invitesList}>
              {friendRequests.map((req) => (
                <View
                  key={req.id}
                  style={[styles.inviteRow, { backgroundColor: theme.bg, borderColor: theme.border }]}>
                  <LetterAvatar
                    name={req.sender_display_name || req.sender_username}
                    size="sm"
                  />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[styles.inviteName, { color: theme.text }]} numberOfLines={1}>
                      {req.sender_display_name || `@${req.sender_username}`}
                    </Text>
                    <Text style={[styles.inviteSub, { color: theme.textMuted }]} numberOfLines={1}>
                      @{req.sender_username} · Friend request
                    </Text>
                  </View>
                  <Pressable
                    disabled={Boolean(busyInviteKey)}
                    onPress={async () => {
                      setBusyInviteKey(req.id);
                      try {
                        await respondFriendRequest(req.id, 'accept');
                      } finally {
                        setBusyInviteKey('');
                      }
                    }}
                    style={[styles.inviteBtn, { backgroundColor: theme.accent }]}>
                    <Check size={14} color={theme.onAccent} />
                  </Pressable>
                  <Pressable
                    disabled={Boolean(busyInviteKey)}
                    onPress={async () => {
                      setBusyInviteKey(req.id);
                      try {
                        await respondFriendRequest(req.id, 'decline');
                      } finally {
                        setBusyInviteKey('');
                      }
                    }}
                    style={[styles.inviteBtnOutline, { borderColor: theme.border }]}>
                    <X size={14} color={theme.text} />
                  </Pressable>
                </View>
              ))}

              {groupInvites.map((inv) => (
                <View
                  key={inv.conversation_id}
                  style={[styles.inviteRow, { backgroundColor: theme.bg, borderColor: theme.border }]}>
                  <LetterAvatar name={inv.group_name} size="sm" />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[styles.inviteName, { color: theme.text }]} numberOfLines={1}>
                      {inv.group_name}
                    </Text>
                    <Text style={[styles.inviteSub, { color: theme.textMuted }]} numberOfLines={1}>
                      Group invite from @{inv.inviter_username || 'member'}
                    </Text>
                  </View>
                  <Pressable
                    disabled={Boolean(busyInviteKey)}
                    onPress={async () => {
                      setBusyInviteKey(inv.conversation_id);
                      try {
                        await respondGroupInvite(inv.conversation_id, 'accept');
                      } finally {
                        setBusyInviteKey('');
                      }
                    }}
                    style={[styles.inviteBtn, { backgroundColor: theme.accent }]}>
                    <Check size={14} color={theme.onAccent} />
                  </Pressable>
                  <Pressable
                    disabled={Boolean(busyInviteKey)}
                    onPress={async () => {
                      setBusyInviteKey(inv.conversation_id);
                      try {
                        await respondGroupInvite(inv.conversation_id, 'decline');
                      } finally {
                        setBusyInviteKey('');
                      }
                    }}
                    style={[styles.inviteBtnOutline, { borderColor: theme.border }]}>
                    <X size={14} color={theme.text} />
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      {error ? (
        <View style={[styles.errorCard, { backgroundColor: theme.dangerSoft, borderColor: theme.danger }]}>
          <Text style={{ color: theme.danger, fontWeight: '600', fontSize: 13 }}>{error}</Text>
          <Pressable onPress={refreshConversations}>
            <Text style={{ color: theme.accent, fontWeight: '700', fontSize: 13 }}>Retry</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderHeader}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator color={theme.accent} />
            </View>
          ) : (
            <View style={styles.emptyBox}>
              <Text style={[styles.emptyText, { color: theme.textMuted }]}>
                {conversations.length === 0
                  ? 'No chats yet. Find a friend by username to start chatting.'
                  : 'No conversations match your filter.'}
              </Text>
              {conversations.length === 0 && (
                <Pressable
                  onPress={() => setFindOpen(true)}
                  style={[styles.topActionBtn, { backgroundColor: theme.accentSoft }]}>
                  <UserPlus size={16} color={theme.accent} />
                  <Text style={[styles.topActionText, { color: theme.accent }]}>Find friend</Text>
                </Pressable>
              )}
            </View>
          )
        }
        renderItem={({ item }) => {
          const isGroup = item.type === 'group';
          const title = isGroup
            ? item.name || 'Study group'
            : item.other_display_name || `@${item.other_username || 'friend'}`;
          const isOnline =
            !isGroup && item.other_user_id ? onlineUserIds.has(item.other_user_id) : false;
          const unread = Number(item.unread_count) || 0;

          return (
            <Pressable
              onPress={() => openThread(item.id)}
              style={[
                styles.convoCard,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}>
              <View>
                <LetterAvatar name={title} size="md" />
                {!isGroup && <PresenceDot online={isOnline} />}
              </View>

              <View style={styles.convoMeta}>
                <View style={styles.convoTop}>
                  <View style={styles.convoTitleRow}>
                    {isGroup && <Users size={13} color={theme.accent} />}
                    <Text style={[styles.convoTitle, { color: theme.text }]} numberOfLines={1}>
                      {title}
                    </Text>
                    {isGroup && item.member_count > 0 && (
                      <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                        ({item.member_count})
                      </Text>
                    )}
                  </View>
                  <Text style={{ color: theme.textMuted, fontSize: 11 }}>
                    {item.last_message_at ? formatMessageTime(item.last_message_at) : ''}
                  </Text>
                </View>

                <View style={styles.convoBottom}>
                  <Text style={[styles.convoPreview, { color: theme.textMuted }]} numberOfLines={1}>
                    {item.last_message_preview || 'No messages yet'}
                  </Text>
                  <View style={styles.convoBadges}>
                    {item.muted && <BellOff size={13} color={theme.textMuted} />}
                    {unread > 0 && !item.muted && (
                      <View style={[styles.badge, { backgroundColor: theme.accent }]}>
                        <Text style={[styles.badgeText, { color: theme.onAccent }]}>
                          {unread > 99 ? '99+' : unread}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              </View>
            </Pressable>
          );
        }}
      />

      <UsernameSetupModal visible={needsUsername} />

      <FindFriendModal
        visible={findOpen}
        onClose={() => setFindOpen(false)}
        myUsername={user?.username}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        searchResults={searchResults}
        searching={searching}
        searchError={searchError}
        friends={friends}
        blockedUsers={blockedUsers}
        onlineUserIds={onlineUserIds}
        onSendRequest={sendFriendRequest}
        onCancelRequest={cancelFriendRequest}
        onAcceptIncoming={acceptIncomingFromUser}
        onRemoveFriend={removeFriend}
        onMessageFriend={handleMessageFriend}
        onUnblockUser={unblockUser}
      />

      <NewGroupModal
        visible={newGroupOpen}
        onClose={() => setNewGroupOpen(false)}
        friends={friends}
        onCreateGroup={handleCreateGroup}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  setupWrap: { flex: 1, justifyContent: 'center', padding: 20 },
  setupCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  setupIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setupTitle: { fontSize: 17, fontWeight: '700', textAlign: 'center' },
  setupSub: { fontSize: 13, lineHeight: 20, textAlign: 'center' },
  listContent: { padding: 14, gap: 10, paddingBottom: 28 },
  listTop: { gap: 10, marginBottom: 4 },
  actionsRow: { flexDirection: 'row', gap: 8 },
  topActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  topActionText: { fontSize: 13, fontWeight: '700' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 8 },
  invitesBox: { borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  invitesHeader: {
    paddingHorizontal: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  invitesHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  invitesTitle: { fontSize: 13, fontWeight: '700' },
  invitesList: { paddingHorizontal: 10, paddingBottom: 10, gap: 8 },
  inviteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  inviteName: { fontSize: 13, fontWeight: '600' },
  inviteSub: { fontSize: 11 },
  inviteBtn: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteBtnOutline: {
    width: 38,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorCard: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  centerBox: { paddingVertical: 40, alignItems: 'center' },
  emptyBox: { paddingVertical: 40, alignItems: 'center', gap: 12, paddingHorizontal: 20 },
  emptyText: { fontSize: 13, textAlign: 'center', lineHeight: 20 },
  convoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderWidth: 1,
    borderRadius: 12,
    minHeight: 68,
  },
  convoMeta: { flex: 1, minWidth: 0, gap: 4 },
  convoTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  convoTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1, minWidth: 0 },
  convoTitle: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
  convoBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  convoPreview: { fontSize: 13, flex: 1 },
  convoBadges: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 11, fontWeight: '700' },
});
