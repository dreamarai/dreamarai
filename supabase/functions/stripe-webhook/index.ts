import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, stripe-signature",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : "";
  console.log(`[STRIPE-WEBHOOK] ${step}${detailsStr}`);
};

// Map Stripe price IDs to subscription tiers (same as check-subscription)
const PRICE_TO_TIER: Record<string, "premium" | "ultra"> = {
  // Monthly price IDs
  "price_1SZUJCApqtTDRZX8WskTRfX8": "premium", // £4.99/month
  "price_1SuiseApqtTDRZX8aimTmphK": "ultra",   // £9.99/month (current)
  "price_1SZUKAApqtTDRZX80YAraO0n": "ultra",   // £8.99/month (legacy)
  // Annual price IDs
  "price_1ScbJFApqtTDRZX8kAONLihp": "premium", // £49.90/year
  "price_1ScbJYApqtTDRZX8IpBnpnM2": "ultra",   // £99.90/year
  // Legacy price IDs
  "price_1RGh7mP8vHJxjYzuorALHC6K": "premium",
  "price_1RGh8RP8vHJxjYzuXgZsqPDT": "ultra",
};

// Image pack price IDs to image counts
const IMAGE_PACK_PRICES: Record<string, number> = {
  "price_1SdKMyApqtTDRZX8A0hPfhQh": 1,  // Single image
  "price_1SdKNAApqtTDRZX84aSDNB3s": 10, // Essential Pack
  "price_1SdKNLApqtTDRZX8li6GKwmD": 25, // Value Pack
  "price_1SdKNuApqtTDRZX8bXhucxiv": 60, // Power Pack
};

// Face pack price IDs to duration in hours
const FACE_PACK_DURATIONS: Record<string, number | null> = {
  "price_1SfkcRApqtTDRZX8iKmmB5Zs": null, // Single - no duration, just unlock feature
  "price_1SfkcbApqtTDRZX8CRQD3VlX": 24,   // Day pass - 24 hours
  "price_1SfkcsApqtTDRZX8THAhNBtC": 168,  // Week pass - 7 days
  "price_1SfkdRApqtTDRZX8AmOo3ZV6": 720,  // Month pass - 30 days
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    logStep("Webhook received");

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
    
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not set");
    if (!webhookSecret) throw new Error("STRIPE_WEBHOOK_SECRET is not set");

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
    
    // Get the signature from headers
    const signature = req.headers.get("stripe-signature");
    if (!signature) {
      throw new Error("No stripe-signature header found");
    }
    logStep("Signature found");

    // Get the raw body for signature verification
    const body = await req.text();
    
    // Verify the webhook signature
    let event: Stripe.Event;
    try {
      event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      logStep("Signature verification failed", { error: errorMessage });
      return new Response(JSON.stringify({ error: "Invalid signature" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }
    
    logStep("Event verified", { type: event.type, id: event.id });

    // Initialize Supabase client with service role for admin operations
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    // Handle the event
    switch (event.type) {
      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        logStep("Processing invoice.paid", { 
          invoiceId: invoice.id,
          customerId: invoice.customer,
          subscriptionId: invoice.subscription 
        });

        // Only process subscription invoices
        if (!invoice.subscription) {
          logStep("Not a subscription invoice, skipping");
          break;
        }

        const customerId = invoice.customer as string;
        
        // Get customer email to find user
        const customer = await stripe.customers.retrieve(customerId);
        if (customer.deleted) {
          logStep("Customer deleted, skipping");
          break;
        }
        
        const customerEmail = (customer as Stripe.Customer).email;
        if (!customerEmail) {
          logStep("No customer email found");
          break;
        }
        logStep("Found customer email", { email: customerEmail });

        // Get the subscription to determine tier
        const subscription = await stripe.subscriptions.retrieve(invoice.subscription as string);
        const priceId = subscription.items.data[0]?.price?.id;
        const productId = subscription.items.data[0]?.price?.product as string;
        const subscriptionEnd = new Date(subscription.current_period_end * 1000).toISOString();
        
        logStep("Subscription details", { priceId, productId, subscriptionEnd });

        // Determine tier - first try price ID mapping, then fallback to product name
        let tier: "free" | "premium" | "ultra" = "premium";
        if (priceId && PRICE_TO_TIER[priceId]) {
          tier = PRICE_TO_TIER[priceId];
          logStep("Determined tier from price ID", { priceId, tier });
        } else if (productId) {
          // Fallback: Check product name
          const product = await stripe.products.retrieve(productId);
          const productName = product.name?.toLowerCase() || "";
          if (productName.includes("ultra")) {
            tier = "ultra";
          } else if (productName.includes("premium")) {
            tier = "premium";
          }
          logStep("Determined tier from product name (fallback)", { productName, tier });
        }

        // Find user by email in auth.users and update their profile
        const { data: authUser, error: authError } = await supabase.auth.admin.listUsers();
        if (authError) {
          logStep("Error listing users", { error: authError.message });
          break;
        }

        const user = authUser.users.find(u => u.email === customerEmail);
        if (!user) {
          logStep("No user found with email", { email: customerEmail });
          break;
        }

        logStep("Found user", { userId: user.id });

        // Get the user's current tier before updating
        const { data: currentProfile } = await supabase
          .from("profiles")
          .select("subscription_tier")
          .eq("id", user.id)
          .single();
        
        const previousTier = currentProfile?.subscription_tier || "free";

        // Update the user's profile with renewed subscription
        const { error: updateError } = await supabase
          .from("profiles")
          .update({
            subscription_tier: tier,
            subscription_end_date: subscriptionEnd,
            has_ads: false,
            scheduled_tier: null,
            // Reset monthly usage on renewal
            monthly_generations_used: 0,
            monthly_face_insertions_used: 0,
            monthly_videos_used: 0,
            monthly_reset_date: new Date().toISOString(),
          })
          .eq("id", user.id);

        if (updateError) {
          logStep("Error updating profile", { error: updateError.message });
          throw updateError;
        }

        // Track tier conversion if tier changed
        if (previousTier !== tier) {
          const tierPriority = { free: 0, premium: 1, ultra: 2 };
          const isUpgrade = tierPriority[tier] > tierPriority[previousTier as keyof typeof tierPriority];
          
          await supabase.from("subscription_conversions").insert({
            user_id: user.id,
            from_tier: previousTier,
            to_tier: tier,
            conversion_type: isUpgrade ? "upgrade" : "downgrade",
            source: "stripe",
          });
          
          logStep("Tracked tier conversion", { userId: user.id, from: previousTier, to: tier, type: isUpgrade ? "upgrade" : "downgrade" });
        }

        logStep("Profile updated successfully", { userId: user.id, tier });
        break;
      }

      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        logStep("Processing subscription.updated", { 
          subscriptionId: subscription.id,
          status: subscription.status,
          cancelAtPeriodEnd: subscription.cancel_at_period_end
        });

        // Skip if subscription is not active
        if (subscription.status !== "active") {
          logStep("Subscription not active, skipping tier update");
          break;
        }

        const customerId = subscription.customer as string;
        const customer = await stripe.customers.retrieve(customerId);
        
        if (customer.deleted) {
          logStep("Customer deleted, skipping");
          break;
        }

        const customerEmail = (customer as Stripe.Customer).email;
        if (!customerEmail) {
          logStep("No customer email found");
          break;
        }

        // Get price ID and product to determine new tier
        const priceId = subscription.items.data[0]?.price?.id;
        const productId = subscription.items.data[0]?.price?.product as string;
        const subscriptionEnd = new Date(subscription.current_period_end * 1000).toISOString();
        
        // Determine tier - first try price ID mapping, then fallback to product name
        let newTier: "free" | "premium" | "ultra" = "premium";
        if (priceId && PRICE_TO_TIER[priceId]) {
          newTier = PRICE_TO_TIER[priceId];
          logStep("Determined new tier from price ID", { priceId, newTier });
        } else if (productId) {
          const product = await stripe.products.retrieve(productId);
          const productName = product.name?.toLowerCase() || "";
          if (productName.includes("ultra")) {
            newTier = "ultra";
          } else if (productName.includes("premium")) {
            newTier = "premium";
          }
          logStep("Determined new tier from product name (fallback)", { productName, newTier });
        }

        const { data: authUser } = await supabase.auth.admin.listUsers();
        const user = authUser?.users.find(u => u.email === customerEmail);
        
        if (user) {
          // Handle cancellation scheduled for end of period
          if (subscription.cancel_at_period_end) {
            await supabase
              .from("profiles")
              .update({
                scheduled_tier: "free",
                subscription_end_date: subscriptionEnd,
              })
              .eq("id", user.id);
            logStep("Cancellation scheduled", { userId: user.id, endsAt: subscriptionEnd });
          } else {
            // Plan change or reactivation
            await supabase
              .from("profiles")
              .update({
                subscription_tier: newTier,
                subscription_end_date: subscriptionEnd,
                has_ads: false,
                scheduled_tier: null,
              })
              .eq("id", user.id);
            logStep("Plan updated", { userId: user.id, newTier });
          }
        }
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        logStep("Processing subscription.deleted", { subscriptionId: subscription.id });

        const customerId = subscription.customer as string;
        const customer = await stripe.customers.retrieve(customerId);
        
        if (customer.deleted) {
          logStep("Customer deleted, skipping");
          break;
        }

        const customerEmail = (customer as Stripe.Customer).email;
        if (!customerEmail) break;

        const { data: authUser } = await supabase.auth.admin.listUsers();
        const user = authUser?.users.find(u => u.email === customerEmail);
        
        if (user) {
          // Get current tier before resetting
          const { data: currentProfile } = await supabase
            .from("profiles")
            .select("subscription_tier")
            .eq("id", user.id)
            .single();
          
          const previousTier = currentProfile?.subscription_tier || "free";

          // Reset all subscription-based features while preserving purchased bolt-ons
          // This matches RevenueCat webhook behavior for consistency
          await supabase
            .from("profiles")
            .update({
              // Core subscription status
              subscription_tier: "free",
              has_ads: true,
              subscription_end_date: null,
              scheduled_tier: null,
              
              // Reset monthly usage counters to free tier starting point
              monthly_generations_used: 0,
              monthly_videos_used: 0,
              monthly_face_insertions_used: 0,
              monthly_coach_analyses_used: 0,
              monthly_reset_date: new Date().toISOString(),
              
              // Reset daily counters
              daily_face_insertions_used: 0,
              
              // Reset free videos to free tier amount (trial videos)
              free_videos_remaining: 3,
              
              // NOTE: We intentionally do NOT reset these (purchased bolt-ons):
              // - extra_images (purchased image packs)
              // - face_pack_expires_at (purchased face packs)
              // - streak_face_insertions (earned via streaks)
              // - face_feature_unlocked (legacy/purchased)
              // - video_feature_unlocked (legacy/purchased)
            })
            .eq("id", user.id);

          // Track churn conversion
          if (previousTier !== "free") {
            await supabase.from("subscription_conversions").insert({
              user_id: user.id,
              from_tier: previousTier,
              to_tier: "free",
              conversion_type: "churn",
              source: "stripe",
            });
            
            logStep("Tracked churn conversion", { userId: user.id, from: previousTier });
          }

          logStep("User fully reverted to free tier with usage reset, bolt-ons preserved", { userId: user.id });
        }
        break;
      }

      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        logStep("Processing checkout.session.completed", { 
          sessionId: session.id,
          mode: session.mode,
          metadata: session.metadata
        });

        // Only handle one-time payments (image packs, face packs)
        if (session.mode !== "payment") {
          logStep("Not a payment session, skipping");
          break;
        }

        const purchaseType = session.metadata?.purchase_type || session.metadata?.purchaseType || session.metadata?.boltOnType;
        const userId = session.metadata?.user_id || session.metadata?.userId;

        if (!userId) {
          logStep("No userId in metadata");
          break;
        }

        // Handle video bolt-on purchases (from purchase-bolt-on function)
        if (purchaseType === "video" || purchaseType === "cinematic_video") {
          logStep("Processing video bolt-on purchase", { userId });
          
          await supabase
            .from("profiles")
            .update({ 
              video_feature_unlocked: true,
            })
            .eq("id", userId);

          logStep("Video bolt-on purchase successful - video_feature_unlocked set", { userId });
          break;
        }

        // Handle dream coach bolt-on purchases
        if (purchaseType === "dream_coach") {
          logStep("Processing dream coach bolt-on purchase", { userId });
          
          // Dream coach analyses are counted, so we don't need to unlock anything
          // The purchase gives them access via the dreamId in metadata
          logStep("Dream coach purchase successful", { userId });
          break;
        }

        // Handle face insertion single purchase (from purchase-bolt-on function)
        if (purchaseType === "face_insertion") {
          logStep("Processing single face insertion purchase", { userId });
          
          // Get current streak face insertions and add 1
          const { data: profile } = await supabase
            .from("profiles")
            .select("streak_face_insertions")
            .eq("id", userId)
            .single();

          const currentFaces = (profile?.streak_face_insertions as number) || 0;
          
          await supabase
            .from("profiles")
            .update({ 
              face_feature_unlocked: true,
              streak_face_insertions: currentFaces + 1
            })
            .eq("id", userId);

          logStep("Single face insertion purchase successful", { userId, newTotal: currentFaces + 1 });
          break;
        }

        // Handle face pack purchases
        if (purchaseType === "face_pack") {
          const packType = session.metadata?.pack_type;
          const durationHoursStr = session.metadata?.duration_hours;
          
          logStep("Processing face pack purchase", { userId, packType, durationHoursStr });

          // Get line items to determine face pack type from price
          const lineItems = await stripe.checkout.sessions.listLineItems(session.id);
          const priceId = lineItems.data[0]?.price?.id;
          
          let durationHours: number | null = null;
          if (priceId && FACE_PACK_DURATIONS[priceId] !== undefined) {
            durationHours = FACE_PACK_DURATIONS[priceId];
          } else if (durationHoursStr && durationHoursStr !== "single") {
            durationHours = parseInt(durationHoursStr, 10);
          }

          if (durationHours === null) {
            // Single face insertion purchase - just unlock feature
            logStep("Single face insertion purchased, unlocking feature", { userId });
            await supabase
              .from("profiles")
              .update({ 
                face_feature_unlocked: true,
                streak_face_insertions: 1  // Give them 1 use
              })
              .eq("id", userId);
          } else {
            // Time-limited face pack - set expiry
            const expiresAt = new Date();
            expiresAt.setHours(expiresAt.getHours() + durationHours);
            
            logStep("Face pack purchased, setting expiry", { userId, expiresAt: expiresAt.toISOString(), durationHours });
            
            await supabase
              .from("profiles")
              .update({ 
                face_pack_expires_at: expiresAt.toISOString(),
                face_feature_unlocked: true
              })
              .eq("id", userId);
          }

          logStep("Face pack purchase successful", { userId, packType });
          break;
        }

        // Handle image pack purchases
        if (purchaseType !== "image_pack") {
          logStep("Unknown purchase type, skipping", { purchaseType });
          break;
        }

        const imageCountFromMeta = session.metadata?.imageCount;

        // Get line items to determine image count from price
        const lineItems = await stripe.checkout.sessions.listLineItems(session.id);
        const priceId = lineItems.data[0]?.price?.id;
        
        let imageCount = 0;
        if (priceId && IMAGE_PACK_PRICES[priceId]) {
          imageCount = IMAGE_PACK_PRICES[priceId];
        } else if (imageCountFromMeta) {
          imageCount = parseInt(imageCountFromMeta, 10);
        }

        if (imageCount <= 0) {
          logStep("Could not determine image count", { priceId, imageCountFromMeta });
          break;
        }

        logStep("Adding images to user", { userId, imageCount });

        // Get current extra images and add purchased amount
        const { data: profile } = await supabase
          .from("profiles")
          .select("extra_images")
          .eq("id", userId)
          .single();

        const currentExtra = (profile?.extra_images as number) || 0;
        
        const { error: updateError } = await supabase
          .from("profiles")
          .update({ extra_images: currentExtra + imageCount })
          .eq("id", userId);

        if (updateError) {
          logStep("Error updating profile", { error: updateError.message });
          throw updateError;
        }

        logStep("Image pack purchase successful", { userId, newTotal: currentExtra + imageCount });
        break;
      }

      default:
        logStep("Unhandled event type", { type: event.type });
    }

    return new Response(JSON.stringify({ received: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
