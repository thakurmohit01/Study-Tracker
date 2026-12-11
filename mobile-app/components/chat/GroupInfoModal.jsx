import { Bell, BellOff, LogOut, Plus, Shield, UserMinus, X } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  normalizeUsername,
  validateGroupName,
  validateUsername,
} from '../../../shared/chat/validation';
import { useAppTheme } from '../../constants/Theme';
import { chatService, mapChatError } from '../../services/chatService';
import { LetterAvatar } from '../LetterAvatar';
import { PresenceDot } from './PresenceDot';

export function GroupInfoModal({
  visible,
  onClose,
  conversation,
  currentUserId,
  onlineUserIds,
  friends,
  onToggleMute,
  onGroupUpdated,
  onLeftGroup,
}) {
  const theme = useAppTheme();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [newName, setNewName] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [inviteUsername, setInviteUsername] = useState('');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const isAdmin = conversation?.my_role === 'admin';

  const loadMembers = async () => {
    if (!conversation?.id) return;
    setLoading(true);
    try {
      const list = await chatService.getConversationMembers(conversation.id);
      setMembers(list);
    } catch (err) {
      setError(mapChatError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!visible || !conversation?.id) return;
    setNewName(conversation.name || '');
    setRenaming(false);
    setConfirmLeave(false);
    setConfirmRemoveId('');
    setError('');
    loadMembers();
  }, [visible, conversation?.id]);

  if (!conversation) return null;

  const handleRename = async () => {
    const err = validateGroupName(newName);
    if (err) {
      setError(err);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await chatService.renameGroup(conversation.id, newName.trim());
      setRenaming(false);
      await onGroupUpdated();
    } catch (e) {
      setError(mapChatError(e));
    } finally {
      setBusy(false);
    }
  };

  const handleInvite = async (unameRaw) => {
    const clean = normalizeUsername(unameRaw);
    const err = validateUsername(clean, { required: true });
    if (err) {
      setError(err);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await chatService.inviteToGroup(conversation.id, clean);
      setInviteUsername('');
      await Promise.all([loadMembers(), onGroupUpdated()]);
    } catch (e) {
      setError(mapChatError(e));
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (memberId) => {
    setBusy(true);
    setError('');
    try {
      await chatService.removeGroupMember(conversation.id, memberId);
      setConfirmRemoveId('');
      await Promise.all([loadMembers(), onGroupUpdated()]);
    } catch (e) {
      setError(mapChatError(e));
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    setBusy(true);
    setError('');
    try {
      await chatService.leaveGroup(conversation.id);
      onClose();
      await onLeftGroup(conversation.id);
    } catch (e) {
      setError(mapChatError(e));
    } finally {
      setBusy(false);
    }
  };

  const memberIds = new Set(members.map((m) => m.user_id));
  const invitable = friends.filter((f) => !memberIds.has(f.id));

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: theme.bg }]}>
        <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          <View>
            <Text style={[styles.title, { color: theme.text }]}>Group info</Text>
            <Text style={[styles.subtitle, { color: theme.textMuted }]}>
              {conversation.name}
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            accessibilityLabel="Close group info"
            style={[styles.closeBtn, { borderColor: theme.border }]}>
            <X size={18} color={theme.text} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          {error ? <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text> : null}

          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            {renaming ? (
              <View style={styles.rowGap}>
                <TextInput
                  value={newName}
                  onChangeText={setNewName}
                  maxLength={40}
                  style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border }]}
                />
                <View style={styles.btnPair}>
                  <Pressable
                    onPress={handleRename}
                    disabled={busy}
                    style={[styles.btn, { backgroundColor: theme.accent }]}>
                    <Text style={{ color: theme.onAccent, fontWeight: '700', fontSize: 12 }}>Save</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setRenaming(false)}
                    style={[styles.btnOutline, { borderColor: theme.border }]}>
                    <Text style={{ color: theme.text, fontWeight: '700', fontSize: 12 }}>Cancel</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={styles.spaceBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.mutedSmall, { color: theme.textMuted }]}>Group name</Text>
                  <Text style={[styles.groupTitle, { color: theme.text }]}>{conversation.name}</Text>
                </View>
                {isAdmin && (
                  <Pressable
                    onPress={() => setRenaming(true)}
                    style={[styles.btnOutline, { borderColor: theme.border }]}>
                    <Text style={{ color: theme.text, fontWeight: '700', fontSize: 12 }}>Rename</Text>
                  </Pressable>
                )}
              </View>
            )}

            <View style={styles.spaceBetween}>
              <Text style={[styles.mutedSmall, { color: theme.textMuted }]}>
                {conversation.muted ? 'Notifications muted' : 'Notifications active'}
              </Text>
              <Pressable
                onPress={() => onToggleMute(conversation.id, !conversation.muted)}
                style={[styles.btnOutline, { borderColor: theme.border }]}>
                {conversation.muted ? (
                  <Bell size={14} color={theme.text} />
                ) : (
                  <BellOff size={14} color={theme.text} />
                )}
                <Text style={{ color: theme.text, fontWeight: '700', fontSize: 12 }}>
                  {conversation.muted ? 'Unmute' : 'Mute'}
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>
              INVITE BY USERNAME
            </Text>
            <View style={styles.searchRow}>
              <TextInput
                value={inviteUsername}
                onChangeText={(v) => setInviteUsername(normalizeUsername(v))}
                placeholder="@username"
                placeholderTextColor={theme.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                style={[
                  styles.input,
                  { flex: 1, backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border },
                ]}
              />
              <Pressable
                disabled={busy || inviteUsername.length < 3}
                onPress={() => handleInvite(inviteUsername)}
                style={[styles.btn, { backgroundColor: theme.accentSoft }]}>
                <Plus size={14} color={theme.accent} />
                <Text style={{ color: theme.accent, fontWeight: '700', fontSize: 12 }}>Invite</Text>
              </Pressable>
            </View>

            {invitable.length > 0 && (
              <View style={styles.chipsWrap}>
                {invitable.slice(0, 6).map((f) => (
                  <Pressable
                    key={f.id}
                    onPress={() => handleInvite(f.username)}
                    style={[styles.chip, { borderColor: theme.border, backgroundColor: theme.bg }]}>
                    <Plus size={12} color={theme.accent} />
                    <Text style={{ color: theme.text, fontSize: 12, fontWeight: '600' }}>
                      @{f.username}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>
              MEMBERS ({members.length})
            </Text>
            {loading ? (
              <Text style={{ color: theme.textMuted, fontSize: 13 }}>Loading…</Text>
            ) : (
              members.map((m) => {
                const name = m.display_name || `@${m.username}`;
                const isMe = m.user_id === currentUserId;
                return (
                  <View key={m.user_id} style={[styles.memberRow, { borderColor: theme.border }]}>
                    <View>
                      <LetterAvatar name={name} size="sm" />
                      <PresenceDot online={onlineUserIds.has(m.user_id)} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.nameLine}>
                        <Text style={[styles.memberName, { color: theme.text }]}>
                          {name}{isMe ? ' (You)' : ''}
                        </Text>
                        {m.role === 'admin' && (
                          <View style={[styles.rolePill, { backgroundColor: theme.accentSoft }]}>
                            <Shield size={10} color={theme.accent} />
                            <Text style={{ color: theme.accent, fontSize: 10, fontWeight: '700' }}>
                              Admin
                            </Text>
                          </View>
                        )}
                        {m.status === 'invited' && (
                          <View style={[styles.rolePill, { backgroundColor: theme.cardMuted }]}>
                            <Text style={{ color: theme.textMuted, fontSize: 10, fontWeight: '700' }}>
                              Invited
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text style={{ color: theme.textMuted, fontSize: 12 }}>@{m.username}</Text>
                    </View>

                    {isAdmin && !isMe && (
                      confirmRemoveId === m.user_id ? (
                        <View style={styles.btnPair}>
                          <Pressable
                            onPress={() => handleRemove(m.user_id)}
                            style={[styles.btn, { backgroundColor: theme.danger }]}>
                            <Text style={{ color: theme.onAccent, fontSize: 12, fontWeight: '700' }}>
                              Remove
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() => setConfirmRemoveId('')}
                            style={[styles.btnOutline, { borderColor: theme.border }]}>
                            <Text style={{ color: theme.text, fontSize: 12, fontWeight: '700' }}>
                              Cancel
                            </Text>
                          </Pressable>
                        </View>
                      ) : (
                        <Pressable
                          onPress={() => setConfirmRemoveId(m.user_id)}
                          accessibilityLabel={`Remove ${name}`}
                          style={[styles.btnOutline, { borderColor: theme.border }]}>
                          <UserMinus size={14} color={theme.text} />
                        </Pressable>
                      )
                    )}
                  </View>
                );
              })
            )}
          </View>

          {confirmLeave ? (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={{ color: theme.text, fontWeight: '600', fontSize: 14 }}>
                Leave this group chat?
              </Text>
              <View style={styles.btnPair}>
                <Pressable
                  disabled={busy}
                  onPress={handleLeave}
                  style={[styles.btn, { backgroundColor: theme.danger }]}>
                  <Text style={{ color: theme.onAccent, fontWeight: '700', fontSize: 13 }}>
                    Confirm leave
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setConfirmLeave(false)}
                  style={[styles.btnOutline, { borderColor: theme.border }]}>
                  <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13 }}>Cancel</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable
              onPress={() => setConfirmLeave(true)}
              style={[styles.leaveBtn, { backgroundColor: theme.dangerSoft, borderColor: theme.danger }]}>
              <LogOut size={15} color={theme.danger} />
              <Text style={{ color: theme.danger, fontWeight: '700', fontSize: 14 }}>
                Leave group
              </Text>
            </Pressable>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  title: { fontSize: 18, fontWeight: '700' },
  subtitle: { fontSize: 13, marginTop: 2 },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: 16, gap: 12 },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  spaceBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  mutedSmall: { fontSize: 12 },
  groupTitle: { fontSize: 16, fontWeight: '700' },
  sectionLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
  rowGap: { gap: 8 },
  searchRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  btnPair: { flexDirection: 'row', gap: 6 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 8,
    paddingHorizontal: 12,
    minHeight: 40,
  },
  btnOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    minHeight: 40,
  },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  nameLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  memberName: { fontSize: 14, fontWeight: '600' },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  leaveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 10,
    borderWidth: 1,
    minHeight: 46,
  },
  errorText: { fontSize: 13, fontWeight: '600' },
});
