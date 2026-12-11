import { Check, MessageSquare, Search, ShieldOff, UserMinus, UserPlus, X } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { normalizeUsername } from '../../../shared/chat/validation';
import { useAppTheme } from '../../constants/Theme';
import { LetterAvatar } from '../LetterAvatar';
import { PresenceDot } from './PresenceDot';

export function FindFriendModal({
  visible,
  onClose,
  myUsername,
  searchQuery,
  setSearchQuery,
  searchResults,
  searching,
  searchError,
  friends,
  blockedUsers,
  onlineUserIds,
  onSendRequest,
  onCancelRequest,
  onAcceptIncoming,
  onRemoveFriend,
  onMessageFriend,
  onUnblockUser,
}) {
  const theme = useAppTheme();
  const [activeTab, setActiveTab] = useState('find');
  const [busyId, setBusyId] = useState('');
  const [confirmRemoveId, setConfirmRemoveId] = useState('');
  const [actionError, setActionError] = useState('');

  const cleanQuery = normalizeUsername(searchQuery);

  const run = async (id, fn) => {
    setBusyId(id);
    setActionError('');
    try {
      await fn();
    } catch (err) {
      setActionError(err?.message || 'Action failed.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: theme.bg }]}>
        <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          <View>
            <Text style={[styles.title, { color: theme.text }]}>Friends & People</Text>
            {myUsername ? (
              <Text style={[styles.handle, { color: theme.accent }]}>@{myUsername}</Text>
            ) : null}
          </View>
          <Pressable
            onPress={onClose}
            accessibilityLabel="Close Find friend"
            style={[styles.closeBtn, { borderColor: theme.border }]}>
            <X size={18} color={theme.text} />
          </Pressable>
        </View>

        <View style={[styles.tabRow, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          {[
            { id: 'find', label: 'Find friend' },
            { id: 'friends', label: `Friends (${friends.length})` },
            ...(blockedUsers.length > 0
              ? [{ id: 'blocked', label: `Blocked (${blockedUsers.length})` }]
              : []),
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => setActiveTab(tab.id)}
                style={[
                  styles.tabBtn,
                  active && { borderBottomColor: theme.accent, borderBottomWidth: 2 },
                ]}>
                <Text
                  style={[
                    styles.tabText,
                    { color: active ? theme.accent : theme.textMuted },
                  ]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          {actionError ? (
            <Text style={[styles.errorText, { color: theme.danger }]}>{actionError}</Text>
          ) : null}

          {activeTab === 'find' && (
            <>
              <View style={[styles.searchBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <Search size={16} color={theme.textMuted} />
                <TextInput
                  value={searchQuery}
                  onChangeText={(v) => setSearchQuery(normalizeUsername(v))}
                  placeholder="Search by username (min 2 chars)..."
                  placeholderTextColor={theme.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[styles.searchInput, { color: theme.text }]}
                />
              </View>

              {searchError ? (
                <Text style={[styles.errorText, { color: theme.danger }]}>{searchError}</Text>
              ) : null}

              {cleanQuery.length < 2 ? (
                <Text style={[styles.emptyText, { color: theme.textMuted }]}>
                  Type at least 2 letters of a username to search.
                </Text>
              ) : searching ? (
                <Text style={[styles.emptyText, { color: theme.textMuted }]}>Searching…</Text>
              ) : searchResults.length === 0 ? (
                <Text style={[styles.emptyText, { color: theme.textMuted }]}>
                  No one found with that username.
                </Text>
              ) : (
                searchResults.map((person) => {
                  const name = person.display_name || `@${person.username}`;
                  const status = person.relationship_status;
                  const busy = busyId === person.id;

                  return (
                    <View
                      key={person.id}
                      style={[styles.row, { backgroundColor: theme.card, borderColor: theme.border }]}>
                      <LetterAvatar name={name} size="sm" />
                      <View style={styles.rowInfo}>
                        <Text style={[styles.rowName, { color: theme.text }]}>{name}</Text>
                        <Text style={[styles.rowSub, { color: theme.textMuted }]}>
                          @{person.username}
                        </Text>
                      </View>

                      {status === 'friends' && (
                        <Pressable
                          disabled={busy}
                          onPress={() =>
                            run(person.id, async () => {
                              await onMessageFriend(person.id);
                              onClose();
                            })
                          }
                          style={[styles.actionBtn, { backgroundColor: theme.accent }]}>
                          <MessageSquare size={14} color={theme.onAccent} />
                          <Text style={[styles.actionBtnText, { color: theme.onAccent }]}>
                            Message
                          </Text>
                        </Pressable>
                      )}

                      {status === 'none' && (
                        <Pressable
                          disabled={busy}
                          onPress={() => run(person.id, () => onSendRequest(person.id))}
                          style={[styles.actionBtn, { backgroundColor: theme.accentSoft }]}>
                          <UserPlus size={14} color={theme.accent} />
                          <Text style={[styles.actionBtnText, { color: theme.accent }]}>
                            {busy ? 'Sending…' : 'Add friend'}
                          </Text>
                        </Pressable>
                      )}

                      {status === 'requested' && (
                        <Pressable
                          disabled={busy}
                          onPress={() => run(person.id, () => onCancelRequest(person.id))}
                          style={[styles.actionBtnOutline, { borderColor: theme.border }]}>
                          <Text style={[styles.actionBtnText, { color: theme.text }]}>
                            {busy ? 'Cancelling…' : 'Cancel req'}
                          </Text>
                        </Pressable>
                      )}

                      {status === 'incoming' && (
                        <Pressable
                          disabled={busy}
                          onPress={() => run(person.id, () => onAcceptIncoming(person.id))}
                          style={[styles.actionBtn, { backgroundColor: theme.accent }]}>
                          <Check size={14} color={theme.onAccent} />
                          <Text style={[styles.actionBtnText, { color: theme.onAccent }]}>
                            Accept
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  );
                })
              )}
            </>
          )}

          {activeTab === 'friends' && (
            friends.length === 0 ? (
              <Text style={[styles.emptyText, { color: theme.textMuted }]}>
                No friends yet. Search by username to connect!
              </Text>
            ) : (
              friends.map((f) => {
                const name = f.display_name || `@${f.username}`;
                const isOnline = onlineUserIds.has(f.id);
                const confirming = confirmRemoveId === f.id;
                return (
                  <View
                    key={f.id}
                    style={[styles.row, { backgroundColor: theme.card, borderColor: theme.border }]}>
                    <View>
                      <LetterAvatar name={name} size="sm" />
                      <PresenceDot online={isOnline} />
                    </View>
                    <View style={styles.rowInfo}>
                      <Text style={[styles.rowName, { color: theme.text }]}>{name}</Text>
                      <Text style={[styles.rowSub, { color: theme.textMuted }]}>
                        @{f.username}{isOnline ? ' · Online' : ''}
                      </Text>
                    </View>
                    {confirming ? (
                      <View style={styles.btnPair}>
                        <Pressable
                          onPress={() =>
                            run(f.id, async () => {
                              await onRemoveFriend(f.id);
                              setConfirmRemoveId('');
                            })
                          }
                          style={[styles.actionBtn, { backgroundColor: theme.danger }]}>
                          <Text style={[styles.actionBtnText, { color: theme.onAccent }]}>Remove</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => setConfirmRemoveId('')}
                          style={[styles.actionBtnOutline, { borderColor: theme.border }]}>
                          <Text style={[styles.actionBtnText, { color: theme.text }]}>Cancel</Text>
                        </Pressable>
                      </View>
                    ) : (
                      <View style={styles.btnPair}>
                        <Pressable
                          onPress={() =>
                            run(f.id, async () => {
                              await onMessageFriend(f.id);
                              onClose();
                            })
                          }
                          style={[styles.actionBtn, { backgroundColor: theme.accentSoft }]}>
                          <MessageSquare size={14} color={theme.accent} />
                          <Text style={[styles.actionBtnText, { color: theme.accent }]}>
                            Message
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => setConfirmRemoveId(f.id)}
                          accessibilityLabel={`Remove ${name}`}
                          style={[styles.actionBtnOutline, { borderColor: theme.border }]}>
                          <UserMinus size={14} color={theme.text} />
                        </Pressable>
                      </View>
                    )}
                  </View>
                );
              })
            )
          )}

          {activeTab === 'blocked' &&
            blockedUsers.map((b) => (
              <View
                key={b.blocked_id}
                style={[styles.row, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <LetterAvatar name={b.display_name || b.username} size="sm" />
                <View style={styles.rowInfo}>
                  <Text style={[styles.rowName, { color: theme.text }]}>
                    {b.display_name || `@${b.username}`}
                  </Text>
                  <Text style={[styles.rowSub, { color: theme.textMuted }]}>@{b.username}</Text>
                </View>
                <Pressable
                  disabled={busyId === b.blocked_id}
                  onPress={() => run(b.blocked_id, () => onUnblockUser(b.blocked_id))}
                  style={[styles.actionBtnOutline, { borderColor: theme.border }]}>
                  <ShieldOff size={14} color={theme.text} />
                  <Text style={[styles.actionBtnText, { color: theme.text }]}>Unblock</Text>
                </Pressable>
              </View>
            ))}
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
  handle: { fontSize: 13, fontWeight: '600', marginTop: 2 },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
  },
  tabBtn: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
  },
  body: {
    padding: 16,
    gap: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 46,
  },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 10 },
  emptyText: {
    textAlign: 'center',
    paddingVertical: 24,
    fontSize: 13,
  },
  errorText: { fontSize: 13, fontWeight: '600' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderWidth: 1,
    borderRadius: 12,
  },
  rowInfo: { flex: 1, minWidth: 0 },
  rowName: { fontSize: 14, fontWeight: '600' },
  rowSub: { fontSize: 12 },
  btnPair: { flexDirection: 'row', gap: 6 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 8,
    paddingHorizontal: 10,
    minHeight: 38,
  },
  actionBtnOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    minHeight: 38,
  },
  actionBtnText: { fontSize: 12, fontWeight: '700' },
});
