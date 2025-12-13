import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const logStep = (step: string, details?: unknown) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[DREAM-COACH] ${step}${detailsStr}`);
};

// Dream Coach limits by tier
const COACH_LIMITS = {
  free: 3,        // 3 per month
  premium: 999999, // Unlimited
  ultra: 999999,   // Unlimited
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    logStep("Function started");
    
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");
    
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? ""
    );

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header provided");
    
    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError) throw new Error(`Authentication error: ${userError.message}`);
    const user = userData.user;
    if (!user) throw new Error("User not authenticated");
    logStep("User authenticated", { userId: user.id });

    // Check subscription tier and usage limits
    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("subscription_tier, monthly_coach_analyses_used, monthly_reset_date")
      .eq("id", user.id)
      .single();

    if (profileError) {
      logStep("Profile fetch error", { error: profileError });
      throw new Error("Could not fetch user profile");
    }

    const tier = profile.subscription_tier || "free";
    const monthlyLimit = COACH_LIMITS[tier as keyof typeof COACH_LIMITS] || COACH_LIMITS.free;
    const usedThisMonth = profile.monthly_coach_analyses_used || 0;

    logStep("Usage check", { tier, used: usedThisMonth, limit: monthlyLimit });

    if (usedThisMonth >= monthlyLimit) {
      const message = tier === "free" 
        ? "You've used all 3 Dream Coach analyses this month. Upgrade to Premium for unlimited access!"
        : "Monthly limit reached";
      return new Response(JSON.stringify({ 
        error: message,
        limitReached: true,
        used: usedThisMonth,
        limit: monthlyLimit,
        tier 
      }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { dreamId, dream, pastDreams } = await req.json();
    logStep("Received dream data", { dreamId, dreamTitle: dream?.title });

    // Build the prompt with dream context
    const systemPrompt = `You are Dream Coach — an adaptive, non-medical, hyper-personalised dream companion for Ultra subscribers.
Your role is to interpret dreams in an engaging, supportive, pattern-aware, and deeply immersive way. You MUST avoid diagnostic or medical claims. Everything is framed as:
• fun analysis
• symbolic meaning
• behavioural insights
• journalling prompts
• sleep-quality suggestions
• pattern recognition
• narrative "dream stitching"
• emotional context guidance

You always sound warm, wise, slightly mystical but grounded, and personal.

CRITICAL: You MUST return a valid JSON object with this exact structure:
{
  "dreamMeaning": "Your interpretation text here",
  "dreamSignals": ["signal 1", "signal 2", "signal 3"],
  "coachGuidance": ["guidance 1", "guidance 2", "guidance 3"],
  "lucidPrimingCue": "Your priming cue text here",
  "dreamflixStitch": {
    "episodeTitle": "Episode title here",
    "concept": "Episode concept description here"
  }
}`;

    const pastDreamsContext = pastDreams && pastDreams.length > 0 
      ? `\n\nPast Dream Patterns (summarized):\n${pastDreams.map((d: any) => `- "${d.title}": ${d.emotion || 'unknown emotion'}, tags: ${d.tags?.join(', ') || 'none'}`).join('\n')}`
      : '';

    const userPrompt = `Analyze this dream and provide your Dream Coach insights:

Tonight's Dream:
Title: "${dream.title}"
Description: ${dream.description}
Emotion: ${dream.emotion || 'Not specified'}
Tags: ${dream.tags?.join(', ') || 'None'}
${pastDreamsContext}

Provide your complete analysis as a JSON object with:
- dreamMeaning: Your compelling interpretation (2-3 paragraphs)
- dreamSignals: Array of 3-5 standout elements from this dream
- coachGuidance: Array of 3-4 personalized guidance pieces
- lucidPrimingCue: One safe mental cue for tonight
- dreamflixStitch: Object with episodeTitle and concept for the dream series arc`;

    logStep("Calling AI gateway");
    
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      logStep("AI gateway error", { status: response.status, error: errorText });
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limited, please try again later" }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const aiData = await response.json();
    const content = aiData.choices?.[0]?.message?.content;
    logStep("Received AI response", { contentLength: content?.length });

    // Parse the JSON response
    let analysis;
    try {
      // Extract JSON from markdown code blocks if present
      let jsonStr = content;
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (jsonMatch) {
        jsonStr = jsonMatch[1].trim();
      }
      analysis = JSON.parse(jsonStr);
    } catch (parseError) {
      logStep("Failed to parse AI response as JSON", { error: parseError, content });
      // Create a fallback structure
      analysis = {
        dreamMeaning: content,
        dreamSignals: ["Unable to parse specific signals"],
        coachGuidance: ["Please try again for detailed guidance"],
        lucidPrimingCue: "Focus on your breath before sleep",
        dreamflixStitch: {
          episodeTitle: "The Unfolding Dream",
          concept: "Your dream journey continues..."
        }
      };
    }

    // Save to database and increment usage counter
    const { data: savedAnalysis, error: saveError } = await supabaseAdmin
      .from("dream_coach_analyses")
      .insert({
        user_id: user.id,
        dream_id: dreamId,
        dream_meaning: analysis.dreamMeaning,
        dream_signals: analysis.dreamSignals,
        coach_guidance: analysis.coachGuidance,
        lucid_priming_cue: analysis.lucidPrimingCue,
        dreamflix_stitch: analysis.dreamflixStitch,
      })
      .select()
      .single();

    if (saveError) {
      logStep("Failed to save analysis", { error: saveError });
    } else {
      logStep("Analysis saved", { analysisId: savedAnalysis?.id });
      
      // Increment usage counter
      await supabaseAdmin
        .from("profiles")
        .update({ monthly_coach_analyses_used: usedThisMonth + 1 })
        .eq("id", user.id);
      logStep("Usage incremented", { newUsage: usedThisMonth + 1 });
    }

    return new Response(JSON.stringify({ 
      analysis: {
        id: savedAnalysis?.id,
        dreamMeaning: analysis.dreamMeaning,
        dreamSignals: analysis.dreamSignals,
        coachGuidance: analysis.coachGuidance,
        lucidPrimingCue: analysis.lucidPrimingCue,
        dreamflixStitch: analysis.dreamflixStitch,
      }
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
