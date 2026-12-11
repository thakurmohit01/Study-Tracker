import { MessageSquare } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

import { FindFriendDialog } from '../components/chat/FindFriendDialog.jsx';
import { GroupInfoPanel } from '../components/chat/GroupInfoPanel.jsx';
import { ConversationList } from '../components/chat/ConversationList.jsx';
import { MessageThread } from '../components/chat/MessageThread.jsx';
import { NewGroupDialog } from '../components/chat/NewGroupDialog.jsx';
import { UsernameSetupDialog } from '../components/chat/UsernameSetupDialog.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useChat } from '../context/ChatContext.jsx';
import { useMessages } from '../hooks/useMessages.js';
import { useTyping } from '../hooks/useTyping.js';

export function ChatPage() {
  const { user, isSupabaseConfigured } = useAuth();
  const {
    enabled,
    activeConversationId,
    setActiveConversationId,
    conversations,
    loading: convosLoading,
    error: convosError,
    connectionStatus,
    notifPermission,
    requestBrowserNotificationPermission,
    refreshConversations,
    markRead,
    toggleMute,
    openOrCreateDirect,
    createGroup,
    friends,
    friendRequests,
    groupInvites,
    blockedUsers,
    blockedUserIds,
    searchQuery,
    setSearchQuery,
    searchResults,
    searching,
    searchError,
    sendFriendRequest,
    cancelFriendRequest,
    respondFriendRequest,
    acceptIncomingFromUser,
    removeFriend,
    respondGroupInvite,
    blockUser,
    unblockUser,
    reportContent,
    onlineUserIds,
    startCall,
    callState,
  } = useChat();

  const [findOpen, setFindOpen] = useState(false);
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [groupInfoOpen, setGroupInfoOpen] = useState(false);
  const [mobileShowThread, setMobileShowThread] = useState(false);

  // Desktop auto-select first conversation if none selected
  useEffect(() => {
    if (!enabled || conversations.length === 0) return;
    const exists = conversations.some((c) => c.id === activeConversationId);
    if (!exists && typeof window !== 'undefined' && window.innerWidth >= 768) {
      setActiveConversationId(conversations[0].id);
    } else if (activeConversationId && !exists) {
      setActiveConversationId(null);
      setMobileShowThread(false);
    }
  }, [enabled, conversations, activeConversationId, setActiveConversationId]);

  // Clear active reading state on leaving ChatPage so unread increments resume when user navigates away
  useEffect(() => {
    return () => {
      setActiveConversationId(null);
    };
  }, [setActiveConversationId]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) || null,
    [conversations, activeConversationId]
  );

  const messagesHook = useMessages({
    enabled,
    conversationId: activeConversationId,
    user,
  });

  const typingHook = useTyping({
    enabled,
    conversationId: activeConversationId,
    user,
  });

  if (!isSupabaseConfigured) {
    return (
      <div className="chat-setup-card card">
        <div className="chat-setup-icon" aria-hidden="true">
          <MessageSquare size={26} />
        </div>
        <h2>Connect Supabase to enable real-time Chat</h2>
        <p className="muted">
          Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to{' '}
          <code>web-frontend/.env</code>, run the SQL schema script in your Supabase project, and
          restart the dev server.
        </p>
      </div>
    );
  }

  const needsUsername = Boolean(user && !user.username);

  const handleSelectConversation = (conversationId) => {
    setActiveConversationId(conversationId);
    setMobileShowThread(true);
  };

  const handleMessageFriend = async (friendId) => {
    const conversationId = await openOrCreateDirect(friendId);
    setActiveConversationId(conversationId);
    setMobileShowThread(true);
  };

  const handleCreateGroup = async (groupName, usernames) => {
    const conversationId = await createGroup(groupName, usernames);
    setActiveConversationId(conversationId);
    setMobileShowThread(true);
  };

  return (
    <div className={`chat-page-shell ${mobileShowThread && activeConversation ? 'mobile-thread' : 'mobile-list'}`}>
      <div className="chat-split-card card">
        <ConversationList
          conversations={conversations}
          loading={convosLoading}
          error={convosError}
          onRetry={refreshConversations}
          selectedId={activeConversationId}
          onSelectConversation={handleSelectConversation}
          onlineUserIds={onlineUserIds}
          friendRequests={friendRequests}
          groupInvites={groupInvites}
          onRespondFriendRequest={respondFriendRequest}
          onRespondGroupInvite={respondGroupInvite}
          onOpenFindFriend={() => setFindOpen(true)}
          onOpenNewGroup={() => setNewGroupOpen(true)}
          notifPermission={notifPermission}
          onEnableNotifications={requestBrowserNotificationPermission}
        />

        <MessageThread
          conversation={activeConversation}
          currentUserId={user?.id}
          messages={messagesHook.messages}
          loading={messagesHook.loading}
          loadingOlder={messagesHook.loadingOlder}
          hasMore={messagesHook.hasMore}
          error={messagesHook.error}
          sendError={messagesHook.sendError}
          connectionStatus={connectionStatus}
          onlineUserIds={onlineUserIds}
          typingUsers={typingHook.typingUsers}
          blockedUserIds={blockedUserIds}
          onLoadOlder={messagesHook.loadOlder}
          onSendMessage={messagesHook.sendMessage}
          onRetryMessage={messagesHook.retryMessage}
          onEditMessage={messagesHook.editMessage}
          onDeleteMessage={messagesHook.deleteMessage}
          onTypingChange={typingHook.sendTyping}
          onToggleMute={toggleMute}
          onBlockUser={blockUser}
          onReportContent={reportContent}
          onOpenGroupInfo={() => setGroupInfoOpen(true)}
          onStartVoiceCall={startCall}
          isInCall={callState !== 'idle'}
          onBackMobile={() => setMobileShowThread(false)}
          onMarkRead={markRead}
        />
      </div>

      <UsernameSetupDialog isOpen={needsUsername} />

      <FindFriendDialog
        isOpen={findOpen}
        onClose={() => setFindOpen(false)}
        myUsername={user?.username}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        searchResults={searchResults}
        searching={searching}
        searchError={searchError}
        friends={friends}
        blockedUsers={blockedUsers}
        onlineUserIds={onlineUserIds}
        onSendRequest={sendFriendRequest}
        onCancelRequest={cancelFriendRequest}
        onAcceptIncoming={acceptIncomingFromUser}
        onRemoveFriend={removeFriend}
        onMessageFriend={handleMessageFriend}
        onUnblockUser={unblockUser}
      />

      <NewGroupDialog
        isOpen={newGroupOpen}
        onClose={() => setNewGroupOpen(false)}
        friends={friends}
        onCreateGroup={handleCreateGroup}
      />

      <GroupInfoPanel
        isOpen={groupInfoOpen}
        onClose={() => setGroupInfoOpen(false)}
        conversation={activeConversation?.type === 'group' ? activeConversation : null}
        currentUserId={user?.id}
        onlineUserIds={onlineUserIds}
        friends={friends}
        onToggleMute={toggleMute}
        onGroupUpdated={refreshConversations}
        onLeftGroup={async () => {
          setActiveConversationId(null);
          setMobileShowThread(false);
          await refreshConversations();
        }}
      />
    </div>
  );
}
