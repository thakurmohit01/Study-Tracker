import { Plus, Search, X } from 'lucide-react-native';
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

const MAX_INVITEES = 49;

export function NewGroupModal({ visible, onClose, friends, onCreateGroup }) {
  const theme = useAppTheme();
  const [name, setName] = useState('');
  const [touched, setTouched] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [selected, setSelected] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) {
      setName('');
      setTouched(false);
      setQuery('');
      setResults([]);
      setSelected([]);
      setError('');
    }
  }, [visible]);

  const clean = normalizeUsername(query);

  useEffect(() => {
    if (!visible || clean.length < 2) {
      setResults([]);
      return;
    }
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const rows = await chatService.searchUsers(clean);
        if (!cancelled) setResults(rows);
      } catch {
        if (!cancelled) setResults([]);
      }
    }, 280);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [visible, clean]);

  const nameErr = validateGroupName(name);
  const isSelected = (uname) => selected.some((u) => u.username === uname);

  const toggleUser = (u) => {
    const uname = normalizeUsername(u.username);
    if (!uname) return;
    if (isSelected(uname)) {
      setSelected((prev) => prev.filter((item) => item.username !== uname));
      return;
    }
    if (selected.length >= MAX_INVITEES) {
      setError('Groups are limited to 50 members.');
      return;
    }
    setError('');
    setSelected((prev) => [...prev, { username: uname, display_name: u.display_name || `@${uname}` }]);
  };

  const addExact = () => {
    const err = validateUsername(clean, { required: true });
    if (err) {
      setError(err);
      return;
    }
    if (!isSelected(clean)) toggleUser({ username: clean, display_name: `@${clean}` });
    setQuery('');
  };

  const handleSubmit = async () => {
    setTouched(true);
    if (nameErr || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await onCreateGroup(name.trim(), selected.map((u) => u.username));
      onClose();
    } catch (err) {
      setError(mapChatError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: theme.bg }]}>
        <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          <Text style={[styles.title, { color: theme.text }]}>New study group</Text>
          <Pressable
            onPress={onClose}
            accessibilityLabel="Close New group"
            style={[styles.closeBtn, { borderColor: theme.border }]}>
            <X size={18} color={theme.text} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.group}>
            <Text style={[styles.label, { color: theme.text }]}>Group name *</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              onBlur={() => setTouched(true)}
              maxLength={40}
              placeholder="e.g., GATE 2027 Sprint"
              placeholderTextColor={theme.textMuted}
              style={[
                styles.input,
                {
                  backgroundColor: theme.card,
                  color: theme.text,
                  borderColor: touched && nameErr ? theme.danger : theme.border,
                },
              ]}
            />
            {touched && nameErr ? (
              <Text style={[styles.errorText, { color: theme.danger }]}>{nameErr}</Text>
            ) : null}
          </View>

          {selected.length > 0 && (
            <View style={styles.chipsWrap}>
              {selected.map((u) => (
                <Pressable
                  key={u.username}
                  onPress={() => toggleUser(u)}
                  style={[styles.chip, { backgroundColor: theme.accentSoft }]}>
                  <Text style={[styles.chipText, { color: theme.accent }]}>@{u.username}</Text>
                  <X size={13} color={theme.accent} />
                </Pressable>
              ))}
            </View>
          )}

          <View style={styles.group}>
            <Text style={[styles.label, { color: theme.text }]}>
              Invite by username ({selected.length}/{MAX_INVITEES})
            </Text>
            <View style={styles.searchRow}>
              <View style={[styles.searchBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <Search size={16} color={theme.textMuted} />
                <TextInput
                  value={query}
                  onChangeText={(v) => setQuery(normalizeUsername(v))}
                  placeholder="Type username..."
                  placeholderTextColor={theme.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[styles.searchInput, { color: theme.text }]}
                />
              </View>
              {clean.length >= 3 && !isSelected(clean) && (
                <Pressable
                  onPress={addExact}
                  style={[styles.addBtn, { backgroundColor: theme.accentSoft }]}>
                  <Plus size={14} color={theme.accent} />
                  <Text style={[styles.addBtnText, { color: theme.accent }]}>Add</Text>
                </Pressable>
              )}
            </View>
          </View>

          {results.map((u) => {
            const added = isSelected(u.username);
            return (
              <Pressable
                key={u.id}
                onPress={() => toggleUser(u)}
                style={[
                  styles.pickRow,
                  {
                    backgroundColor: added ? theme.accentSoft : theme.card,
                    borderColor: added ? theme.accent : theme.border,
                  },
                ]}>
                <LetterAvatar name={u.display_name || u.username} size="sm" />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.pickName, { color: theme.text }]}>
                    {u.display_name || `@${u.username}`}
                  </Text>
                  <Text style={[styles.pickHandle, { color: theme.textMuted }]}>
                    @{u.username}
                  </Text>
                </View>
                <Text style={{ color: theme.accent, fontWeight: '700', fontSize: 12 }}>
                  {added ? 'Added' : 'Invite'}
                </Text>
              </Pressable>
            );
          })}

          {friends.length > 0 && (
            <View style={styles.group}>
              <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>FRIENDS</Text>
              {friends.map((f) => {
                const added = isSelected(f.username);
                return (
                  <Pressable
                    key={f.id}
                    onPress={() => toggleUser(f)}
                    style={[
                      styles.pickRow,
                      {
                        backgroundColor: added ? theme.accentSoft : theme.card,
                        borderColor: added ? theme.accent : theme.border,
                      },
                    ]}>
                    <LetterAvatar name={f.display_name || f.username} size="sm" />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.pickName, { color: theme.text }]}>
                        {f.display_name || `@${f.username}`}
                      </Text>
                      <Text style={[styles.pickHandle, { color: theme.textMuted }]}>
                        @{f.username}
                      </Text>
                    </View>
                    <Text style={{ color: theme.accent, fontWeight: '700', fontSize: 12 }}>
                      {added ? 'Added' : 'Invite'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          {error ? <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text> : null}

          <Pressable
            disabled={Boolean(nameErr) || submitting}
            onPress={handleSubmit}
            style={[
              styles.submitBtn,
              { backgroundColor: !nameErr && !submitting ? theme.accent : theme.cardMuted },
            ]}>
            <Text
              style={[
                styles.submitBtnText,
                { color: !nameErr && !submitting ? theme.onAccent : theme.textMuted },
              ]}>
              {submitting ? 'Creating…' : 'Create group'}
            </Text>
          </Pressable>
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
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: 16, gap: 12 },
  group: { gap: 6 },
  label: { fontSize: 13, fontWeight: '700' },
  sectionLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
  },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  chipText: { fontSize: 12, fontWeight: '700' },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 8 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    minHeight: 44,
    borderRadius: 10,
  },
  addBtnText: { fontSize: 13, fontWeight: '700' },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  pickName: { fontSize: 14, fontWeight: '600' },
  pickHandle: { fontSize: 12 },
  errorText: { fontSize: 12, fontWeight: '600' },
  submitBtn: {
    minHeight: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  submitBtnText: { fontSize: 15, fontWeight: '700' },
});
