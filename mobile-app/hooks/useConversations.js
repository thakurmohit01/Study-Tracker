import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { chatService, mapChatError } from '../services/chatService';
import { getSupabaseClient } from '../services/supabase';

function sortConversations(list) {
  return [...list].sort((a, b) => {
    const aTime = new Date(a.last_message_at || a.created_at || 0).getTime();
    const bTime = new Date(b.last_message_at || b.created_at || 0).getTime();
    return bTime - aTime;
  });
}

export function useConversations({ enabled, user, activeConversationId }) {
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [connectionStatus, setConnectionStatus] = useState('connected');

  const userId = user?.id || null;
  const mountedRef = useRef(true);
  const activeConvoRef = useRef(activeConversationId);
  const convosRef = useRef(conversations);

  useEffect(() => {
    activeConvoRef.current = activeConversationId;
  }, [activeConversationId]);

  useEffect(() => {
    convosRef.current = conversations;
  }, [conversations]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refreshConversations = useCallback(async () => {
    if (!enabled || !userId) {
      setConversations([]);
      return;
    }
    setLoading(convosRef.current.length === 0);
    setError('');
    try {
      const list = await chatService.getMyConversations();
      if (mountedRef.current) {
        setConversations(sortConversations(list));
      }
    } catch (err) {
      if (mountedRef.current) setError(mapChatError(err));
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [enabled, userId]);

  useEffect(() => {
    refreshConversations();
  }, [refreshConversations]);

  // Refetch missed updates when app comes to foreground
  useEffect(() => {
    if (!enabled || !userId) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refreshConversations();
      }
    });
    return () => sub.remove();
  }, [enabled, userId, refreshConversations]);

  useEffect(() => {
    if (!enabled || !userId) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;

    let wasSubscribedOnce = false;

    const channel = supabase
      .channel(`studyflow:mobile:convos:${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
        const row = payload.new;
        if (!row) return;
        const existing = convosRef.current.find((c) => c.id === row.conversation_id);
        if (!existing) {
          refreshConversations();
          return;
        }
        const isOwn = row.sender_id === userId;
        const isViewing = activeConvoRef.current === row.conversation_id;
        const preview = (row.body || '').slice(0, 90);

        setConversations((prev) =>
          sortConversations(
            prev.map((c) => {
              if (c.id !== row.conversation_id) return c;
              return {
                ...c,
                last_message_at: row.created_at,
                last_message_preview:
                  existing.type === 'group' && !isOwn
                    ? c.last_message_preview
                    : existing.type === 'group' && isOwn
                    ? `You: ${preview}`
                    : preview,
                unread_count: isOwn || isViewing ? 0 : (Number(c.unread_count) || 0) + 1,
              };
            })
          )
        );

        if (existing.type === 'group' && !isOwn) {
          refreshConversations();
        }
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'conversations' }, (payload) => {
        const row = payload.new;
        if (!row) return;
        setConversations((prev) =>
          sortConversations(
            prev.map((c) =>
              c.id === row.id
                ? {
                    ...c,
                    name: row.name,
                    last_message_at: row.last_message_at,
                    last_message_preview: row.last_message_preview,
                  }
                : c
            )
          )
        );
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversation_members' }, () => {
        refreshConversations();
      })
      .subscribe((status) => {
        if (!mountedRef.current) return;
        if (status === 'SUBSCRIBED') {
          setConnectionStatus('connected');
          if (wasSubscribedOnce) refreshConversations();
          wasSubscribedOnce = true;
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setConnectionStatus('reconnecting');
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [enabled, userId, refreshConversations]);

  const totalUnread = useMemo(
    () =>
      conversations.reduce(
        (sum, c) => (c.muted ? sum : sum + (Number(c.unread_count) || 0)),
        0
      ),
    [conversations]
  );

  const markRead = useCallback(async (conversationId) => {
    if (!conversationId) return;
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, unread_count: 0 } : c))
    );
    try {
      await chatService.markConversationRead(conversationId);
    } catch {
      // Non-critical
    }
  }, []);

  const toggleMute = useCallback(async (conversationId, nextMuted) => {
    await chatService.toggleMuteConversation(conversationId, nextMuted);
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, muted: nextMuted } : c))
    );
  }, []);

  const openOrCreateDirect = useCallback(
    async (friendId) => {
      const id = await chatService.getOrCreateDirectConversation(friendId);
      await refreshConversations();
      return id;
    },
    [refreshConversations]
  );

  const createGroup = useCallback(
    async (name, usernames) => {
      const id = await chatService.createGroup(name, usernames);
      await refreshConversations();
      return id;
    },
    [refreshConversations]
  );

  return {
    conversations,
    totalUnread,
    loading,
    error,
    connectionStatus,
    refreshConversations,
    markRead,
    toggleMute,
    openOrCreateDirect,
    createGroup,
  };
}
