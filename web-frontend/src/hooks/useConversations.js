import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { chatService, mapChatError } from '../services/chatService.js';
import { getSupabaseClient } from '../services/supabase.js';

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
  const [connectionStatus, setConnectionStatus] = useState(
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'connected'
  );
  const [notifPermission, setNotifPermission] = useState(() => {
    if (typeof Notification === 'undefined') return 'unsupported';
    return Notification.permission;
  });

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
    setLoading((prev) => (convosRef.current.length === 0 ? true : prev));
    setError('');
    try {
      const list = await chatService.getMyConversations();
      if (mountedRef.current) {
        setConversations(sortConversations(list));
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(mapChatError(err));
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [enabled, userId]);

  useEffect(() => {
    refreshConversations();
  }, [refreshConversations]);

  // Online / offline status tracking
  useEffect(() => {
    const onOnline = () => {
      setConnectionStatus('reconnecting');
      refreshConversations().finally(() => {
        if (mountedRef.current) setConnectionStatus('connected');
      });
    };
    const onOffline = () => setConnectionStatus('offline');

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [refreshConversations]);

  const requestBrowserNotificationPermission = useCallback(async () => {
    if (typeof Notification === 'undefined') return 'unsupported';
    if (Notification.permission === 'granted') {
      setNotifPermission('granted');
      return 'granted';
    }
    try {
      const result = await Notification.requestPermission();
      if (mountedRef.current) setNotifPermission(result);
      return result;
    } catch {
      return Notification.permission;
    }
  }, []);

  const maybeNotify = useCallback((convo, incomingMsg) => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    if (!convo || convo.muted) return;
    const isTabFocused =
      typeof document !== 'undefined' && document.visibilityState === 'visible';
    if (isTabFocused && activeConvoRef.current === convo.id) return;

    const title =
      convo.type === 'group'
        ? convo.name || 'StudyFlow Group'
        : convo.other_display_name || `@${convo.other_username || 'friend'}`;
    try {
      const n = new Notification(`${title} — StudyFlow`, {
        body: convo.last_message_preview || 'New message received',
        tag: `studyflow-chat-${convo.id}`,
      });
      setTimeout(() => n.close(), 5000);
    } catch {
      // Notification blocked by browser policy
    }
  }, []);

  // Realtime listeners: update single row on new message without refetching whole list
  useEffect(() => {
    if (!enabled || !userId) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;

    let wasSubscribedOnce = false;

    const channel = supabase
      .channel(`studyflow:convos:${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          const row = payload.new;
          if (!row) return;
          const existing = convosRef.current.find((c) => c.id === row.conversation_id);
          if (!existing) {
            refreshConversations();
            return;
          }

          const isOwn = row.sender_id === userId;
          const isCurrentlyViewing =
            activeConvoRef.current === row.conversation_id &&
            typeof document !== 'undefined' &&
            document.visibilityState === 'visible';

          const preview = (row.body || '').slice(0, 90);
          const nextPreview =
            existing.type === 'group'
              ? isOwn
                ? `You: ${preview}`
                : existing.last_message_preview || preview
              : preview;

          setConversations((prev) =>
            sortConversations(
              prev.map((c) => {
                if (c.id !== row.conversation_id) return c;
                return {
                  ...c,
                  last_message_at: row.created_at,
                  last_message_preview:
                    existing.type === 'group' && !isOwn ? c.last_message_preview : nextPreview,
                  unread_count:
                    isOwn || isCurrentlyViewing ? 0 : (Number(c.unread_count) || 0) + 1,
                };
              })
            )
          );

          if (existing.type === 'group' && !isOwn) {
            // Refresh once quickly to fetch server-formatted "Name: preview"
            refreshConversations();
          }

          if (!isOwn) {
            maybeNotify(existing, row);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'conversations' },
        (payload) => {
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
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'conversation_members' },
        () => {
          refreshConversations();
        }
      )
      .subscribe((status) => {
        if (!mountedRef.current) return;
        if (status === 'SUBSCRIBED') {
          setConnectionStatus('connected');
          if (wasSubscribedOnce) {
            refreshConversations();
          }
          wasSubscribedOnce = true;
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setConnectionStatus('reconnecting');
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [enabled, userId, refreshConversations, maybeNotify]);

  const totalUnread = useMemo(
    () =>
      conversations.reduce(
        (sum, c) => (c.muted ? sum : sum + (Number(c.unread_count) || 0)),
        0
      ),
    [conversations]
  );

  // Sync browser tab title unread count
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (!enabled || !userId || totalUnread <= 0) {
      document.title = 'StudyFlow';
    } else {
      document.title = `(${totalUnread}) StudyFlow`;
    }
    return () => {
      document.title = 'StudyFlow';
    };
  }, [enabled, userId, totalUnread]);

  const markRead = useCallback(async (conversationId) => {
    if (!conversationId) return;
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, unread_count: 0 } : c))
    );
    try {
      await chatService.markConversationRead(conversationId);
    } catch {
      // Non-critical failure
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
      const conversationId = await chatService.getOrCreateDirectConversation(friendId);
      await refreshConversations();
      return conversationId;
    },
    [refreshConversations]
  );

  const createGroup = useCallback(
    async (name, usernames) => {
      const conversationId = await chatService.createGroup(name, usernames);
      await refreshConversations();
      return conversationId;
    },
    [refreshConversations]
  );

  return {
    conversations,
    totalUnread,
    loading,
    error,
    connectionStatus,
    notifPermission,
    requestBrowserNotificationPermission,
    refreshConversations,
    markRead,
    toggleMute,
    openOrCreateDirect,
    createGroup,
  };
}
