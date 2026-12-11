import { useCallback, useEffect, useRef, useState } from 'react';

import { getSupabaseClient } from '../services/supabase.js';

export function useTyping({ enabled, conversationId, user }) {
  const [typingUsers, setTypingUsers] = useState([]);
  const channelRef = useRef(null);
  const lastSentAtRef = useRef(0);
  const timeoutsRef = useRef(new Map());

  const userId = user?.id || null;
  const displayName =
    user?.fullName || (user?.username ? `@${user.username}` : 'Someone');

  useEffect(() => {
    setTypingUsers([]);
    timeoutsRef.current.forEach((t) => clearTimeout(t));
    timeoutsRef.current.clear();

    if (!enabled || !conversationId || !userId) {
      channelRef.current = null;
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) return;

    const channel = supabase.channel(`studyflow:typing:${conversationId}`, {
      config: { broadcast: { self: false } },
    });

    channel
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (!payload || !payload.userId || payload.userId === userId) return;
        const senderId = payload.userId;

        if (timeoutsRef.current.has(senderId)) {
          clearTimeout(timeoutsRef.current.get(senderId));
        }

        if (!payload.isTyping) {
          setTypingUsers((prev) => prev.filter((u) => u.userId !== senderId));
          return;
        }

        setTypingUsers((prev) => {
          const exists = prev.some((u) => u.userId === senderId);
          if (exists) {
            return prev.map((u) =>
              u.userId === senderId ? { userId: senderId, name: payload.name || 'Someone' } : u
            );
          }
          return [...prev, { userId: senderId, name: payload.name || 'Someone' }];
        });

        const timer = setTimeout(() => {
          setTypingUsers((prev) => prev.filter((u) => u.userId !== senderId));
          timeoutsRef.current.delete(senderId);
        }, 4000);
        timeoutsRef.current.set(senderId, timer);
      })
      .subscribe();

    channelRef.current = channel;

    return () => {
      timeoutsRef.current.forEach((t) => clearTimeout(t));
      timeoutsRef.current.clear();
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [enabled, conversationId, userId]);

  const sendTyping = useCallback(
    (isTyping) => {
      const ch = channelRef.current;
      if (!ch || !userId) return;
      const now = Date.now();
      if (isTyping && now - lastSentAtRef.current < 1800) return;
      lastSentAtRef.current = isTyping ? now : 0;
      ch.send({
        type: 'broadcast',
        event: 'typing',
        payload: { userId, name: displayName, isTyping },
      }).catch(() => {});
    },
    [userId, displayName]
  );

  return { typingUsers, sendTyping };
}
