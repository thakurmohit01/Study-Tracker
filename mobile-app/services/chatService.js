import { createChatService, mapChatError } from '../../shared/chat/chatService';
import { getSupabaseClient } from './supabase';

export const chatService = createChatService(getSupabaseClient);
export { mapChatError };
