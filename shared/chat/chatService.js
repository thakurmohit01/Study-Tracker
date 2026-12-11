import { normalizeUsername } from './validation.js';

export function mapChatError(err) {
  const msg = String(err?.message || err?.code || '').toUpperCase();

  if (msg.includes('RATE_LIMIT_MESSAGES')) {
    return 'You are sending messages too quickly. Please wait a few seconds.';
  }
  if (msg.includes('RATE_LIMIT_FRIEND_REQUESTS')) {
    return 'You have sent too many friend requests this hour. Please try again later.';
  }
  if (msg.includes('RATE_LIMIT_SEARCH')) {
    return 'Searching too quickly. Please pause for a moment.';
  }
  if (msg.includes('USERNAME_TAKEN') || msg.includes('IDX_PROFILES_USERNAME_CI')) {
    return 'That username is already taken. Try another one.';
  }
  if (msg.includes('INVALID_USERNAME')) {
    return 'Username must be 3–20 lowercase letters, numbers, or underscores, starting with a letter.';
  }
  if (msg.includes('USER_BLOCKED')) {
    return 'This action is unavailable because one of you has blocked the other.';
  }
  if (msg.includes('NOT_FRIENDS')) {
    return 'You can only start direct chats with accepted friends.';
  }
  if (msg.includes('REQUEST_ALREADY_PENDING')) {
    return 'A friend request is already pending between you and this user.';
  }
  if (msg.includes('ALREADY_FRIENDS')) {
    return 'You are already friends with this user.';
  }
  if (msg.includes('GROUP_MAX_MEMBERS')) {
    return 'Groups can have at most 50 members.';
  }
  if (msg.includes('ADMIN_ONLY')) {
    return 'Only group admins can perform this action.';
  }
  if (msg.includes('USER_NOT_FOUND')) {
    return 'No user was found with that username.';
  }
  if (msg.includes('INVALID_GROUP_NAME')) {
    return 'Group name must be 2 to 40 characters.';
  }
  if (msg.includes('FAILED TO FETCH') || msg.includes('NETWORK')) {
    return 'Network connection error. Please check your internet connection.';
  }
  return 'Something went wrong. Please try again.';
}

export function createChatService(getSupabaseClient) {
  function requireClient() {
    const client = getSupabaseClient();
    if (!client) {
      throw new Error('SUPABASE_NOT_CONFIGURED');
    }
    return client;
  }

  return {
    async checkUsernameAvailable(username) {
      const clean = normalizeUsername(username);
      if (!/^[a-z][a-z0-9_]{2,19}$/.test(clean)) return false;
      const client = requireClient();
      const { data, error } = await client.rpc('check_username_available', {
        p_username: clean,
      });
      if (error) throw new Error(mapChatError(error));
      return Boolean(data);
    },

    async setMyUsername(username) {
      const client = requireClient();
      const { data, error } = await client.rpc('set_my_username', {
        p_username: normalizeUsername(username),
      });
      if (error) throw new Error(mapChatError(error));
      return String(data || '');
    },

    async searchUsers(query) {
      const clean = normalizeUsername(query);
      if (clean.length < 2) return [];
      const client = requireClient();
      const { data, error } = await client.rpc('search_users', { p_query: clean });
      if (error) throw new Error(mapChatError(error));
      return data || [];
    },

    async sendFriendRequest(targetUserId) {
      const client = requireClient();
      const { data, error } = await client.rpc('send_friend_request', {
        p_target_user_id: targetUserId,
      });
      if (error) throw new Error(mapChatError(error));
      return data;
    },

    async cancelFriendRequestByTarget(targetUserId, currentUserId) {
      const client = requireClient();
      const { data: reqs, error: findErr } = await client
        .from('friend_requests')
        .select('id')
        .eq('sender_id', currentUserId)
        .eq('receiver_id', targetUserId)
        .eq('status', 'pending')
        .limit(1);
      if (findErr) throw new Error(mapChatError(findErr));
      const reqId = reqs?.[0]?.id;
      if (!reqId) return;
      const { error } = await client.rpc('cancel_friend_request', { p_request_id: reqId });
      if (error) throw new Error(mapChatError(error));
    },

    async respondToFriendRequest(requestId, action) {
      const client = requireClient();
      const { error } = await client.rpc('respond_to_friend_request', {
        p_request_id: requestId,
        p_action: action,
      });
      if (error) throw new Error(mapChatError(error));
    },

    async acceptIncomingFromUser(senderUserId, currentUserId) {
      const client = requireClient();
      const { data: reqs, error: findErr } = await client
        .from('friend_requests')
        .select('id')
        .eq('sender_id', senderUserId)
        .eq('receiver_id', currentUserId)
        .eq('status', 'pending')
        .limit(1);
      if (findErr) throw new Error(mapChatError(findErr));
      const reqId = reqs?.[0]?.id;
      if (!reqId) throw new Error('Friend request not found.');
      await this.respondToFriendRequest(reqId, 'accept');
    },

    async removeFriend(friendId) {
      const client = requireClient();
      const { error } = await client.rpc('remove_friend', { p_friend_id: friendId });
      if (error) throw new Error(mapChatError(error));
    },

    async getFriendsList() {
      const client = requireClient();
      const { data, error } = await client.rpc('get_friends_list');
      if (error) throw new Error(mapChatError(error));
      return data || [];
    },

    async getMyConversations() {
      const client = requireClient();
      const { data, error } = await client.rpc('get_my_conversations');
      if (error) throw new Error(mapChatError(error));
      return data || [];
    },

    async getMyInvites() {
      const client = requireClient();
      const { data, error } = await client.rpc('get_my_invites');
      if (error) throw new Error(mapChatError(error));
      return {
        friend_requests: data?.friend_requests || [],
        group_invites: data?.group_invites || [],
      };
    },

    async getOrCreateDirectConversation(friendId) {
      const client = requireClient();
      const { data, error } = await client.rpc('get_or_create_direct_conversation', {
        p_friend_id: friendId,
      });
      if (error) throw new Error(mapChatError(error));
      return data;
    },

    async createGroup(name, usernames) {
      const client = requireClient();
      const { data, error } = await client.rpc('create_group', {
        p_name: name.trim(),
        p_usernames: usernames,
      });
      if (error) throw new Error(mapChatError(error));
      return data;
    },

    async inviteToGroup(conversationId, username) {
      const client = requireClient();
      const { error } = await client.rpc('invite_to_group', {
        p_conversation_id: conversationId,
        p_username: normalizeUsername(username),
      });
      if (error) throw new Error(mapChatError(error));
    },

    async respondToGroupInvite(conversationId, action) {
      const client = requireClient();
      const { error } = await client.rpc('respond_to_group_invite', {
        p_conversation_id: conversationId,
        p_action: action,
      });
      if (error) throw new Error(mapChatError(error));
    },

    async leaveGroup(conversationId) {
      const client = requireClient();
      const { error } = await client.rpc('leave_group', {
        p_conversation_id: conversationId,
      });
      if (error) throw new Error(mapChatError(error));
    },

    async removeGroupMember(conversationId, memberId) {
      const client = requireClient();
      const { error } = await client.rpc('remove_group_member', {
        p_conversation_id: conversationId,
        p_member_id: memberId,
      });
      if (error) throw new Error(mapChatError(error));
    },

    async renameGroup(conversationId, name) {
      const client = requireClient();
      const { error } = await client.rpc('rename_group', {
        p_conversation_id: conversationId,
        p_name: name.trim(),
      });
      if (error) throw new Error(mapChatError(error));
    },

    async getConversationMembers(conversationId) {
      const client = requireClient();
      const { data, error } = await client.rpc('get_conversation_members_safe', {
        p_conversation_id: conversationId,
      });
      if (error) throw new Error(mapChatError(error));
      return data || [];
    },

    async toggleMuteConversation(conversationId, muted) {
      const client = requireClient();
      const { error } = await client.rpc('toggle_mute_conversation', {
        p_conversation_id: conversationId,
        p_muted: muted,
      });
      if (error) throw new Error(mapChatError(error));
    },

    async markConversationRead(conversationId) {
      const client = requireClient();
      const { error } = await client.rpc('mark_conversation_read', {
        p_conversation_id: conversationId,
      });
      if (error) throw new Error(mapChatError(error));
    },

    async fetchMessages({ conversationId, before = null, limit = 30 }) {
      const client = requireClient();
      let query = client
        .from('messages')
        .select('id, conversation_id, sender_id, body, created_at, edited_at, deleted_at, client_id')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (before) {
        query = query.lt('created_at', before);
      }

      const { data, error } = await query;
      if (error) throw new Error(mapChatError(error));
      return (data || []).reverse();
    },

    async sendMessage({ conversationId, senderId, body, clientId }) {
      const client = requireClient();
      const { data, error } = await client
        .from('messages')
        .insert({
          conversation_id: conversationId,
          sender_id: senderId,
          body: body.trim(),
          client_id: clientId,
        })
        .select('id, conversation_id, sender_id, body, created_at, edited_at, deleted_at, client_id')
        .single();

      if (error) throw new Error(mapChatError(error));
      return data;
    },

    async editMessage(messageId, newBody) {
      const client = requireClient();
      const { data, error } = await client
        .from('messages')
        .update({
          body: newBody.trim(),
          edited_at: new Date().toISOString(),
        })
        .eq('id', messageId)
        .select('id, conversation_id, sender_id, body, created_at, edited_at, deleted_at, client_id')
        .single();
      if (error) throw new Error(mapChatError(error));
      return data;
    },

    async softDeleteMessage(messageId) {
      const client = requireClient();
      const { data, error } = await client
        .from('messages')
        .update({
          deleted_at: new Date().toISOString(),
        })
        .eq('id', messageId)
        .select('id, conversation_id, sender_id, body, created_at, edited_at, deleted_at, client_id')
        .single();
      if (error) throw new Error(mapChatError(error));
      return data;
    },

    async blockUser(targetUserId) {
      const client = requireClient();
      const { error } = await client.rpc('block_user', { p_target_user_id: targetUserId });
      if (error) throw new Error(mapChatError(error));
    },

    async unblockUser(targetUserId) {
      const client = requireClient();
      const { error } = await client.rpc('unblock_user', { p_target_user_id: targetUserId });
      if (error) throw new Error(mapChatError(error));
    },

    async getBlockedUsers() {
      const client = requireClient();
      const { data, error } = await client.rpc('get_blocked_users');
      if (error) throw new Error(mapChatError(error));
      return (data || []).map((row) => ({
        ...row,
        blocked_id: row.blocked_id ?? row.user_id,
      }));
    },

    async reportContent({ reportedUserId = null, messageId = null, reason }) {
      const client = requireClient();
      const { data, error } = await client.rpc('report_content', {
        p_reported_user_id: reportedUserId,
        p_message_id: messageId,
        p_reason: reason.trim(),
      });
      if (error) throw new Error(mapChatError(error));
      return data;
    },
  };
}
