import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

interface UserSession {
  id: string;
  user_id: string;
  user_name: string | null;
  user_avatar: string | null;
  cursor_position: any;
  active_file: string | null;
  last_seen: string;
  is_active: boolean;
}

interface CollaborationState {
  activeSessions: UserSession[];
  isConnected: boolean;
}

export function useCollaboration(projectId: string | null) {
  const { user } = useAuth();
  const [state, setState] = useState<CollaborationState>({
    activeSessions: [],
    isConnected: false
  });

  // Create or update user session
  const updateSession = useCallback(async (updates: {
    cursor_position?: any;
    active_file?: string;
  }) => {
    if (!projectId || !user) return;

    try {
      const { error } = await supabase
        .from('project_sessions')
        .upsert({
          project_id: projectId,
          user_id: user.id,
          user_name: user.user_metadata?.display_name || user.email?.split('@')[0] || 'Usuario',
          user_avatar: user.user_metadata?.avatar_url,
          ...updates,
          last_seen: new Date().toISOString(),
          is_active: true
        }, {
          onConflict: 'project_id,user_id'
        });

      if (error) {
        console.error('Error updating session:', error);
      }
    } catch (err) {
      console.error('Session update failed:', err);
    }
  }, [projectId, user]);

  // Set user as inactive when leaving
  const setInactive = useCallback(async () => {
    if (!projectId || !user) return;

    try {
      await supabase
        .from('project_sessions')
        .update({ is_active: false })
        .eq('project_id', projectId)
        .eq('user_id', user.id);
    } catch (err) {
      console.error('Failed to set inactive:', err);
    }
  }, [projectId, user]);

  // Subscribe to real-time session updates
  useEffect(() => {
    if (!projectId) return;

    const channel = supabase
      .channel(`collaboration:${projectId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'project_sessions',
          filter: `project_id=eq.${projectId}`
        },
        async (payload) => {
          // Refetch all active sessions
          const { data: sessions } = await supabase
            .from('project_sessions')
            .select('*')
            .eq('project_id', projectId)
            .eq('is_active', true)
            .neq('user_id', user?.id || ''); // Exclude current user

          setState(prev => ({
            ...prev,
            activeSessions: sessions || []
          }));
        }
      )
      .subscribe((status) => {
        setState(prev => ({
          ...prev,
          isConnected: status === 'SUBSCRIBED'
        }));
      });

    // Initial session setup
    if (user) {
      updateSession({});
    }

    // Cleanup on unmount
    return () => {
      setInactive();
      supabase.removeChannel(channel);
    };
  }, [projectId, user, updateSession, setInactive]);

  // Heartbeat to keep session alive
  useEffect(() => {
    if (!projectId || !user) return;

    const interval = setInterval(() => {
      updateSession({});
    }, 30000); // Update every 30 seconds

    return () => clearInterval(interval);
  }, [projectId, user, updateSession]);

  // Handle page visibility change
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        setInactive();
      } else if (user && projectId) {
        updateSession({});
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [user, projectId, updateSession, setInactive]);

  return {
    ...state,
    updateSession,
    setInactive
  };
}
