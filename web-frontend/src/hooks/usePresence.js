import { useEffect, useState } from 'react';

import { getSupabaseClient } from '../services/supabase.js';

export function usePresence({ enabled, user }) {
  const [onlineUserIds, setOnlineUserIds] = useState(() => new Set());
  const userId = user?.id || null;

  useEffect(() => {
    if (!enabled || !userId) {
      setOnlineUserIds(new Set());
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const channel = supabase.channel('studyflow:presence', {
      config: { presence: { key: userId } },
    });

    const syncState = () => {
      const state = channel.presenceState();
      const next = new Set(Object.keys(state || {}));
      setOnlineUserIds(next);
    };

    channel
      .on('presence', { event: 'sync' }, syncState)
      .on('presence', { event: 'join' }, syncState)
      .on('presence', { event: 'leave' }, syncState)
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          try {
            await channel.track({ user_id: userId, online_at: new Date().toISOString() });
          } catch {
            // Presence track non-fatal
          }
        }
      });

    return () => {
      channel.untrack().catch(() => {});
      supabase.removeChannel(channel);
    };
  }, [enabled, userId]);

  return { onlineUserIds };
}
