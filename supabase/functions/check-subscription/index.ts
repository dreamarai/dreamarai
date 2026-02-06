import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: unknown) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[CHECK-SUBSCRIPTION] ${step}${detailsStr}`);
};

// Map Stripe price IDs to subscription tiers
const PRICE_TO_TIER: Record<string, string> = {
  // Monthly price IDs
  "price_1SZUJCApqtTDRZX8WskTRfX8": "premium", // £4.99/month
  "price_1SuiseApqtTDRZX8aimTmphK": "ultra",   // £9.99/month
  // Annual price IDs
  "price_1ScbJFApqtTDRZX8kAONLihp": "premium", // £49.90/year
  "price_1ScbJYApqtTDRZX8IpBnpnM2": "ultra",   // £99.90/year
  // Legacy price IDs (keep for backwards compatibility)
  "price_1RGh7mP8vHJxjYzuorALHC6K": "premium",
  "price_1RGh8RP8vHJxjYzuXgZsqPDT": "ultra",
  "price_1SZUKAApqtTDRZX80YAraO0n": "ultra",   // Legacy £8.99/month
};

// Tier priority: higher number = higher tier (used when multiple subscriptions exist)
const TIER_PRIORITY: Record<string, number> = {
  "free": 0,
  "premium": 1,
  "ultra": 2,
};

// Helper to get highest tier from multiple
const getHighestTier = (tier1: string, tier2: string): string => {
  const priority1 = TIER_PRIORITY[tier1] ?? 0;
  const priority2 = TIER_PRIORITY[tier2] ?? 0;
  return priority1 >= priority2 ? tier1 : tier2;
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  // Test user ID that should always be forced to free tier (for testing)
  // Currently empty - add user IDs here to force them to free tier for testing
  const FORCE_FREE_USER_IDS: string[] = [];

  try {
    logStep("Function started");

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not set");
    logStep("Stripe key verified");

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header provided");
    logStep("Authorization header found");

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError) throw new Error(`Authentication error: ${userError.message}`);
    const user = userData.user;
    if (!user?.email) throw new Error("User not authenticated or email not available");
    logStep("User authenticated", { userId: user.id, email: user.email });

    // Force free tier for test users (skip Stripe check entirely)
    if (FORCE_FREE_USER_IDS.includes(user.id)) {
      logStep("Force free tier for test user", { userId: user.id });
      
      await supabaseClient
        .from("profiles")
        .update({ 
          subscription_tier: "free",
          has_ads: true,
          subscription_end_date: null,
          scheduled_tier: null,
        })
        .eq("id", user.id);

      return new Response(JSON.stringify({ 
        subscribed: false, 
        subscription_tier: "free",
        subscription_end: null,
        cancel_at_period_end: false,
        scheduled_tier: null,
        synced: true,
        forced_free: true,
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
    const customers = await stripe.customers.list({ email: user.email, limit: 1 });
    
    if (customers.data.length === 0) {
      logStep("No Stripe customer found, setting to free tier");
      
      // Update database to free tier
      await supabaseClient
        .from("profiles")
        .update({ subscription_tier: "free" })
        .eq("id", user.id);

      return new Response(JSON.stringify({ 
        subscribed: false, 
        subscription_tier: "free",
        synced: true 
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const customerId = customers.data[0].id;
    logStep("Found Stripe customer", { customerId });

    // Check for active subscriptions
    const subscriptions = await stripe.subscriptions.list({
      customer: customerId,
      status: "active",
      limit: 10,
    });

    let subscriptionTier = "free";
    let subscriptionEnd: string | null = null;
    let subscriptionStart: string | null = null;
    let hasActiveSub = false;
    let primarySubscription: typeof subscriptions.data[0] | null = null;

    if (subscriptions.data.length > 0) {
      hasActiveSub = true;
      logStep("Found active subscriptions", { count: subscriptions.data.length });
      
      // When multiple subscriptions exist, find the highest tier
      for (const sub of subscriptions.data) {
        const priceId = sub.items.data[0]?.price?.id;
        const tierForSub = priceId && PRICE_TO_TIER[priceId] ? PRICE_TO_TIER[priceId] : "premium";
        
        logStep("Checking subscription", { 
          subscriptionId: sub.id, 
          priceId, 
          tier: tierForSub,
          cancelAtPeriodEnd: sub.cancel_at_period_end
        });
        
        // Pick this subscription if it's a higher tier
        if (getHighestTier(tierForSub, subscriptionTier) === tierForSub) {
          subscriptionTier = tierForSub;
          primarySubscription = sub;
        }
      }
      
      // Use the primary (highest tier) subscription for dates
      if (primarySubscription) {
        if (primarySubscription.current_period_end && typeof primarySubscription.current_period_end === 'number') {
          subscriptionEnd = new Date(primarySubscription.current_period_end * 1000).toISOString();
        }
        if (primarySubscription.current_period_start && typeof primarySubscription.current_period_start === 'number') {
          subscriptionStart = new Date(primarySubscription.current_period_start * 1000).toISOString();
        }
        
        logStep("Selected highest tier subscription", { 
          subscriptionId: primarySubscription.id, 
          tier: subscriptionTier,
          periodStart: subscriptionStart,
          periodEnd: subscriptionEnd 
        });
      }
    } else {
      // Check for canceled subscriptions that haven't expired yet
      const canceledSubs = await stripe.subscriptions.list({
        customer: customerId,
        status: "canceled",
        limit: 10,
      });

      // Find highest tier among still-active canceled subscriptions
      for (const sub of canceledSubs.data) {
        if (sub.current_period_end && typeof sub.current_period_end === 'number') {
          const endDate = new Date(sub.current_period_end * 1000);
          if (endDate > new Date()) {
            // Subscription is canceled but still active until period end
            const priceId = sub.items.data[0]?.price?.id;
            const tierForSub = priceId && PRICE_TO_TIER[priceId] ? PRICE_TO_TIER[priceId] : "premium";
            
            // Pick this subscription if it's a higher tier
            if (getHighestTier(tierForSub, subscriptionTier) === tierForSub) {
              hasActiveSub = true;
              subscriptionTier = tierForSub;
              subscriptionEnd = endDate.toISOString();
              primarySubscription = sub;
              logStep("Found canceled but still active subscription", { 
                subscriptionId: sub.id,
                tier: subscriptionTier, 
                endDate: subscriptionEnd 
              });
            }
          }
        }
      }
    }

    if (!hasActiveSub) {
      logStep("No active subscription found, setting to free tier");
    }

    // Check if the primary subscription is set to cancel at period end (pending cancellation)
    let cancelAtPeriodEnd = false;
    let scheduledTier: string | null = null;
    
    if (primarySubscription) {
      cancelAtPeriodEnd = primarySubscription.cancel_at_period_end;
      
      // Check if there's a scheduled downgrade
      if (primarySubscription.schedule) {
        try {
          const schedule = await stripe.subscriptionSchedules.retrieve(primarySubscription.schedule as string);
          if (schedule.phases && schedule.phases.length > 1) {
            const nextPhase = schedule.phases[1];
            const nextPriceId = nextPhase.items?.[0]?.price as string;
            scheduledTier = nextPriceId && PRICE_TO_TIER[nextPriceId] ? PRICE_TO_TIER[nextPriceId] : null;
            logStep("Found scheduled tier change", { scheduledTier });
          }
        } catch (scheduleError) {
          logStep("No subscription schedule found or error retrieving", { error: scheduleError });
        }
      }
    }

    // Get current profile to check if we need to reset usage (subscription anniversary)
    const { data: currentProfile } = await supabaseClient
      .from("profiles")
      .select("monthly_reset_date")
      .eq("id", user.id)
      .single();

    // Check if subscription period started after our last reset (meaning it's a new billing cycle/anniversary)
    let shouldResetUsage = false;
    if (subscriptionStart && currentProfile?.monthly_reset_date) {
      try {
        // Ensure we have valid string dates before parsing
        const periodStartStr = String(subscriptionStart);
        const lastResetStr = String(currentProfile.monthly_reset_date);
        
        const periodStartDate = new Date(periodStartStr);
        const lastResetDate = new Date(lastResetStr);
        
        // Validate dates before comparing
        const periodStartTime = periodStartDate.getTime();
        const lastResetTime = lastResetDate.getTime();
        
        if (!isNaN(periodStartTime) && !isNaN(lastResetTime)) {
          shouldResetUsage = periodStartTime > lastResetTime;
          logStep("Checking for anniversary reset", { 
            periodStart: periodStartStr, 
            lastReset: lastResetStr,
            shouldReset: shouldResetUsage 
          });
        } else {
          logStep("Invalid date format for reset check", { 
            periodStart: periodStartStr, 
            lastReset: lastResetStr,
            periodStartValid: !isNaN(periodStartTime),
            lastResetValid: !isNaN(lastResetTime)
          });
        }
      } catch (dateError) {
        logStep("Error parsing dates for reset check", { error: String(dateError) });
        // Continue without resetting - safer than crashing
      }
    }

    // Build update object
    const updateData: Record<string, unknown> = { 
      subscription_tier: subscriptionTier,
      has_ads: subscriptionTier === "free",
      subscription_end_date: subscriptionEnd,
      scheduled_tier: cancelAtPeriodEnd ? "free" : scheduledTier,
    };

    // Reset usage counters on subscription anniversary
    if (shouldResetUsage && hasActiveSub && subscriptionStart) {
      updateData.monthly_generations_used = 0;
      updateData.monthly_videos_used = 0;
      updateData.monthly_face_insertions_used = 0;
      updateData.monthly_reset_date = subscriptionStart;
      
      // Reset free videos for Ultra tier
      if (subscriptionTier === 'ultra') {
        updateData.free_videos_remaining = 2;
      }
      
      logStep("Resetting monthly usage for subscription anniversary");
    }

    // Update the database with the current subscription status
    const { error: updateError } = await supabaseClient
      .from("profiles")
      .update(updateData)
      .eq("id", user.id);

    if (updateError) {
      logStep("Error updating profile", { error: updateError.message });
    } else {
      logStep("Profile updated successfully", { subscriptionTier, usageReset: shouldResetUsage });
    }

    return new Response(JSON.stringify({
      subscribed: hasActiveSub,
      subscription_tier: subscriptionTier,
      subscription_end: subscriptionEnd,
      cancel_at_period_end: cancelAtPeriodEnd,
      scheduled_tier: cancelAtPeriodEnd ? "free" : scheduledTier,
      synced: true,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR in check-subscription", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage, synced: false }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
