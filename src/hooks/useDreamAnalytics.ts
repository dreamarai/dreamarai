import { useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { usePlatform } from './usePlatform';

type EventType = 
  | 'dream_created'
  | 'dream_viewed'
  | 'dream_shared'
  | 'image_generated'
  | 'video_generated'
  | 'coach_analysis_requested'
  | 'coach_analysis_viewed'
  | 'face_inserted'
  | 'feedback_submitted'
  | 'pattern_detected'
  | 'recap_generated'
  | 'recap_viewed';

interface EventData {
  [key: string]: string | number | boolean | null | undefined;
}

export const useDreamAnalytics = () => {
  const { isNative, platform } = usePlatform();

  const getDeviceType = useCallback((): string => {
    if (isNative) {
      return platform === 'ios' ? 'ios' : 'android';
    }
    return 'web';
  }, [isNative, platform]);

  const getSessionId = useCallback((): string => {
    let sessionId = sessionStorage.getItem('dream_session_id');
    if (!sessionId) {
      sessionId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      sessionStorage.setItem('dream_session_id', sessionId);
    }
    return sessionId;
  }, []);

  const trackEvent = useCallback(async (
    eventType: EventType,
    dreamId?: string,
    eventData?: EventData
  ) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      await supabase.from('dream_analytics').insert({
        user_id: user.id,
        dream_id: dreamId || null,
        event_type: eventType,
        event_data: eventData || {},
        session_id: getSessionId(),
        device_type: getDeviceType(),
        app_version: import.meta.env.VITE_APP_VERSION || '1.0.0'
      });
    } catch (error) {
      console.error('Analytics tracking error:', error);
    }
  }, [getDeviceType, getSessionId]);

  const trackDreamCreated = useCallback((dreamId: string, metadata: {
    wordCount: number;
    tagCount: number;
    hasMood: boolean;
    hasEmotion: boolean;
  }) => {
    return trackEvent('dream_created', dreamId, metadata);
  }, [trackEvent]);

  const trackImageGenerated = useCallback((dreamId: string, hasFace: boolean) => {
    return trackEvent('image_generated', dreamId, { hasFace });
  }, [trackEvent]);

  const trackVideoGenerated = useCallback((dreamId: string) => {
    return trackEvent('video_generated', dreamId);
  }, [trackEvent]);

  const trackCoachAnalysis = useCallback((dreamId: string, analysisId: string) => {
    return trackEvent('coach_analysis_requested', dreamId, { analysisId });
  }, [trackEvent]);

  const trackShare = useCallback((dreamId: string, platform: string) => {
    return trackEvent('dream_shared', dreamId, { platform });
  }, [trackEvent]);

  const trackFeedback = useCallback((dreamId: string, rating: number, type: string) => {
    return trackEvent('feedback_submitted', dreamId, { rating, feedbackType: type });
  }, [trackEvent]);

  return {
    trackEvent,
    trackDreamCreated,
    trackImageGenerated,
    trackVideoGenerated,
    trackCoachAnalysis,
    trackShare,
    trackFeedback
  };
};
