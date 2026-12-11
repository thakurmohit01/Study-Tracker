import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Bell,
  BellOff,
  Info,
  Phone,
  ShieldBan,
  WifiOff,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  formatMessageDayLabel,
  getMessageDayKey,
} from '../../../shared/chat/validation';
import { LetterAvatar } from '../../components/LetterAvatar';
import { Composer } from '../../components/chat/Composer';
import { GroupInfoModal } from '../../components/chat/GroupInfoModal';
import { MessageBubble } from '../../components/chat/MessageBubble';
import { PresenceDot } from '../../components/chat/PresenceDot';
import { TypingIndicator } from '../../components/chat/TypingIndicator';
import { useAppTheme } from '../../constants/Theme';
import { useAuth } from '../../context/AuthContext';
import { useChat } from '../../context/ChatContext';
import { useMessages } from '../../hooks/useMessages';
import { useTyping } from '../../hooks/useTyping';
import { chatService, mapChatError } from '../../services/chatService';

export default function ChatThreadScreen() {
  const { id } = useLocalSearchParams();
  const conversationId = Array.isArray(id) ? id[0] : id;
  const router = useRouter();
  const theme = useAppTheme();
  const { user, isSupabaseConfigured } = useAuth();
  const {
    conversations,
    connectionStatus,
    friends,
    blockedUserIds,
    onlineUserIds,
    setActiveConversationId,
    refreshConversations,
    markRead,
    toggleMute,
    blockUser,
    reportContent,
    startCall,
    callState,
  } = useChat();

  const [groupInfoOpen, setGroupInfoOpen] = useState(false);
  const [editingMessage, setEditingMessage] = useState(null);
  const [membersMap, setMembersMap] = useState({});
  const [notice, setNotice] = useState('');
  const [confirmBlockTarget, setConfirmBlockTarget] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [reportReason, setReportReason] = useState('');

  const flatListRef = useRef(null);

  const enabled = Boolean(isSupabaseConfigured && user?.id && conversationId);

  useEffect(() => {
    setActiveConversationId(conversationId || null);
    if (conversationId) markRead(conversationId);
    return () => {
      setActiveConversationId(null);
    };
  }, [conversationId, setActiveConversationId, markRead]);

  const conversation = useMemo(
    () => conversations.find((c) => c.id === conversationId) || null,
    [conversations, conversationId]
  );

  const isGroup = conversation?.type === 'group';

  useEffect(() => {
    if (!conversationId || !isGroup) {
      setMembersMap({});
      return;
    }
    let cancelled = false;
    chatService
      .getConversationMembers(conversationId)
      .then((list) => {
        if (cancelled) return;
        const next = {};
        for (const m of list) next[m.user_id] = m;
        setMembersMap(next);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [conversationId, isGroup, conversation?.member_count]);

  const messagesHook = useMessages({ enabled, conversationId, user });
  const typingHook = useTyping({ enabled, conversationId, user });

  useEffect(() => {
    if (conversationId && messagesHook.messages.length > 0) {
      markRead(conversationId);
    }
  }, [conversationId, messagesHook.messages.length, markRead]);

  const visibleMessages = useMemo(
    () => messagesHook.messages.filter((m) => !blockedUserIds.has(m.sender_id)),
    [messagesHook.messages, blockedUserIds]
  );

  const lastOwnSentIndex = useMemo(() => {
    if (isGroup) return -1;
    for (let i = visibleMessages.length - 1; i >= 0; i -= 1) {
      const m = visibleMessages[i];
      if (m.sender_id === user?.id && !String(m.id).startsWith('temp-')) return i;
    }
    return -1;
  }, [visibleMessages, user?.id, isGroup]);

  const title = isGroup
    ? conversation?.name || 'Study group'
    : conversation?.other_display_name ||
      (conversation?.other_username ? `@${conversation.other_username}` : 'Chat');

  const directOnline =
    !isGroup && conversation?.other_user_id
      ? onlineUserIds.has(conversation.other_user_id)
      : false;

  const groupOnlineCount = isGroup
    ? Object.keys(membersMap).filter((uid) => onlineUserIds.has(uid)).length
    : 0;

  const isSeenOnLastOwn =
    !isGroup &&
    lastOwnSentIndex >= 0 &&
    Boolean(conversation?.other_last_read_at) &&
    new Date(conversation.other_last_read_at).getTime() >=
      new Date(visibleMessages[lastOwnSentIndex].created_at).getTime();

  const handleConfirmBlock = async () => {
    if (!confirmBlockTarget) return;
    try {
      await blockUser(confirmBlockTarget.userId);
      setConfirmBlockTarget(null);
      setNotice('User blocked. Messages hidden.');
      setTimeout(() => setNotice(''), 3000);
    } catch (err) {
      setNotice(mapChatError(err));
    }
  };

  const handleReportSubmit = async () => {
    if (!reportTarget) return;
    try {
      await reportContent({
        reportedUserId: reportTarget.sender_id,
        messageId: reportTarget.id,
        reason: reportReason.trim() || 'Inappropriate content',
      });
      setReportTarget(null);
      setReportReason('');
      setNotice('Report submitted.');
      setTimeout(() => setNotice(''), 3000);
    } catch (err) {
      setNotice(mapChatError(err));
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />

      {/* Custom accessible header */}
      <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
        <Pressable
          onPress={() => router.back()}
          accessibilityLabel="Back to conversations"
          style={styles.backBtn}>
          <ArrowLeft size={20} color={theme.text} />
        </Pressable>

        <View>
          <LetterAvatar name={title} size="sm" />
          {!isGroup && <PresenceDot online={directOnline} />}
        </View>

        <Pressable
          disabled={!isGroup}
          onPress={() => isGroup && setGroupInfoOpen(true)}
          style={styles.titleWrap}>
          <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={[styles.subtitle, { color: theme.textMuted }]} numberOfLines={1}>
            {isGroup
              ? `${conversation?.member_count || 1} members · ${Math.max(1, groupOnlineCount)} online`
              : directOnline
              ? 'Online'
              : conversation?.other_username
              ? `@${conversation.other_username}`
              : 'Direct chat'}
          </Text>
        </Pressable>

        <View style={styles.headerActions}>
          {conversation && (
            <Pressable
              disabled={callState !== 'idle'}
              onPress={() => startCall(conversation)}
              accessibilityLabel={isGroup ? 'Start group voice call' : 'Start voice call'}
              style={styles.iconBtn}>
              <Phone
                size={18}
                color={callState !== 'idle' ? theme.textMuted : theme.accent}
              />
            </Pressable>
          )}
          {conversation && (
            <Pressable
              onPress={() => toggleMute(conversation.id, !conversation.muted)}
              accessibilityLabel={conversation.muted ? 'Unmute' : 'Mute'}
              style={styles.iconBtn}>
              {conversation.muted ? (
                <BellOff size={18} color={theme.textMuted} />
              ) : (
                <Bell size={18} color={theme.text} />
              )}
            </Pressable>
          )}
          {!isGroup && conversation?.other_user_id && (
            <Pressable
              onPress={() =>
                setConfirmBlockTarget({ userId: conversation.other_user_id, name: title })
              }
              accessibilityLabel="Block user"
              style={styles.iconBtn}>
              <ShieldBan size={18} color={theme.text} />
            </Pressable>
          )}
          {isGroup && (
            <Pressable
              onPress={() => setGroupInfoOpen(true)}
              accessibilityLabel="Group info"
              style={styles.iconBtn}>
              <Info size={18} color={theme.accent} />
            </Pressable>
          )}
        </View>
      </View>

      {connectionStatus !== 'connected' && (
        <View style={[styles.banner, { backgroundColor: theme.accentSoft }]}>
          <WifiOff size={14} color={theme.accent} />
          <Text style={{ color: theme.accent, fontSize: 12, fontWeight: '600' }}>
            Reconnecting…
          </Text>
        </View>
      )}

      {notice ? (
        <View style={[styles.banner, { backgroundColor: theme.accentSoft }]}>
          <Text style={{ color: theme.accent, fontSize: 12, fontWeight: '600' }}>{notice}</Text>
        </View>
      ) : null}

      {confirmBlockTarget && (
        <View style={[styles.inlineBar, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          <Text style={{ color: theme.text, fontSize: 13, flex: 1 }}>
            Block {confirmBlockTarget.name}?
          </Text>
          <Pressable
            onPress={handleConfirmBlock}
            style={[styles.barBtn, { backgroundColor: theme.danger }]}>
            <Text style={{ color: theme.onAccent, fontSize: 12, fontWeight: '700' }}>Block</Text>
          </Pressable>
          <Pressable
            onPress={() => setConfirmBlockTarget(null)}
            style={[styles.barBtnOutline, { borderColor: theme.border }]}>
            <Text style={{ color: theme.text, fontSize: 12, fontWeight: '700' }}>Cancel</Text>
          </Pressable>
        </View>
      )}

      {reportTarget && (
        <View style={[styles.inlineBar, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          <TextInput
            value={reportReason}
            onChangeText={setReportReason}
            placeholder="Reason (optional)..."
            placeholderTextColor={theme.textMuted}
            style={[styles.reportInput, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border }]}
          />
          <Pressable
            onPress={handleReportSubmit}
            style={[styles.barBtn, { backgroundColor: theme.danger }]}>
            <Text style={{ color: theme.onAccent, fontSize: 12, fontWeight: '700' }}>Report</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setReportTarget(null);
              setReportReason('');
            }}
            style={[styles.barBtnOutline, { borderColor: theme.border }]}>
            <Text style={{ color: theme.text, fontSize: 12, fontWeight: '700' }}>Cancel</Text>
          </Pressable>
        </View>
      )}

      {messagesHook.loading && visibleMessages.length === 0 ? (
        <View style={styles.centerBox}>
          <ActivityIndicator color={theme.accent} />
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={visibleMessages}
          keyExtractor={(item) => item.id || item.client_id}
          contentContainerStyle={styles.listContent}
          onContentSizeChange={() => {
            flatListRef.current?.scrollToEnd({ animated: false });
          }}
          ListHeaderComponent={
            messagesHook.hasMore ? (
              <Pressable
                onPress={messagesHook.loadOlder}
                disabled={messagesHook.loadingOlder}
                style={styles.loadOlderBtn}>
                <Text style={{ color: theme.accent, fontSize: 13, fontWeight: '700' }}>
                  {messagesHook.loadingOlder ? 'Loading…' : 'Load older messages'}
                </Text>
              </Pressable>
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.centerBox}>
              <Text style={{ color: theme.textMuted, fontSize: 13 }}>
                No messages yet. Say hi!
              </Text>
            </View>
          }
          renderItem={({ item, index }) => {
            const prev = index > 0 ? visibleMessages[index - 1] : null;
            const dayKey = getMessageDayKey(item.created_at);
            const prevDayKey = prev ? getMessageDayKey(prev.created_at) : '';
            const showDaySep = dayKey !== prevDayKey;
            const showSenderHeader = !prev || showDaySep || prev.sender_id !== item.sender_id;

            const member = membersMap[item.sender_id];
            const senderName =
              member?.display_name ||
              (member?.username ? `@${member.username}` : '') ||
              (item.sender_id === conversation?.other_user_id ? title : 'Deleted user');

            return (
              <View>
                {showDaySep && (
                  <View style={styles.daySepWrap}>
                    <View
                      style={[
                        styles.daySepPill,
                        { backgroundColor: theme.cardMuted, borderColor: theme.border },
                      ]}>
                      <Text style={{ color: theme.textMuted, fontSize: 11, fontWeight: '600' }}>
                        {formatMessageDayLabel(item.created_at)}
                      </Text>
                    </View>
                  </View>
                )}

                <MessageBubble
                  message={item}
                  isOwn={item.sender_id === user?.id}
                  isGroup={isGroup}
                  showSenderHeader={showSenderHeader}
                  senderName={senderName}
                  showSeen={index === lastOwnSentIndex && isSeenOnLastOwn}
                  onRetry={messagesHook.retryMessage}
                  onStartEdit={(m) => setEditingMessage(m)}
                  onDelete={messagesHook.deleteMessage}
                  onReport={(m) => setReportTarget(m)}
                  onBlockSender={(uid, name) => setConfirmBlockTarget({ userId: uid, name })}
                />
              </View>
            );
          }}
        />
      )}

      {messagesHook.sendError ? (
        <View style={[styles.banner, { backgroundColor: theme.dangerSoft }]}>
          <Text style={{ color: theme.danger, fontSize: 12, fontWeight: '600' }}>
            {messagesHook.sendError}
          </Text>
        </View>
      ) : null}

      <TypingIndicator typingUsers={typingHook.typingUsers} />

      <Composer
        disabled={false}
        editingMessage={editingMessage}
        onCancelEdit={() => setEditingMessage(null)}
        onSaveEdit={async (msgId, newBody) => {
          await messagesHook.editMessage(msgId, newBody);
          setEditingMessage(null);
        }}
        onSend={messagesHook.sendMessage}
        onTypingChange={typingHook.sendTyping}
      />

      <GroupInfoModal
        visible={groupInfoOpen}
        onClose={() => setGroupInfoOpen(false)}
        conversation={isGroup ? conversation : null}
        currentUserId={user?.id}
        onlineUserIds={onlineUserIds}
        friends={friends}
        onToggleMute={toggleMute}
        onGroupUpdated={refreshConversations}
        onLeftGroup={async () => {
          await refreshConversations();
          router.back();
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingTop: Platform.OS === 'ios' ? 48 : 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: { flex: 1, minWidth: 0 },
  title: { fontSize: 16, fontWeight: '700' },
  subtitle: { fontSize: 12 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  inlineBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  reportInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 13,
  },
  barBtn: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  barBtnOutline: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  listContent: { padding: 12, paddingBottom: 18 },
  loadOlderBtn: { alignItems: 'center', paddingVertical: 10 },
  daySepWrap: { alignItems: 'center', marginVertical: 10 },
  daySepPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
});
