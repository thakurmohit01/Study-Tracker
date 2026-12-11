import { useCallback, useEffect, useRef, useState } from 'react';

import { chatService, mapChatError } from '../services/chatService.js';
import { getSupabaseClient } from '../services/supabase.js';

const PAGE_SIZE = 30;

function makeClientId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `cid-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function mergeMessageList(existing, incoming) {
  const byKey = new Map();
  const keyOf = (m) => (m.id && !String(m.id).startsWith('temp-') ? m.id : m.client_id || m.id);

  for (const item of existing) {
    byKey.set(keyOf(item), item);
  }
  for (const item of incoming) {
    // Replace any optimistic entry sharing the same client_id
    if (item.client_id) {
      for (const [k, v] of byKey.entries()) {
        if (v.client_id === item.client_id && String(k) !== String(item.id)) {
          byKey.delete(k);
        }
      }
    }
    byKey.set(keyOf(item), item);
  }

  return Array.from(byKey.values()).sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );
}

export function useMessages({ enabled, conversationId, user }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState('');
  const [sendError, setSendError] = useState('');

  const userId = user?.id || null;
  const mountedRef = useRef(true);
  const messagesRef = useRef(messages);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadInitial = useCallback(async () => {
    if (!enabled || !conversationId || !userId) {
      setMessages([]);
      setHasMore(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const batch = await chatService.fetchMessages({
        conversationId,
        limit: PAGE_SIZE,
      });
      if (!mountedRef.current) return;
      setMessages(batch);
      setHasMore(batch.length === PAGE_SIZE);
    } catch (err) {
      if (mountedRef.current) {
        setError(mapChatError(err));
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [enabled, conversationId, userId]);

  useEffect(() => {
    setMessages([]);
    setSendError('');
    loadInitial();
  }, [loadInitial]);

  const loadOlder = useCallback(async () => {
    if (!enabled || !conversationId || loadingOlder || !hasMore || messagesRef.current.length === 0) {
      return 0;
    }
    const oldest = messagesRef.current.find((m) => !String(m.id).startsWith('temp-'));
    if (!oldest) return 0;

    setLoadingOlder(true);
    try {
      const older = await chatService.fetchMessages({
        conversationId,
        before: oldest.created_at,
        limit: PAGE_SIZE,
      });
      if (!mountedRef.current) return 0;
      setMessages((prev) => mergeMessageList(older, prev));
      setHasMore(older.length === PAGE_SIZE);
      return older.length;
    } catch (err) {
      if (mountedRef.current) setError(mapChatError(err));
      return 0;
    } finally {
      if (mountedRef.current) setLoadingOlder(false);
    }
  }, [enabled, conversationId, loadingOlder, hasMore]);

  const flushMessage = useCallback(
    async (clientId, body) => {
      try {
        const saved = await chatService.sendMessage({
          conversationId,
          senderId: userId,
          body,
          clientId,
        });
        if (!mountedRef.current) return;
        setSendError('');
        setMessages((prev) => mergeMessageList(prev, [{ ...saved, localStatus: 'sent' }]));
      } catch (err) {
        if (!mountedRef.current) return;
        const offline = typeof navigator !== 'undefined' && !navigator.onLine;
        const msg = mapChatError(err);
        setSendError(msg);
        setMessages((prev) =>
          prev.map((m) =>
            m.client_id === clientId
              ? { ...m, localStatus: offline ? 'queued' : 'failed', errorText: msg }
              : m
          )
        );
      }
    },
    [conversationId, userId]
  );

  const sendMessage = useCallback(
    async (rawBody) => {
      if (!enabled || !conversationId || !userId) return;
      const body = String(rawBody || '').trim();
      if (!body) return;

      const clientId = makeClientId();
      const offline = typeof navigator !== 'undefined' && !navigator.onLine;
      const optimistic = {
        id: `temp-${clientId}`,
        client_id: clientId,
        conversation_id: conversationId,
        sender_id: userId,
        body,
        created_at: new Date().toISOString(),
        edited_at: null,
        deleted_at: null,
        localStatus: offline ? 'queued' : 'sending',
      };

      setSendError('');
      setMessages((prev) => mergeMessageList(prev, [optimistic]));

      if (offline) return;
      await flushMessage(clientId, body);
    },
    [enabled, conversationId, userId, flushMessage]
  );

  const retryMessage = useCallback(
    async (clientId) => {
      const target = messagesRef.current.find((m) => m.client_id === clientId);
      if (!target) return;
      setMessages((prev) =>
        prev.map((m) =>
          m.client_id === clientId ? { ...m, localStatus: 'sending', errorText: '' } : m
        )
      );
      await flushMessage(clientId, target.body);
    },
    [flushMessage]
  );

  // Flush queued offline messages when connection returns
  useEffect(() => {
    const onOnline = () => {
      const queued = messagesRef.current.filter((m) => m.localStatus === 'queued');
      for (const item of queued) {
        retryMessage(item.client_id);
      }
      // Refetch missed messages
      chatService
        .fetchMessages({ conversationId, limit: PAGE_SIZE })
        .then((latest) => {
          if (mountedRef.current) {
            setMessages((prev) => mergeMessageList(prev, latest));
          }
        })
        .catch(() => {});
    };

    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [conversationId, retryMessage]);

  // Realtime subscription on active conversation messages
  useEffect(() => {
    if (!enabled || !conversationId || !userId) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;

    let wasSubscribedOnce = false;

    const channel = supabase
      .channel(`studyflow:messages:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const row = payload.new;
          if (!row || !mountedRef.current) return;
          setMessages((prev) => mergeMessageList(prev, [row]));
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const row = payload.new;
          if (!row || !mountedRef.current) return;
          setMessages((prev) => mergeMessageList(prev, [row]));
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          if (wasSubscribedOnce) {
            chatService
              .fetchMessages({ conversationId, limit: PAGE_SIZE })
              .then((latest) => {
                if (mountedRef.current) {
                  setMessages((prev) => mergeMessageList(prev, latest));
                }
              })
              .catch(() => {});
          }
          wasSubscribedOnce = true;
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [enabled, conversationId, userId]);

  const editMessage = useCallback(async (messageId, newBody) => {
    const updated = await chatService.editMessage(messageId, newBody);
    if (mountedRef.current) {
      setMessages((prev) => mergeMessageList(prev, [updated]));
    }
  }, []);

  const deleteMessage = useCallback(async (messageId) => {
    const updated = await chatService.softDeleteMessage(messageId);
    if (mountedRef.current) {
      setMessages((prev) => mergeMessageList(prev, [updated]));
    }
  }, []);

  return {
    messages,
    loading,
    loadingOlder,
    hasMore,
    error,
    sendError,
    loadOlder,
    sendMessage,
    retryMessage,
    editMessage,
    deleteMessage,
  };
}
