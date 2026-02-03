import { useCallback, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { usePlatform } from './usePlatform';
import { captureError, addBreadcrumb } from '@/lib/sentry';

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
  | 'recap_viewed'
  | 'screen_view'
  | 'app_opened'
  | 'app_backgrounded'
  | 'error_occurred'
  | 'purchase_started'
  | 'purchase_completed'
  | 'purchase_failed'
  | 'ad_started'
  | 'ad_completed'
  | 'ad_skipped'
  | 'ad_closed_early'
  | 'generation_started'
  | 'generation_completed'
  | 'bolt_on_viewed'
  | 'bolt_on_purchased'
  | 'tier_upgrade'
  | 'tier_downgrade';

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
      // Add breadcrumb for Sentry
      addBreadcrumb('analytics', eventType, { dreamId, ...eventData });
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

  const trackScreenView = useCallback((screenName: string, params?: EventData) => {
    addBreadcrumb('navigation', `Viewed ${screenName}`, params);
    return trackEvent('screen_view', undefined, { screenName, ...params });
  }, [trackEvent]);

  const trackAppLifecycle = useCallback((event: 'app_opened' | 'app_backgrounded') => {
    return trackEvent(event);
  }, [trackEvent]);

  const trackError = useCallback((errorMessage: string, errorStack?: string, context?: EventData) => {
    // Also send to Sentry
    captureError(new Error(errorMessage), { stack: errorStack, ...context });
    return trackEvent('error_occurred', undefined, { errorMessage, errorStack, ...context });
  }, [trackEvent]);

  const trackPurchase = useCallback((
    status: 'started' | 'completed' | 'failed',
    productId: string,
    errorMessage?: string
  ) => {
    const eventType = `purchase_${status}` as EventType;
    return trackEvent(eventType, undefined, { productId, errorMessage });
  }, [trackEvent]);

  const trackAdEvent = useCallback((
    status: 'started' | 'completed' | 'skipped' | 'closed_early',
    data: {
      adDuration?: number;
      watchTimeSeconds?: number;
      hasFaceInsertion?: boolean;
      tier?: string;
    }
  ) => {
    const eventType = `ad_${status}` as EventType;
    return trackEvent(eventType, undefined, data);
  }, [trackEvent]);

  const trackGeneration = useCallback((
    status: 'started' | 'completed',
    dreamId: string,
    data: {
      hasFace?: boolean;
      durationMs?: number;
      tier?: string;
    }
  ) => {
    const eventType = `generation_${status}` as EventType;
    return trackEvent(eventType, dreamId, data);
  }, [trackEvent]);

  const trackBoltOn = useCallback((
    status: 'viewed' | 'purchased',
    data: {
      productType: string;
      price?: number;
      tier?: string;
    }
  ) => {
    const eventType = `bolt_on_${status}` as EventType;
    return trackEvent(eventType, undefined, data);
  }, [trackEvent]);

  return {
    trackEvent,
    trackDreamCreated,
    trackImageGenerated,
    trackVideoGenerated,
    trackCoachAnalysis,
    trackShare,
    trackFeedback,
    trackScreenView,
    trackAppLifecycle,
    trackError,
    trackPurchase,
    trackAdEvent,
    trackGeneration,
    trackBoltOn
  };
};
