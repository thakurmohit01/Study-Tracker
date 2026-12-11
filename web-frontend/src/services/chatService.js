import { createChatService, mapChatError } from '../../../shared/chat/chatService.js';
import { getSupabaseClient } from './supabase.js';

export const chatService = createChatService(getSupabaseClient);
export { mapChatError };
