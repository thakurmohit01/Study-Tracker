import { Send, X } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useAppTheme } from '../../constants/Theme';

const MAX_LENGTH = 2000;

export function Composer({
  disabled,
  editingMessage,
  onCancelEdit,
  onSaveEdit,
  onSend,
  onTypingChange,
}) {
  const theme = useAppTheme();
  const [text, setText] = useState('');

  useEffect(() => {
    if (editingMessage) {
      setText(editingMessage.body || '');
    } else {
      setText('');
    }
  }, [editingMessage]);

  const trimmed = text.trim();
  const tooLong = text.length > MAX_LENGTH;
  const canSend = Boolean(trimmed && !tooLong && !disabled);

  const handleSubmit = async () => {
    if (!canSend) return;
    const body = trimmed;
    setText('');
    onTypingChange(false);
    if (editingMessage) {
      await onSaveEdit(editingMessage.id, body);
    } else {
      await onSend(body);
    }
  };

  return (
    <View style={[styles.wrap, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
      {editingMessage && (
        <View style={[styles.editingBar, { backgroundColor: theme.accentSoft }]}>
          <Text style={[styles.editingText, { color: theme.accent }]}>Editing message</Text>
          <Pressable
            onPress={onCancelEdit}
            accessibilityLabel="Cancel editing"
            style={styles.cancelEditBtn}>
            <X size={15} color={theme.accent} />
          </Pressable>
        </View>
      )}

      <View style={styles.row}>
        <TextInput
          value={text}
          onChangeText={(v) => {
            setText(v);
            if (!editingMessage) onTypingChange(Boolean(v.trim()));
          }}
          onBlur={() => onTypingChange(false)}
          multiline
          maxLength={MAX_LENGTH + 50}
          placeholder={editingMessage ? 'Edit your message…' : 'Write a message…'}
          placeholderTextColor={theme.textMuted}
          editable={!disabled}
          style={[
            styles.input,
            {
              backgroundColor: theme.inputBg,
              color: theme.text,
              borderColor: tooLong ? theme.danger : theme.border,
            },
          ]}
        />

        <Pressable
          onPress={handleSubmit}
          disabled={!canSend}
          accessibilityLabel={editingMessage ? 'Save edited message' : 'Send message'}
          style={[
            styles.sendBtn,
            { backgroundColor: canSend ? theme.accent : theme.cardMuted },
          ]}>
          <Send size={18} color={canSend ? theme.onAccent : theme.textMuted} />
        </Pressable>
      </View>

      {text.length >= 1650 && (
        <Text
          style={[
            styles.counter,
            { color: tooLong ? theme.danger : theme.textMuted },
          ]}>
          {text.length} / {MAX_LENGTH}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderTopWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
  },
  editingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  editingText: { fontSize: 12, fontWeight: '700' },
  cancelEditBtn: { padding: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counter: {
    fontSize: 11,
    textAlign: 'right',
    fontWeight: '600',
  },
});
