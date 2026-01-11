import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

// Declare EdgeRuntime for Supabase Edge Functions
declare const EdgeRuntime: {
  waitUntil: (promise: Promise<unknown>) => void;
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: Record<string, unknown>) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : "";
  console.log(`[BACKGROUND-DREAM] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  try {
    logStep("Function started");

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header");

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData.user) throw new Error("Authentication failed");

    const userId = userData.user.id;
    logStep("User authenticated", { userId });

    const body = await req.json();
    const { pendingDreamId, dreamText, emotion, tags, style, faceData, hasPaidFace } = body;

    if (!pendingDreamId) throw new Error("Missing pendingDreamId");
    logStep("Processing pending dream", { pendingDreamId });

    // Use EdgeRuntime.waitUntil to process in background
    const backgroundTask = async () => {
      try {
        logStep("Background task started");

        // Call the main generate-dream-image function
        const response = await fetch(`${supabaseUrl}/functions/v1/generate-dream-image`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`,
            "apikey": Deno.env.get("SUPABASE_ANON_KEY") || "",
          },
          body: JSON.stringify({
            dreamText,
            emotion,
            tags,
            style,
            faceData,
            hasPaidFace,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData?.error || `Generation failed with status ${response.status}`);
        }

        const data = await response.json();
        logStep("Image generation complete", { dreamId: data.dreamId });

        // Update the pending dream with success
        await supabase
          .from("pending_dreams")
          .update({
            status: "completed",
            dream_id: data.dreamId,
          })
          .eq("id", pendingDreamId)
          .eq("user_id", userId);

        logStep("Pending dream marked as completed");
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        logStep("Background task failed", { error: errorMessage });

        // Update the pending dream with failure
        await supabase
          .from("pending_dreams")
          .update({
            status: "failed",
            error_message: errorMessage,
          })
          .eq("id", pendingDreamId)
          .eq("user_id", userId);
      }
    };

    // Start background processing
    EdgeRuntime.waitUntil(backgroundTask());

    logStep("Background task queued, returning immediately");

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "Dream is being generated in the background",
        pendingDreamId 
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: errorMessage });
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
    );
  }
});
