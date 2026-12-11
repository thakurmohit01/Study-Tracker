import { Copy, Edit2, Flag, MoreHorizontal, RefreshCw, ShieldBan, Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { Linking, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  formatMessageTime,
  parsePlainTextWithLinks,
} from '../../../shared/chat/validation';
import { useAppTheme } from '../../constants/Theme';
import { LetterAvatar } from '../LetterAvatar';

export const MessageBubble = React.memo(function MessageBubble({
  message,
  isOwn,
  isGroup,
  showSenderHeader,
  senderName,
  showSeen,
  onRetry,
  onStartEdit,
  onDelete,
  onReport,
  onBlockSender,
}) {
  const theme = useAppTheme();
  const [actionsOpen, setActionsOpen] = useState(false);

  const isDeleted = Boolean(message.deleted_at);
  const isFailed = message.localStatus === 'failed';
  const isSending = message.localStatus === 'sending';
  const segments = isDeleted ? [] : parsePlainTextWithLinks(message.body || '');

  const handleOpenLink = (href) => {
    Linking.openURL(href).catch(() => {});
  };

  const handleCopy = async () => {
    setActionsOpen(false);
    if (!message.body || isDeleted) return;
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(message.body).catch(() => {});
    }
  };

  const canOpenActions = !isDeleted && !isSending && !isFailed;

  return (
    <View style={[styles.row, isOwn ? styles.rowOwn : styles.rowOther]}>
      {!isOwn && isGroup && (
        <View style={styles.avatarCol}>
          {showSenderHeader ? (
            <LetterAvatar name={senderName || 'Member'} size="sm" />
          ) : (
            <View style={{ width: 32 }} />
          )}
        </View>
      )}

      <View style={[styles.stack, isOwn ? styles.stackOwn : styles.stackOther]}>
        {!isOwn && isGroup && showSenderHeader && (
          <Text style={[styles.senderName, { color: theme.textMuted }]}>{senderName}</Text>
        )}

        <View style={[styles.bubbleLine, isOwn ? styles.bubbleLineOwn : styles.bubbleLineOther]}>
          <Pressable
            onLongPress={() => canOpenActions && setActionsOpen(true)}
            delayLongPress={350}
            style={[
              styles.bubble,
              isDeleted
                ? {
                    backgroundColor: theme.cardMuted,
                    borderColor: theme.border,
                    borderWidth: 1,
                  }
                : isOwn
                ? { backgroundColor: theme.accent, borderBottomRightRadius: 4 }
                : {
                    backgroundColor: theme.card,
                    borderColor: theme.border,
                    borderWidth: 1,
                    borderBottomLeftRadius: 4,
                  },
            ]}>
            {isDeleted ? (
              <Text style={[styles.deletedText, { color: theme.textMuted }]}>
                This message was deleted
              </Text>
            ) : (
              <Text style={[styles.bodyText, { color: isOwn ? theme.onAccent : theme.text }]}>
                {segments.map((seg, idx) =>
                  seg.type === 'link' ? (
                    <Text
                      key={idx}
                      onPress={() => handleOpenLink(seg.href)}
                      style={[
                        styles.linkText,
                        { color: isOwn ? theme.onAccent : theme.accent },
                      ]}>
                      {seg.text}
                    </Text>
                  ) : (
                    <Text key={idx}>{seg.text}</Text>
                  )
                )}
              </Text>
            )}

            <View style={styles.metaRow}>
              {message.edited_at && !isDeleted ? (
                <Text
                  style={[
                    styles.metaText,
                    { color: isOwn ? theme.onAccent : theme.textMuted },
                  ]}>
                  edited
                </Text>
              ) : null}
              <Text
                style={[
                  styles.metaText,
                  { color: isOwn && !isDeleted ? theme.onAccent : theme.textMuted },
                ]}>
                {formatMessageTime(message.created_at)}
              </Text>
            </View>
          </Pressable>

          {canOpenActions && (
            <Pressable
              onPress={() => setActionsOpen(true)}
              accessibilityLabel="Message actions"
              style={styles.moreBtn}>
              <MoreHorizontal size={16} color={theme.textMuted} />
            </Pressable>
          )}
        </View>

        {isOwn && isSending && (
          <Text style={[styles.statusText, { color: theme.textMuted }]}>Sending…</Text>
        )}
        {isOwn && isFailed && (
          <Pressable
            onPress={() => onRetry(message.client_id)}
            style={[styles.retryBtn, { backgroundColor: theme.dangerSoft }]}>
            <RefreshCw size={12} color={theme.danger} />
            <Text style={[styles.retryText, { color: theme.danger }]}>Failed, tap to retry</Text>
          </Pressable>
        )}
        {isOwn && showSeen && !isFailed && !isSending && (
          <Text style={[styles.statusText, { color: theme.textMuted }]}>Seen</Text>
        )}
      </View>

      <Modal
        visible={actionsOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setActionsOpen(false)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setActionsOpen(false)}>
          <View style={[styles.sheetCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            {Platform.OS === 'web' && (
              <Pressable onPress={handleCopy} style={styles.sheetItem}>
                <Copy size={16} color={theme.text} />
                <Text style={[styles.sheetText, { color: theme.text }]}>Copy text</Text>
              </Pressable>
            )}
            {isOwn ? (
              <>
                <Pressable
                  onPress={() => {
                    setActionsOpen(false);
                    onStartEdit(message);
                  }}
                  style={styles.sheetItem}>
                  <Edit2 size={16} color={theme.text} />
                  <Text style={[styles.sheetText, { color: theme.text }]}>Edit</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setActionsOpen(false);
                    onDelete(message.id);
                  }}
                  style={styles.sheetItem}>
                  <Trash2 size={16} color={theme.danger} />
                  <Text style={[styles.sheetText, { color: theme.danger }]}>Delete</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Pressable
                  onPress={() => {
                    setActionsOpen(false);
                    onReport(message);
                  }}
                  style={styles.sheetItem}>
                  <Flag size={16} color={theme.text} />
                  <Text style={[styles.sheetText, { color: theme.text }]}>Report message</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setActionsOpen(false);
                    onBlockSender(message.sender_id, senderName);
                  }}
                  style={styles.sheetItem}>
                  <ShieldBan size={16} color={theme.danger} />
                  <Text style={[styles.sheetText, { color: theme.danger }]}>Block user</Text>
                </Pressable>
              </>
            )}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    marginVertical: 3,
  },
  rowOwn: { justifyContent: 'flex-end' },
  rowOther: { justifyContent: 'flex-start' },
  avatarCol: { width: 32 },
  stack: { maxWidth: '80%' },
  stackOwn: { alignItems: 'flex-end' },
  stackOther: { alignItems: 'flex-start' },
  senderName: { fontSize: 11, fontWeight: '600', marginBottom: 2, marginLeft: 4 },
  bubbleLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  bubbleLineOwn: { flexDirection: 'row-reverse' },
  bubbleLineOther: { flexDirection: 'row' },
  bubble: {
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  bodyText: { fontSize: 14, lineHeight: 20 },
  deletedText: { fontSize: 13, fontStyle: 'italic' },
  linkText: { textDecorationLine: 'underline' },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 6,
    marginTop: 3,
  },
  metaText: { fontSize: 10, opacity: 0.8 },
  moreBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusText: { fontSize: 11, marginTop: 2 },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 3,
  },
  retryText: { fontSize: 11, fontWeight: '700' },
  sheetBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 16,
  },
  sheetCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 8,
  },
  sheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    minHeight: 46,
  },
  sheetText: { fontSize: 15, fontWeight: '600' },
});
