import React, { createContext, useContext, useState } from 'react';

import { useAuth } from './AuthContext.jsx';
import { useConversations } from '../hooks/useConversations.js';
import { useFriends } from '../hooks/useFriends.js';
import { usePresence } from '../hooks/usePresence.js';
import { useVoiceCall } from '../hooks/useVoiceCall.js';

const ChatContext = createContext(null);

export function ChatProvider({ children }) {
  const { user, isSupabaseConfigured } = useAuth();
  const [activeConversationId, setActiveConversationId] = useState(null);

  const enabled = Boolean(isSupabaseConfigured && user?.id && user?.username);

  const friendsHook = useFriends({ enabled, user });
  const conversationsHook = useConversations({
    enabled,
    user,
    activeConversationId,
  });
  const presenceHook = usePresence({ enabled, user });
  const voiceCallHook = useVoiceCall({ enabled, user });

  return (
    <ChatContext.Provider
      value={{
        enabled,
        isSupabaseConfigured,
        activeConversationId,
        setActiveConversationId,
        ...friendsHook,
        ...conversationsHook,
        ...presenceHook,
        ...voiceCallHook,
      }}>
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error('useChat must be used inside ChatProvider');
  return ctx;
}
