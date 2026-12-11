import { useCallback, useEffect, useRef, useState } from 'react';

import { chatService } from '../services/chatService.js';
import { getSupabaseClient } from '../services/supabase.js';

const MAX_MESH_PARTICIPANTS = 6;

function buildIceServers() {
  const servers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];
  const turnUrl = (import.meta.env.VITE_TURN_URL || '').trim();
  const turnUser = (import.meta.env.VITE_TURN_USERNAME || '').trim();
  const turnCred = (import.meta.env.VITE_TURN_CREDENTIAL || '').trim();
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
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `call-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Simple subtle Web Audio chime for incoming/outgoing ring (no external audio assets).
 */
function createRingtonePlayer() {
  let ctx = null;
  let intervalId = null;

  const playTone = () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!ctx) ctx = new AudioCtx();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
      osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.16); // E5

      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.42);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.45);
    } catch {
      // Autoplay blocked before user gesture
    }
  };

  return {
    start() {
      if (intervalId) return;
      playTone();
      intervalId = setInterval(playTone, 2400);
    },
    stop() {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
      if (ctx) {
        ctx.close().catch(() => {});
        ctx = null;
      }
    },
  };
}

export function useVoiceCall({ enabled, user }) {
  const [callState, setCallState] = useState('idle'); // idle | calling | incoming | active
  const [activeCall, setActiveCall] = useState(null); // { callId, conversationId, type, title }
  const [incomingCall, setIncomingCall] = useState(null); // { callId, conversationId, type, title, fromUserId, fromName }
  const [participants, setParticipants] = useState([]); // Array<{ userId, name, muted, connected, stream }>
  const [isMuted, setIsMuted] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [durationSec, setDurationSec] = useState(0);
  const [callNotice, setCallNotice] = useState('');

  const userId = user?.id || null;
  const myName = user?.fullName || (user?.username ? `@${user.username}` : 'You');

  const localStreamRef = useRef(null);
  const roomChannelRef = useRef(null);
  const peersRef = useRef(new Map()); // peerId -> { pc, iceQueue, name, muted, connected, stream }
  const activeCallRef = useRef(null);
  const callStateRef = useRef('idle');
  const isMutedRef = useRef(false);
  const ringtoneRef = useRef(null);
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

  const stopRingtone = useCallback(() => {
    if (ringtoneRef.current) {
      ringtoneRef.current.stop();
      ringtoneRef.current = null;
    }
    if (ringTimeoutRef.current) {
      clearTimeout(ringTimeoutRef.current);
      ringTimeoutRef.current = null;
    }
  }, []);

  const startRingtone = useCallback(() => {
    stopRingtone();
    const player = createRingtonePlayer();
    ringtoneRef.current = player;
    player.start();
  }, [stopRingtone]);

  const showTempNotice = useCallback((msg) => {
    setCallNotice(msg);
    setTimeout(() => {
      setCallNotice((curr) => (curr === msg ? '' : curr));
    }, 3500);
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
    stopRingtone();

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
  }, [closePeer, stopRingtone]);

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

  const ensurePeerConnection = useCallback(
    (peerId, peerName) => {
      if (peersRef.current.has(peerId)) {
        const existing = peersRef.current.get(peerId);
        if (peerName && !existing.name) {
          existing.name = peerName;
          syncParticipantsList();
        }
        return existing;
      }

      const pc = new RTCPeerConnection({ iceServers: buildIceServers() });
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
        const remoteStream = e.streams && e.streams[0] ? e.streams[0] : new MediaStream([e.track]);
        entry.stream = remoteStream;
        entry.connected = true;
        stopRingtone();
        setCallState('active');
        syncParticipantsList();
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          entry.connected = true;
          stopRingtone();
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
    [userId, closePeer, stopRingtone, syncParticipantsList]
  );

  const createAndSendOffer = useCallback(
    async (peerId, peerName) => {
      if (!roomChannelRef.current || !userId) return;
      const entry = ensurePeerConnection(peerId, peerName);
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
        // Peer negotiation failed
      }
    },
    [userId, myName, ensurePeerConnection]
  );

  const acquireMic = useCallback(async () => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      throw new Error(
        'Microphone access requires HTTPS (or localhost) in a modern browser.'
      );
    }
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
    } catch {
      throw new Error('Microphone permission denied. Allow microphone access and try again.');
    }
  }, []);

  const joinCallRoom = useCallback(
    async ({ callId, conversationId, type, title }) => {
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

          stopRingtone();
          setCallState('active');
          ensurePeerConnection(payload.from, payload.fromName);

          // Reply with peer-hello so newcomer knows who is already in room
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

          // Deterministic offerer to avoid WebRTC glare
          if (userId < payload.from) {
            await createAndSendOffer(payload.from, payload.fromName);
          }
        })
        .on('broadcast', { event: 'peer-hello' }, async ({ payload }) => {
          if (!payload || payload.to !== userId || !payload.from) return;
          const entry = ensurePeerConnection(payload.from, payload.fromName);
          entry.muted = Boolean(payload.muted);
          syncParticipantsList();

          if (userId < payload.from) {
            await createAndSendOffer(payload.from, payload.fromName);
          }
        })
        .on('broadcast', { event: 'offer' }, async ({ payload }) => {
          if (!payload || payload.to !== userId || !payload.from || !payload.sdp) return;
          const entry = ensurePeerConnection(payload.from, payload.fromName);
          try {
            await entry.pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
            for (const cand of entry.iceQueue) {
              await entry.pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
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
            await entry.pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
            for (const cand of entry.iceQueue) {
              await entry.pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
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
            await entry.pc.addIceCandidate(new RTCIceCandidate(payload.candidate)).catch(() => {});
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
          // For 1-on-1 calls, end immediately when the other person hangs up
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
      stopRingtone,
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

      try {
        const stream = await acquireMic();
        localStreamRef.current = stream;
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
      startRingtone();

      await joinCallRoom(meta);

      // Ring target user(s)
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

      // Auto-stop ringing after 35s if nobody joins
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
      startRingtone,
      joinCallRoom,
      sendRingSignal,
      showTempNotice,
      cleanupCallResources,
    ]
  );

  const acceptIncomingCall = useCallback(async () => {
    const inc = incomingCall;
    if (!inc || !userId) return;

    stopRingtone();
    try {
      const stream = await acquireMic();
      localStreamRef.current = stream;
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

    await joinCallRoom(meta);
  }, [incomingCall, userId, stopRingtone, acquireMic, showTempNotice, joinCallRoom]);

  const declineIncomingCall = useCallback(async () => {
    const inc = incomingCall;
    stopRingtone();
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
  }, [incomingCall, userId, myName, stopRingtone]);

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

    // Cancel any ringing popups still visible on peers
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

  // Listen for incoming call rings on personal channel across the entire app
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
        if (callStateRef.current !== 'idle') return; // Already busy in a call
        setIncomingCall(payload);
        setCallState('incoming');
        startRingtone();
      })
      .on('broadcast', { event: 'cancel-call' }, ({ payload }) => {
        if (!payload?.callId) return;
        setIncomingCall((curr) => {
          if (curr && curr.callId === payload.callId) {
            stopRingtone();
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
  }, [enabled, userId, startRingtone, stopRingtone]);

  // Live call duration timer
  useEffect(() => {
    if (callState !== 'active') return;
    const id = setInterval(() => {
      setDurationSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [callState]);

  // Clean up on unmount or logout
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
