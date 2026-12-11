import {
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Phone,
  PhoneCall,
  PhoneOff,
  Users,
} from 'lucide-react-native';
import React, { useEffect, useRef } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '../../constants/Theme';
import { useAuth } from '../../context/AuthContext';
import { useChat } from '../../context/ChatContext';
import { LetterAvatar } from '../LetterAvatar';

function formatDuration(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function WebRemoteAudio({ stream }) {
  const audioRef = useRef(null);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !stream) return;
    el.srcObject = stream;
    el.play?.().catch(() => {});
  }, [stream]);

  if (Platform.OS !== 'web') return null;
  return React.createElement('audio', {
    ref: audioRef,
    autoPlay: true,
    playsInline: true,
    style: { display: 'none' },
  });
}

export function VoiceCallOverlay() {
  const theme = useAppTheme();
  const { user } = useAuth();
  const {
    callState,
    activeCall,
    incomingCall,
    participants,
    isMuted,
    isMinimized,
    setIsMinimized,
    durationSec,
    callNotice,
    acceptIncomingCall,
    declineIncomingCall,
    endCall,
    toggleMute,
  } = useChat();

  const myName = user?.fullName || (user?.username ? `@${user.username}` : 'You');

  return (
    <>
      {Platform.OS === 'web' &&
        participants.map((p) =>
          p.stream ? <WebRemoteAudio key={p.userId} stream={p.stream} /> : null
        )}

      {callNotice ? (
        <View
          style={[
            styles.noticeToast,
            { backgroundColor: theme.card, borderColor: theme.accent },
          ]}>
          <PhoneCall size={15} color={theme.accent} />
          <Text style={[styles.noticeText, { color: theme.text }]}>{callNotice}</Text>
        </View>
      ) : null}

      {/* Incoming Call Modal */}
      <Modal
        visible={callState === 'incoming' && Boolean(incomingCall)}
        transparent
        animationType="fade">
        <View style={styles.backdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={[styles.ringBorder, { borderColor: theme.accent }]}>
              <LetterAvatar
                name={
                  incomingCall?.type === 'group'
                    ? incomingCall.title
                    : incomingCall?.fromName || 'Caller'
                }
                size="lg"
              />
            </View>

            <Text style={[styles.title, { color: theme.text }]}>
              {incomingCall?.type === 'group' ? incomingCall.title : incomingCall?.fromName}
            </Text>
            <Text style={[styles.sub, { color: theme.textMuted }]}>
              {incomingCall?.type === 'group'
                ? `${incomingCall.fromName} started a group voice call`
                : 'Incoming voice call…'}
            </Text>

            <View style={styles.controlsRow}>
              <Pressable
                onPress={declineIncomingCall}
                style={[styles.ctrlBtn, { backgroundColor: theme.danger }]}>
                <PhoneOff size={18} color={theme.onAccent} />
                <Text style={[styles.ctrlBtnText, { color: theme.onAccent }]}>Decline</Text>
              </Pressable>
              <Pressable
                onPress={acceptIncomingCall}
                style={[styles.ctrlBtn, { backgroundColor: theme.success }]}>
                <Phone size={18} color={theme.onAccent} />
                <Text style={[styles.ctrlBtnText, { color: theme.onAccent }]}>
                  {incomingCall?.type === 'group' ? 'Join' : 'Accept'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Active / Calling Full Modal */}
      <Modal
        visible={(callState === 'calling' || callState === 'active') && Boolean(activeCall) && !isMinimized}
        transparent
        animationType="fade">
        <View style={styles.backdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.topBar}>
              <View style={[styles.badge, { backgroundColor: theme.accentSoft }]}>
                {activeCall?.type === 'group' ? (
                  <Users size={13} color={theme.accent} />
                ) : (
                  <PhoneCall size={13} color={theme.accent} />
                )}
                <Text style={{ color: theme.accent, fontSize: 12, fontWeight: '700' }}>
                  {activeCall?.type === 'group' ? 'Group Voice Call' : 'Voice Call'}
                </Text>
              </View>

              <Pressable
                onPress={() => setIsMinimized(true)}
                accessibilityLabel="Minimize call"
                style={[styles.smallBtn, { borderColor: theme.border }]}>
                <Minimize2 size={16} color={theme.text} />
              </Pressable>
            </View>

            <Text style={[styles.title, { color: theme.text }]}>{activeCall?.title}</Text>
            <Text style={[styles.sub, { color: theme.textMuted }]}>
              {callState === 'calling'
                ? 'Ringing… waiting for response'
                : `${formatDuration(durationSec)} · Connected (${participants.length + 1})`}
            </Text>

            <View style={styles.grid}>
              <View style={[styles.tile, { backgroundColor: theme.bg, borderColor: theme.border }]}>
                <View>
                  <LetterAvatar name={myName} size="md" />
                  {isMuted && (
                    <View style={[styles.mutedDot, { backgroundColor: theme.danger, borderColor: theme.card }]}>
                      <MicOff size={10} color={theme.onAccent} />
                    </View>
                  )}
                </View>
                <Text style={[styles.tileName, { color: theme.text }]} numberOfLines={1}>
                  {myName} (You)
                </Text>
              </View>

              {participants.map((p) => (
                <View
                  key={p.userId}
                  style={[styles.tile, { backgroundColor: theme.bg, borderColor: theme.border }]}>
                  <View>
                    <LetterAvatar name={p.name} size="md" />
                    {p.muted && (
                      <View style={[styles.mutedDot, { backgroundColor: theme.danger, borderColor: theme.card }]}>
                        <MicOff size={10} color={theme.onAccent} />
                      </View>
                    )}
                  </View>
                  <Text style={[styles.tileName, { color: theme.text }]} numberOfLines={1}>
                    {p.name}
                  </Text>
                </View>
              ))}
            </View>

            <View style={styles.controlsRow}>
              <Pressable
                onPress={toggleMute}
                style={[
                  styles.ctrlBtn,
                  {
                    backgroundColor: isMuted ? theme.accentSoft : theme.cardMuted,
                    borderColor: theme.border,
                    borderWidth: 1,
                  },
                ]}>
                {isMuted ? (
                  <MicOff size={18} color={theme.accent} />
                ) : (
                  <Mic size={18} color={theme.text} />
                )}
                <Text
                  style={[
                    styles.ctrlBtnText,
                    { color: isMuted ? theme.accent : theme.text },
                  ]}>
                  {isMuted ? 'Unmute' : 'Mute'}
                </Text>
              </Pressable>

              <Pressable
                onPress={endCall}
                style={[styles.ctrlBtn, { backgroundColor: theme.danger }]}>
                <PhoneOff size={18} color={theme.onAccent} />
                <Text style={[styles.ctrlBtnText, { color: theme.onAccent }]}>
                  {activeCall?.type === 'group' ? 'Leave' : 'Hang up'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Minimized Floating Call Bar */}
      {(callState === 'calling' || callState === 'active') && activeCall && isMinimized && (
        <View
          style={[
            styles.miniBar,
            { backgroundColor: theme.card, borderColor: theme.accent },
          ]}>
          <View style={styles.miniLeft}>
            <View style={[styles.liveDot, { backgroundColor: theme.success }]} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.miniTitle, { color: theme.text }]} numberOfLines={1}>
                {activeCall.title}
              </Text>
              <Text style={{ color: theme.textMuted, fontSize: 11 }}>
                {callState === 'calling'
                  ? 'Ringing…'
                  : `${formatDuration(durationSec)} · ${participants.length + 1} in call`}
              </Text>
            </View>
          </View>

          <View style={styles.miniActions}>
            <Pressable
              onPress={toggleMute}
              accessibilityLabel={isMuted ? 'Unmute' : 'Mute'}
              style={[
                styles.smallBtn,
                {
                  backgroundColor: isMuted ? theme.danger : theme.cardMuted,
                  borderColor: theme.border,
                },
              ]}>
              {isMuted ? (
                <MicOff size={15} color={theme.onAccent} />
              ) : (
                <Mic size={15} color={theme.text} />
              )}
            </Pressable>
            <Pressable
              onPress={() => setIsMinimized(false)}
              accessibilityLabel="Expand call"
              style={[styles.smallBtn, { borderColor: theme.border }]}>
              <Maximize2 size={15} color={theme.text} />
            </Pressable>
            <Pressable
              onPress={endCall}
              accessibilityLabel="Hang up"
              style={[styles.smallBtn, { backgroundColor: theme.danger, borderColor: theme.danger }]}>
              <PhoneOff size={15} color={theme.onAccent} />
            </Pressable>
          </View>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  noticeToast: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 54 : 18,
    left: 16,
    right: 16,
    zIndex: 90,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  noticeText: { flex: 1, fontSize: 13, fontWeight: '600' },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
    gap: 14,
  },
  topBar: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  ringBorder: {
    padding: 6,
    borderRadius: 999,
    borderWidth: 2,
  },
  title: { fontSize: 20, fontWeight: '800', textAlign: 'center' },
  sub: { fontSize: 13, textAlign: 'center' },
  grid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
  },
  tile: {
    width: '45%',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    gap: 8,
  },
  tileName: { fontSize: 12, fontWeight: '600' },
  mutedDot: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  ctrlBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  ctrlBtnText: { fontSize: 14, fontWeight: '700' },
  smallBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniBar: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 74,
    zIndex: 80,
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  miniLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  liveDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  miniTitle: { fontSize: 13, fontWeight: '700' },
  miniActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});
