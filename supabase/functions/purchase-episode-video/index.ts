import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Video price IDs per tier - must match src/lib/pricing.ts
const VIDEO_PRICES = {
  free: "price_1Sa1s4ApqtTDRZX8cgrREyc1",    // £2.49
  premium: "price_1Sa1sVApqtTDRZX8xbMARbxZ", // £1.99
  ultra: "price_1Sa1tFApqtTDRZX87mTLRNLz",   // £0.99
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? ""
  );

  try {
    console.log("[PURCHASE-EPISODE] Starting video purchase flow");

    const authHeader = req.headers.get("Authorization")!;
    const token = authHeader.replace("Bearer ", "");
    const { data } = await supabaseClient.auth.getUser(token);
    const user = data.user;
    if (!user?.email) throw new Error("User not authenticated or email not available");

    const { dreamIds, duration, subscriptionTier } = await req.json();
    
    if (!dreamIds || dreamIds.length === 0) {
      throw new Error("At least one dream ID is required");
    }

    console.log("[PURCHASE-EPISODE] User:", user.id, "Tier:", subscriptionTier, "Dreams:", dreamIds.length);

    // Get the correct price based on subscription tier
    const priceId = VIDEO_PRICES[subscriptionTier as keyof typeof VIDEO_PRICES] || VIDEO_PRICES.free;

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", { 
      apiVersion: "2025-08-27.basil" 
    });

    // Check if customer exists
    const customers = await stripe.customers.list({ email: user.email, limit: 1 });
    let customerId;
    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
    }

    // Create checkout session
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      customer_email: customerId ? undefined : user.email,
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${req.headers.get("origin")}/dreamflix?purchase_success=true&dream_ids=${dreamIds.join(",")}`,
      cancel_url: `${req.headers.get("origin")}/dreamflix?purchase_canceled=true`,
      metadata: {
        userId: user.id,
        dreamIds: JSON.stringify(dreamIds),
        duration: duration.toString(),
        type: "episode_video",
      },
    });

    console.log("[PURCHASE-EPISODE] Checkout session created:", session.id);

    return new Response(JSON.stringify({ url: session.url, sessionId: session.id }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("[PURCHASE-EPISODE] Error:", errorMessage);
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
