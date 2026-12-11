import { useCallback, useEffect, useRef, useState } from 'react';

import { normalizeUsername } from '../../../shared/chat/validation.js';
import { chatService, mapChatError } from '../services/chatService.js';
import { getSupabaseClient } from '../services/supabase.js';

export function useFriends({ enabled, user }) {
  const [friends, setFriends] = useState([]);
  const [friendRequests, setFriendRequests] = useState([]);
  const [groupInvites, setGroupInvites] = useState([]);
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  const userId = user?.id || null;
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refreshAll = useCallback(async () => {
    if (!enabled || !userId) {
      setFriends([]);
      setFriendRequests([]);
      setGroupInvites([]);
      setBlockedUsers([]);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [friendsList, invitesData, blockedList] = await Promise.all([
        chatService.getFriendsList(),
        chatService.getMyInvites(),
        chatService.getBlockedUsers(),
      ]);
      if (!mountedRef.current) return;
      setFriends(friendsList);
      setFriendRequests(invitesData.friend_requests || []);
      setGroupInvites(invitesData.group_invites || []);
      setBlockedUsers(blockedList || []);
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
    refreshAll();
  }, [refreshAll]);

  // Live debounced user search (300ms, min 2 chars)
  useEffect(() => {
    if (!enabled || !userId) {
      setSearchResults([]);
      setSearchError('');
      setSearching(false);
      return;
    }
    const clean = normalizeUsername(searchQuery);
    if (clean.length < 2) {
      setSearchResults([]);
      setSearchError('');
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    setSearchError('');
    const timer = setTimeout(async () => {
      try {
        const rows = await chatService.searchUsers(clean);
        if (!cancelled && mountedRef.current) {
          setSearchResults(rows);
        }
      } catch (err) {
        if (!cancelled && mountedRef.current) {
          setSearchError(mapChatError(err));
          setSearchResults([]);
        }
      } finally {
        if (!cancelled && mountedRef.current) {
          setSearching(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [enabled, userId, searchQuery]);

  // Realtime updates for friend_requests, friendships, and conversation_members (invites)
  useEffect(() => {
    if (!enabled || !userId) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`studyflow:friends:${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'friend_requests' },
        () => {
          refreshAll();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'friendships' },
        () => {
          refreshAll();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'conversation_members',
          filter: `user_id=eq.${userId}`,
        },
        () => {
          refreshAll();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [enabled, userId, refreshAll]);

  const runSearchRefresh = useCallback(async () => {
    const clean = normalizeUsername(searchQuery);
    if (!enabled || !userId || clean.length < 2) return;
    try {
      const rows = await chatService.searchUsers(clean);
      if (mountedRef.current) setSearchResults(rows);
    } catch {
      // Ignore background refresh failures
    }
  }, [enabled, userId, searchQuery]);

  const sendFriendRequest = useCallback(
    async (targetUserId) => {
      await chatService.sendFriendRequest(targetUserId);
      await Promise.all([refreshAll(), runSearchRefresh()]);
    },
    [refreshAll, runSearchRefresh]
  );

  const cancelFriendRequest = useCallback(
    async (targetUserId) => {
      if (!userId) return;
      await chatService.cancelFriendRequestByTarget(targetUserId, userId);
      await Promise.all([refreshAll(), runSearchRefresh()]);
    },
    [userId, refreshAll, runSearchRefresh]
  );

  const respondFriendRequest = useCallback(
    async (requestId, action) => {
      await chatService.respondToFriendRequest(requestId, action);
      await Promise.all([refreshAll(), runSearchRefresh()]);
    },
    [refreshAll, runSearchRefresh]
  );

  const acceptIncomingFromUser = useCallback(
    async (senderUserId) => {
      if (!userId) return;
      await chatService.acceptIncomingFromUser(senderUserId, userId);
      await Promise.all([refreshAll(), runSearchRefresh()]);
    },
    [userId, refreshAll, runSearchRefresh]
  );

  const removeFriend = useCallback(
    async (friendId) => {
      await chatService.removeFriend(friendId);
      await Promise.all([refreshAll(), runSearchRefresh()]);
    },
    [refreshAll, runSearchRefresh]
  );

  const respondGroupInvite = useCallback(
    async (conversationId, action) => {
      await chatService.respondToGroupInvite(conversationId, action);
      await refreshAll();
    },
    [refreshAll]
  );

  const blockUser = useCallback(
    async (targetUserId) => {
      await chatService.blockUser(targetUserId);
      await Promise.all([refreshAll(), runSearchRefresh()]);
    },
    [refreshAll, runSearchRefresh]
  );

  const unblockUser = useCallback(
    async (targetUserId) => {
      await chatService.unblockUser(targetUserId);
      await Promise.all([refreshAll(), runSearchRefresh()]);
    },
    [refreshAll, runSearchRefresh]
  );

  const reportContent = useCallback(async ({ reportedUserId, messageId, reason }) => {
    await chatService.reportContent({ reportedUserId, messageId, reason });
  }, []);

  const blockedUserIds = new Set(blockedUsers.map((b) => b.blocked_id));

  return {
    friends,
    friendRequests,
    groupInvites,
    blockedUsers,
    blockedUserIds,
    totalInvitesCount: friendRequests.length + groupInvites.length,
    loading,
    error,
    searchQuery,
    setSearchQuery,
    searchResults,
    searching,
    searchError,
    refreshAll,
    sendFriendRequest,
    cancelFriendRequest,
    respondFriendRequest,
    acceptIncomingFromUser,
    removeFriend,
    respondGroupInvite,
    blockUser,
    unblockUser,
    reportContent,
  };
}
