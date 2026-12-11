import { useCallback, useEffect, useRef, useState } from 'react';
import { PermissionsAndroid, Platform } from 'react-native';

import { chatService } from '../services/chatService';
import { getSupabaseClient } from '../services/supabase';
import { getWebRTC } from '../services/webrtc';

const MAX_MESH_PARTICIPANTS = 6;

function buildIceServers() {
  const servers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];
  const turnUrl = (process.env.EXPO_PUBLIC_TURN_URL || '').trim();
  const turnUser = (process.env.EXPO_PUBLIC_TURN_USERNAME || '').trim();
  const turnCred = (process.env.EXPO_PUBLIC_TURN_CREDENTIAL || '').trim();
  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      ...(turnUser ? { username: turnUser } : {}),
      ...(turnCred ? { credential: turnCred } : {}),
    });
  }
  return servers;
}

function makeCallId() {
  return `call-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function requestAndroidMicPermission() {
  if (Platform.OS !== 'android') return true;
  try {
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      {
        title: 'Microphone Permission',
        message: 'StudyFlow needs access to your microphone for voice calls.',
        buttonPositive: 'Allow',
        buttonNegative: 'Cancel',
      }
    );
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  } catch {
    return false;
  }
}

export function useVoiceCall({ enabled, user }) {
  const [callState, setCallState] = useState('idle'); // idle | calling | incoming | active
  const [activeCall, setActiveCall] = useState(null);
  const [incomingCall, setIncomingCall] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [isMuted, setIsMuted] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [durationSec, setDurationSec] = useState(0);
  const [callNotice, setCallNotice] = useState('');

  const userId = user?.id || null;
  const myName = user?.fullName || (user?.username ? `@${user.username}` : 'You');

  const localStreamRef = useRef(null);
  const roomChannelRef = useRef(null);
  const peersRef = useRef(new Map());
  const activeCallRef = useRef(null);
  const callStateRef = useRef('idle');
  const isMutedRef = useRef(false);
  const ringTimeoutRef = useRef(null);
  const ringedTargetsRef = useRef([]);

  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  useEffect(() => {
    callStateRef.current = callState;
  }, [callState]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  const syncParticipantsList = useCallback(() => {
    const list = [];
    for (const [peerId, entry] of peersRef.current.entries()) {
      list.push({
        userId: peerId,
        name: entry.name || 'Participant',
        muted: Boolean(entry.muted),
        connected: Boolean(entry.connected),
        stream: entry.stream || null,
      });
    }
    setParticipants(list);
  }, []);

  const showTempNotice = useCallback((msg) => {
    setCallNotice(msg);
    setTimeout(() => {
      setCallNotice((curr) => (curr === msg ? '' : curr));
    }, 4000);
  }, []);

  const clearRingTimeout = useCallback(() => {
    if (ringTimeoutRef.current) {
      clearTimeout(ringTimeoutRef.current);
      ringTimeoutRef.current = null;
    }
  }, []);

  const closePeer = useCallback(
    (peerId) => {
      const entry = peersRef.current.get(peerId);
      if (!entry) return;
      try {
        entry.pc.onicecandidate = null;
        entry.pc.ontrack = null;
        entry.pc.onconnectionstatechange = null;
        entry.pc.close();
      } catch {
        // Ignore close errors
      }
      peersRef.current.delete(peerId);
      syncParticipantsList();
    },
    [syncParticipantsList]
  );

  const cleanupCallResources = useCallback(() => {
    clearRingTimeout();

    for (const peerId of Array.from(peersRef.current.keys())) {
      closePeer(peerId);
    }
    peersRef.current.clear();

    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }

    const supabase = getSupabaseClient();
    if (roomChannelRef.current && supabase) {
      supabase.removeChannel(roomChannelRef.current);
      roomChannelRef.current = null;
    }

    ringedTargetsRef.current = [];
    setParticipants([]);
    setIsMuted(false);
    setIsMinimized(false);
    setDurationSec(0);
    setActiveCall(null);
    setCallState('idle');
  }, [clearRingTimeout, closePeer]);

  const sendRingSignal = useCallback(async (targetUserId, eventName, payload) => {
    const supabase = getSupabaseClient();
    if (!supabase || !targetUserId) return;

    const ch = supabase.channel(`studyflow:ring:${targetUserId}`, {
      config: { broadcast: { self: false } },
    });

    await new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      const timer = setTimeout(done, 2000);
      ch.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          clearTimeout(timer);
          try {
            await ch.send({ type: 'broadcast', event: eventName, payload });
          } catch {
            // Non-fatal
          }
          setTimeout(() => {
            supabase.removeChannel(ch);
            done();
          }, 150);
        }
      });
    });
  }, []);

  const acquireMic = useCallback(async () => {
    const rtc = getWebRTC();
    if (!rtc) {
      throw new Error(
        Platform.OS === 'web'
          ? 'Voice calls require HTTPS (or localhost) in a modern browser.'
          : 'Native voice calls require an EAS Dev Build / APK (not Expo Go).'
      );
    }

    const ok = await requestAndroidMicPermission();
    if (!ok) {
      throw new Error('Microphone permission denied. Allow microphone access in Settings.');
    }

    try {
      const stream = await rtc.mediaDevices.getUserMedia({
        audio: true,
        video: false,
      });
      return { rtc, stream };
    } catch {
      throw new Error('Could not access microphone. Please check permissions and try again.');
    }
  }, []);

  const ensurePeerConnection = useCallback(
    (rtc, peerId, peerName) => {
      if (peersRef.current.has(peerId)) {
        const existing = peersRef.current.get(peerId);
        if (peerName && !existing.name) {
          existing.name = peerName;
          syncParticipantsList();
        }
        return existing;
      }

      const pc = new rtc.RTCPeerConnection({ iceServers: buildIceServers() });
      const entry = {
        pc,
        iceQueue: [],
        name: peerName || 'Participant',
        muted: false,
        connected: false,
        stream: null,
      };

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      }

      pc.onicecandidate = (e) => {
        if (!e.candidate || !roomChannelRef.current || !userId) return;
        roomChannelRef.current
          .send({
            type: 'broadcast',
            event: 'ice',
            payload: {
              from: userId,
              to: peerId,
              candidate: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate,
            },
          })
          .catch(() => {});
      };

      pc.ontrack = (e) => {
        const remoteStream =
          e.streams && e.streams[0]
            ? e.streams[0]
            : rtc.MediaStream
            ? new rtc.MediaStream([e.track])
            : null;
        entry.stream = remoteStream;
        entry.connected = true;
        clearRingTimeout();
        setCallState('active');
        syncParticipantsList();
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          entry.connected = true;
          clearRingTimeout();
          setCallState('active');
          syncParticipantsList();
        } else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          closePeer(peerId);
        }
      };

      peersRef.current.set(peerId, entry);
      syncParticipantsList();
      return entry;
    },
    [userId, clearRingTimeout, closePeer, syncParticipantsList]
  );

  const createAndSendOffer = useCallback(
    async (rtc, peerId, peerName) => {
      if (!roomChannelRef.current || !userId) return;
      const entry = ensurePeerConnection(rtc, peerId, peerName);
      try {
        const offer = await entry.pc.createOffer({ offerToReceiveAudio: true });
        await entry.pc.setLocalDescription(offer);
        await roomChannelRef.current.send({
          type: 'broadcast',
          event: 'offer',
          payload: {
            from: userId,
            fromName: myName,
            to: peerId,
            sdp: entry.pc.localDescription,
          },
        });
      } catch {
        // Negotiation failure
      }
    },
    [userId, myName, ensurePeerConnection]
  );

  const joinCallRoom = useCallback(
    async (rtc, { callId, conversationId, type, title }) => {
      const supabase = getSupabaseClient();
      if (!supabase || !userId) return;

      if (roomChannelRef.current) {
        supabase.removeChannel(roomChannelRef.current);
        roomChannelRef.current = null;
      }

      const channel = supabase.channel(`studyflow:call:${conversationId}`, {
        config: { broadcast: { self: false } },
      });

      channel
        .on('broadcast', { event: 'join' }, async ({ payload }) => {
          if (!payload || !payload.from || payload.from === userId) return;
          if (peersRef.current.size >= MAX_MESH_PARTICIPANTS - 1) return;

          clearRingTimeout();
          setCallState('active');
          ensurePeerConnection(rtc, payload.from, payload.fromName);

          channel
            .send({
              type: 'broadcast',
              event: 'peer-hello',
              payload: {
                from: userId,
                fromName: myName,
                to: payload.from,
                muted: isMutedRef.current,
              },
            })
            .catch(() => {});

          if (userId < payload.from) {
            await createAndSendOffer(rtc, payload.from, payload.fromName);
          }
        })
        .on('broadcast', { event: 'peer-hello' }, async ({ payload }) => {
          if (!payload || payload.to !== userId || !payload.from) return;
          const entry = ensurePeerConnection(rtc, payload.from, payload.fromName);
          entry.muted = Boolean(payload.muted);
          syncParticipantsList();

          if (userId < payload.from) {
            await createAndSendOffer(rtc, payload.from, payload.fromName);
          }
        })
        .on('broadcast', { event: 'offer' }, async ({ payload }) => {
          if (!payload || payload.to !== userId || !payload.from || !payload.sdp) return;
          const entry = ensurePeerConnection(rtc, payload.from, payload.fromName);
          try {
            await entry.pc.setRemoteDescription(new rtc.RTCSessionDescription(payload.sdp));
            for (const cand of entry.iceQueue) {
              await entry.pc.addIceCandidate(new rtc.RTCIceCandidate(cand)).catch(() => {});
            }
            entry.iceQueue = [];
            const answer = await entry.pc.createAnswer();
            await entry.pc.setLocalDescription(answer);
            await channel.send({
              type: 'broadcast',
              event: 'answer',
              payload: {
                from: userId,
                fromName: myName,
                to: payload.from,
                sdp: entry.pc.localDescription,
              },
            });
          } catch {
            // Ignore transient SDP error
          }
        })
        .on('broadcast', { event: 'answer' }, async ({ payload }) => {
          if (!payload || payload.to !== userId || !payload.from || !payload.sdp) return;
          const entry = peersRef.current.get(payload.from);
          if (!entry) return;
          try {
            await entry.pc.setRemoteDescription(new rtc.RTCSessionDescription(payload.sdp));
            for (const cand of entry.iceQueue) {
              await entry.pc.addIceCandidate(new rtc.RTCIceCandidate(cand)).catch(() => {});
            }
            entry.iceQueue = [];
          } catch {
            // Ignore transient SDP error
          }
        })
        .on('broadcast', { event: 'ice' }, async ({ payload }) => {
          if (!payload || payload.to !== userId || !payload.from || !payload.candidate) return;
          const entry = peersRef.current.get(payload.from);
          if (!entry) return;
          if (entry.pc.remoteDescription) {
            await entry.pc.addIceCandidate(new rtc.RTCIceCandidate(payload.candidate)).catch(() => {});
          } else {
            entry.iceQueue.push(payload.candidate);
          }
        })
        .on('broadcast', { event: 'mute-state' }, ({ payload }) => {
          if (!payload || !payload.from) return;
          const entry = peersRef.current.get(payload.from);
          if (!entry) return;
          entry.muted = Boolean(payload.muted);
          syncParticipantsList();
        })
        .on('broadcast', { event: 'leave' }, ({ payload }) => {
          if (!payload || !payload.from) return;
          closePeer(payload.from);
          if (activeCallRef.current?.type === 'direct' && peersRef.current.size === 0) {
            showTempNotice('Call ended.');
            cleanupCallResources();
          }
        })
        .on('broadcast', { event: 'decline' }, ({ payload }) => {
          if (!payload || !payload.from) return;
          if (activeCallRef.current?.type === 'direct' && callStateRef.current === 'calling') {
            showTempNotice(`${payload.fromName || 'User'} declined the call.`);
            cleanupCallResources();
          }
        });

      roomChannelRef.current = channel;

      await new Promise((resolve) => {
        channel.subscribe(async (status) => {
          if (status === 'SUBSCRIBED') {
            await channel
              .send({
                type: 'broadcast',
                event: 'join',
                payload: {
                  callId,
                  from: userId,
                  fromName: myName,
                  conversationId,
                  type,
                  title,
                },
              })
              .catch(() => {});
            resolve();
          }
        });
      });
    },
    [
      userId,
      myName,
      clearRingTimeout,
      ensurePeerConnection,
      createAndSendOffer,
      syncParticipantsList,
      closePeer,
      showTempNotice,
      cleanupCallResources,
    ]
  );

  const startCall = useCallback(
    async (conversation) => {
      if (!enabled || !userId || !conversation) return;
      if (callStateRef.current !== 'idle') {
        showTempNotice('You are already in a call.');
        return;
      }

      let rtc;
      try {
        const res = await acquireMic();
        rtc = res.rtc;
        localStreamRef.current = res.stream;
      } catch (err) {
        showTempNotice(err.message);
        return;
      }

      const isGroup = conversation.type === 'group';
      const title = isGroup
        ? conversation.name || 'Study group'
        : conversation.other_display_name || `@${conversation.other_username || 'friend'}`;
      const callId = makeCallId();
      const meta = { callId, conversationId: conversation.id, type: conversation.type, title };

      setActiveCall(meta);
      setCallState('calling');
      setIsMinimized(false);
      setDurationSec(0);

      await joinCallRoom(rtc, meta);

      let targets = [];
      if (!isGroup && conversation.other_user_id) {
        targets = [conversation.other_user_id];
      } else if (isGroup) {
        try {
          const members = await chatService.getConversationMembers(conversation.id);
          targets = members
            .filter((m) => m.status === 'active' && m.user_id !== userId)
            .slice(0, MAX_MESH_PARTICIPANTS - 1)
            .map((m) => m.user_id);
        } catch {
          targets = [];
        }
      }

      ringedTargetsRef.current = targets;
      await Promise.all(
        targets.map((tid) =>
          sendRingSignal(tid, 'incoming-call', {
            callId,
            conversationId: conversation.id,
            type: conversation.type,
            title,
            fromUserId: userId,
            fromName: myName,
          })
        )
      );

      ringTimeoutRef.current = setTimeout(() => {
        if (callStateRef.current === 'calling' && peersRef.current.size === 0) {
          showTempNotice(isGroup ? 'No one joined the group call yet.' : 'No answer.');
          cleanupCallResources();
        }
      }, 35000);
    },
    [
      enabled,
      userId,
      myName,
      acquireMic,
      joinCallRoom,
      sendRingSignal,
      showTempNotice,
      cleanupCallResources,
    ]
  );

  const acceptIncomingCall = useCallback(async () => {
    const inc = incomingCall;
    if (!inc || !userId) return;

    let rtc;
    try {
      const res = await acquireMic();
      rtc = res.rtc;
      localStreamRef.current = res.stream;
    } catch (err) {
      showTempNotice(err.message);
      setIncomingCall(null);
      setCallState('idle');
      return;
    }

    const meta = {
      callId: inc.callId,
      conversationId: inc.conversationId,
      type: inc.type,
      title: inc.type === 'group' ? inc.title : inc.fromName || inc.title,
    };
    setIncomingCall(null);
    setActiveCall(meta);
    setCallState('active');
    setIsMinimized(false);
    setDurationSec(0);

    await joinCallRoom(rtc, meta);
  }, [incomingCall, userId, acquireMic, showTempNotice, joinCallRoom]);

  const declineIncomingCall = useCallback(async () => {
    const inc = incomingCall;
    setIncomingCall(null);
    setCallState('idle');
    if (!inc || !userId) return;

    const supabase = getSupabaseClient();
    if (!supabase) return;
    const ch = supabase.channel(`studyflow:call:${inc.conversationId}`, {
      config: { broadcast: { self: false } },
    });
    ch.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await ch
          .send({
            type: 'broadcast',
            event: 'decline',
            payload: { from: userId, fromName: myName, callId: inc.callId },
          })
          .catch(() => {});
        setTimeout(() => supabase.removeChannel(ch), 150);
      }
    });
  }, [incomingCall, userId, myName]);

  const endCall = useCallback(async () => {
    const current = activeCallRef.current;
    if (roomChannelRef.current && userId) {
      await roomChannelRef.current
        .send({
          type: 'broadcast',
          event: 'leave',
          payload: { from: userId, fromName: myName },
        })
        .catch(() => {});
    }

    if (current && callStateRef.current === 'calling' && ringedTargetsRef.current.length > 0) {
      await Promise.all(
        ringedTargetsRef.current.map((tid) =>
          sendRingSignal(tid, 'cancel-call', { callId: current.callId })
        )
      );
    }

    cleanupCallResources();
  }, [userId, myName, sendRingSignal, cleanupCallResources]);

  const toggleMute = useCallback(() => {
    if (!localStreamRef.current) return;
    const nextMuted = !isMutedRef.current;
    for (const track of localStreamRef.current.getAudioTracks()) {
      track.enabled = !nextMuted;
    }
    setIsMuted(nextMuted);
    if (roomChannelRef.current && userId) {
      roomChannelRef.current
        .send({
          type: 'broadcast',
          event: 'mute-state',
          payload: { from: userId, muted: nextMuted },
        })
        .catch(() => {});
    }
  }, [userId]);

  useEffect(() => {
    if (!enabled || !userId) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const ringChannel = supabase
      .channel(`studyflow:ring:${userId}`, {
        config: { broadcast: { self: false } },
      })
      .on('broadcast', { event: 'incoming-call' }, ({ payload }) => {
        if (!payload || payload.fromUserId === userId) return;
        if (callStateRef.current !== 'idle') return;
        setIncomingCall(payload);
        setCallState('incoming');
      })
      .on('broadcast', { event: 'cancel-call' }, ({ payload }) => {
        if (!payload?.callId) return;
        setIncomingCall((curr) => {
          if (curr && curr.callId === payload.callId) {
            setCallState('idle');
            return null;
          }
          return curr;
        });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(ringChannel);
    };
  }, [enabled, userId]);

  useEffect(() => {
    if (callState !== 'active') return;
    const id = setInterval(() => {
      setDurationSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [callState]);

  useEffect(() => {
    return () => {
      cleanupCallResources();
    };
  }, [userId, cleanupCallResources]);

  return {
    callState,
    activeCall,
    incomingCall,
    participants,
    isMuted,
    isMinimized,
    setIsMinimized,
    durationSec,
    callNotice,
    startCall,
    acceptIncomingCall,
    declineIncomingCall,
    endCall,
    toggleMute,
  };
}
