import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    const authHeader = req.headers.get("Authorization")!;
    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    
    if (userError || !userData.user?.email) {
      throw new Error("User not authenticated");
    }
    
    const user = userData.user;
    const body = await req.json();
    const { priceId, dreamId, boltOnType } = body;
    
    console.log("Processing bolt-on purchase:", { priceId, dreamId, boltOnType, userId: user.id, rawBody: JSON.stringify(body) });

    // Validate priceId is provided
    if (!priceId || typeof priceId !== 'string' || priceId.trim() === '') {
      throw new Error(`Invalid or missing priceId: received "${priceId}" for boltOnType "${boltOnType}"`);
    }

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    // Check if customer exists
    const customers = await stripe.customers.list({ email: user.email, limit: 1 });
    let customerId;
    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
    }

    // Determine success URL based on bolt-on type
    const origin = req.headers.get("origin") || "https://dreamarAI.com";
    let successUrl: string;
    let cancelUrl: string;
    
    if (boltOnType === "extra_dream") {
      // For extra dream purchases, redirect to journal to create a new dream
      successUrl = `${origin}/journal?extra_dream_purchased=true`;
      cancelUrl = `${origin}/subscriptions`;
    } else if (boltOnType === "face_insertion") {
      // For face insertion purchases, redirect back to journal with face_paid flag
      successUrl = `${origin}/journal?face_paid=true`;
      cancelUrl = `${origin}/journal`;
    } else if (boltOnType === "dream_coach") {
      // For dream coach purchases, redirect to coach page with the dream
      successUrl = `${origin}/dream-coach?dream_id=${dreamId}&coach_purchased=true`;
      cancelUrl = dreamId ? `${origin}/dream/${dreamId}` : `${origin}/dream-coach`;
    } else if (dreamId && dreamId !== "pending") {
      successUrl = `${origin}/dream/${dreamId}?bolt_on_success=${boltOnType}`;
      cancelUrl = `${origin}/dream/${dreamId}`;
    } else {
      successUrl = `${origin}/subscriptions?bolt_on_success=${boltOnType}`;
      cancelUrl = `${origin}/subscriptions`;
    }

    // Create checkout session for one-time payment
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
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: {
        userId: user.id,
        dreamId: dreamId || "",
        boltOnType: boltOnType,
      },
    });

    // If it's an extra dream purchase, immediately increment the user's limit
    // (The actual credit is given on successful payment redirect)
    if (boltOnType === "extra_dream") {
      console.log("Extra dream purchase initiated for user:", user.id);
    }

    console.log("Checkout session created:", session.id);

    return new Response(JSON.stringify({ url: session.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("Bolt-on purchase error:", errorMessage);
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
