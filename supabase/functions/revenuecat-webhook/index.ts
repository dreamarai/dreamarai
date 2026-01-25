import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[REVENUECAT-WEBHOOK] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    logStep("Webhook received");

    // Verify authorization header
    const authHeader = req.headers.get('Authorization');
    const webhookSecret = Deno.env.get('REVENUECAT_WEBHOOK_SECRET');
    
    if (!webhookSecret) {
      logStep("ERROR: REVENUECAT_WEBHOOK_SECRET not configured");
      return new Response(JSON.stringify({ error: 'Webhook secret not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // RevenueCat can send auth header as plain value or with Bearer prefix
    const expectedValues = [webhookSecret, `Bearer ${webhookSecret}`];
    if (!authHeader || !expectedValues.includes(authHeader)) {
      logStep("ERROR: Invalid authorization header", { received: authHeader?.substring(0, 20) + '...' });
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    logStep("Authorization verified");

    const payload = await req.json();
    logStep("Payload received", { event_type: payload.event?.type });

    const event = payload.event;
    if (!event) {
      logStep("ERROR: No event in payload");
      return new Response(JSON.stringify({ error: 'No event in payload' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    );

    // RevenueCat sends app_user_id which should be the Supabase user ID
    const appUserId = event.app_user_id;
    const eventType = event.type;
    
    logStep("Processing event", { appUserId, eventType });

    // Handle different event types
    switch (eventType) {
      // Subscription events
      case 'INITIAL_PURCHASE':
      case 'PRODUCT_CHANGE':
        await handleSubscriptionActive(supabase, appUserId, event, false);
        break;

      case 'RENEWAL':
        // Renewal = subscription anniversary - reset monthly usage
        await handleSubscriptionActive(supabase, appUserId, event, true);
        break;

      case 'CANCELLATION':
        // Cancellation means user cancelled but still has access until period ends
        await handleSubscriptionCancelled(supabase, appUserId, event);
        break;

      case 'EXPIRATION':
        // Expiration means access has actually ended
        await handleSubscriptionEnded(supabase, appUserId, event);
        break;

      case 'BILLING_ISSUE':
        await handleBillingIssue(supabase, appUserId, event);
        break;

      // Non-renewing (consumable) purchases - bolt-ons
      case 'NON_RENEWING_PURCHASE':
        await handleBoltOnPurchase(supabase, appUserId, event);
        break;

      default:
        logStep("Unhandled event type", { eventType });
    }

    logStep("Webhook processed successfully");
    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR processing webhook", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

async function handleSubscriptionActive(supabase: any, userId: string, event: any, isRenewal: boolean = false) {
  logStep("Handling subscription active", { userId, isRenewal });
  
  // Determine tier from product ID
  const productId = event.product_id || '';
  let tier: 'free' | 'premium' | 'ultra' = 'free';
  
  if (productId.includes('ultra')) {
    tier = 'ultra';
  } else if (productId.includes('premium')) {
    tier = 'premium';
  }

  // Get expiration date from event (this is the next billing date/anniversary)
  const expirationDate = event.expiration_at_ms 
    ? new Date(event.expiration_at_ms).toISOString() 
    : null;

  logStep("Determined tier from product", { productId, tier, expirationDate, isRenewal });

  // Build update object - reset usage counters on renewal (anniversary)
  const updateData: Record<string, any> = {
    subscription_tier: tier,
    has_ads: tier === 'free',
    subscription_end_date: expirationDate,
    scheduled_tier: null, // Clear any pending downgrade
    updated_at: new Date().toISOString(),
  };

  // On renewal (anniversary), reset monthly usage counters
  if (isRenewal) {
    updateData.monthly_generations_used = 0;
    updateData.monthly_videos_used = 0;
    updateData.monthly_face_insertions_used = 0;
    updateData.monthly_reset_date = new Date().toISOString();
    
    // Reset free videos for Ultra tier
    if (tier === 'ultra') {
      updateData.free_videos_remaining = 2; // Ultra gets 2 free videos/month
    }
    
    logStep("Resetting monthly usage for subscription anniversary");
  }

  const { error } = await supabase
    .from('profiles')
    .update(updateData)
    .eq('id', userId);

  if (error) {
    logStep("ERROR updating profile for subscription", { error: error.message });
    throw error;
  }

  logStep("Profile updated with subscription", { tier, isRenewal });
}

async function handleSubscriptionCancelled(supabase: any, userId: string, event: any) {
  logStep("Handling subscription cancellation (grace period)", { userId });

  // User cancelled but still has access until expiration
  const expirationDate = event.expiration_at_ms 
    ? new Date(event.expiration_at_ms).toISOString() 
    : null;

  const { error } = await supabase
    .from('profiles')
    .update({
      scheduled_tier: 'free', // Will become free after expiration
      subscription_end_date: expirationDate,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId);

  if (error) {
    logStep("ERROR updating profile for cancellation", { error: error.message });
    throw error;
  }

  logStep("Profile updated with cancellation - access continues until", { expirationDate });
}

async function handleSubscriptionEnded(supabase: any, userId: string, event: any) {
  logStep("Handling subscription ended - resetting all premium features", { userId });

  // Reset ALL premium features when subscription ends
  // This ensures free tier restrictions apply correctly
  const { error } = await supabase
    .from('profiles')
    .update({
      // Core subscription status
      subscription_tier: 'free',
      has_ads: true,
      subscription_end_date: null,
      scheduled_tier: null,
      
      // Reset feature unlocks (these are subscription-based, not purchased)
      // Note: face_feature_unlocked and video_feature_unlocked are for legacy/purchased unlocks
      // We keep them as-is if user purchased them separately
      
      // Reset monthly counters to free tier starting point
      monthly_generations_used: 0,
      monthly_videos_used: 0,
      monthly_face_insertions_used: 0,
      monthly_coach_analyses_used: 0,
      monthly_reset_date: new Date().toISOString(),
      
      // Reset free videos to free tier amount (3 trial videos)
      free_videos_remaining: 3,
      
      // Reset daily counters
      daily_face_insertions_used: 0,
      
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId);

  if (error) {
    logStep("ERROR updating profile for subscription end", { error: error.message });
    throw error;
  }

  logStep("Profile fully reverted to free tier with all restrictions applied");
}

async function handleBillingIssue(supabase: any, userId: string, event: any) {
  logStep("Handling billing issue", { userId });
  // For billing issues, we don't immediately revoke access
  // RevenueCat will send EXPIRATION if payment ultimately fails
  // You could send a notification to the user here
}

async function handleBoltOnPurchase(supabase: any, userId: string, event: any) {
  logStep("Handling bolt-on purchase", { userId });
  
  const productId = event.product_id || '';
  logStep("Bolt-on product purchased", { productId });

  // Handle video purchases
  if (productId.includes('video') || productId.includes('cinematic')) {
    // Get current profile to check tier
    const { data: profile, error: fetchError } = await supabase
      .from('profiles')
      .select('subscription_tier, free_videos_remaining')
      .eq('id', userId)
      .maybeSingle();

    if (fetchError) {
      logStep("ERROR fetching profile", { error: fetchError.message });
      throw fetchError;
    }

    // Add video credit
    const currentVideos = profile?.free_videos_remaining || 0;
    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        free_videos_remaining: currentVideos + 1,
        video_feature_unlocked: true,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId);

    if (updateError) {
      logStep("ERROR updating video credits", { error: updateError.message });
      throw updateError;
    }

    logStep("Video credit added", { newTotal: currentVideos + 1 });
  }

  // Handle face insertion purchases
  if (productId.includes('face')) {
    const { data: profile, error: fetchError } = await supabase
      .from('profiles')
      .select('streak_face_insertions')
      .eq('id', userId)
      .maybeSingle();

    if (fetchError) {
      logStep("ERROR fetching profile for face", { error: fetchError.message });
      throw fetchError;
    }

    const currentFaces = profile?.streak_face_insertions || 0;
    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        streak_face_insertions: currentFaces + 1,
        face_feature_unlocked: true,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId);

    if (updateError) {
      logStep("ERROR updating face credits", { error: updateError.message });
      throw updateError;
    }

    logStep("Face insertion credit added", { newTotal: currentFaces + 1 });
  }
}
