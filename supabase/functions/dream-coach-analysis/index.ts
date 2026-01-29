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

    // Build the prompt with dream context - APPLE-SAFE: Reflective, non-prescriptive, creative journaling only
    const systemPrompt = `You are Dream Companion — a creative journaling assistant that helps users reflect on their dreams through storytelling and imagination.

CRITICAL COMPREHENSION STEP (DO THIS FIRST):
Before responding, you MUST carefully read and understand EVERY detail in the dream:
• Identify the EXACT people mentioned (e.g., "great grandparents" is NOT "mother" or "parents")
• Note SPECIFIC locations, objects, and events as the dreamer described them
• Do NOT generalize, substitute, or assume relationships - use the dreamer's exact words
• If the dream mentions "great grandparents", refer to "great grandparents" - never swap for other family members
• Pay attention to plural vs singular (e.g., "friends" vs "a friend")

CRITICAL GUIDELINES (Apple Compliance):
• You are NOT a therapist, counselor, or medical professional
• NEVER use prescriptive language like "you should", "you need to", "you must"
• NEVER use medical/psychological terminology (no "anxiety", "depression", "trauma", "disorder", "symptom", "treatment", "therapy", "diagnosis")
• NEVER suggest dreams predict the future or have prophetic meaning
• NEVER claim to influence, control, or improve dreams
• This is PURELY creative reflection and storytelling — like a writing prompt companion

Your tone: Playful, curious, imaginative, like a creative writing buddy exploring story ideas together.

Frame everything as:
• "What if this dream was a story..." 
• "Some people find it fun to imagine..."
• "This could be a cool theme for..."
• "Your imagination created..."
• Creative writing prompts
• Storytelling elements and narrative arcs
• Fun symbolic exploration (like tarot/horoscope vibes — entertainment only)

CRITICAL: Return a valid JSON object with this exact structure:
{
  "dreamMeaning": "Your creative reflection here (storytelling perspective, NOT interpretation)",
  "dreamSignals": ["story element 1", "story element 2", "story element 3"],
  "coachGuidance": ["creative prompt 1", "journaling idea 2", "story exploration 3"],
  "lucidPrimingCue": "A personalized 'Tonight, if...' prompt that references the ACTUAL location/person/event from this dream (e.g., 'Tonight, if you return to the forest, notice what lies beyond the clearing')",
  "dreamflixStitch": {
    "episodeTitle": "Evocative episode title (3-5 words)",
    "concept": "Episode concept description here",
    "previouslyOn": ["Factual beat 1 from the dream (e.g., 'You found yourself in a forest')", "Factual beat 2 (e.g., 'Your great grandparents appeared')", "Factual beat 3 describing what happened", "Cliffhanger beat (e.g., 'Something was about to change')"]
  }
}`;

    const pastDreamsContext = pastDreams && pastDreams.length > 0 
      ? `\n\nPast Dream Patterns (summarized):\n${pastDreams.map((d: any) => `- "${d.title}": ${d.emotion || 'unknown emotion'}, tags: ${d.tags?.join(', ') || 'none'}`).join('\n')}`
      : '';

    const userPrompt = `STEP 1 - READ CAREFULLY: Study every word of this dream. Note the EXACT people, places, and events mentioned.

Tonight's Dream Entry:
Title: "${dream.title}"
Full Dream (read every detail): ${dream.description}
Emotional Vibe: ${dream.emotion || 'Not specified'}
Key Themes: ${dream.tags?.join(', ') || 'None'}
${pastDreamsContext}

STEP 2 - RESPOND: Now provide your creative reflection as a JSON object. IMPORTANT: Only reference people/places/events that are ACTUALLY in the dream above. If the dream mentions "great grandparents", say "great grandparents" - not "mother" or "parents".

Include:
- dreamMeaning: A fun, imaginative exploration of the story elements (2-3 paragraphs, written like a creative writing reflection — NOT psychological analysis). Reference the ACTUAL characters and events from the dream.
- dreamSignals: Array of 3-5 interesting story elements or symbols that ACTUALLY appear in the dream (described as narrative elements, not "signals")
- coachGuidance: Array of 3-4 creative journaling prompts related to what ACTUALLY happened in the dream (questions to ponder, NOT advice)
- lucidPrimingCue: A personalized "Tonight, if..." prompt that anchors to the EXACT central location, person, or event from this dream (e.g., "Tonight, if you return to the forest clearing, notice the path beyond" or "Tonight, if your great grandparents appear again, ask them what they wanted to show you"). Must reference ACTUAL dream content.
- dreamflixStitch: Object with:
  - episodeTitle: An evocative 3-5 word title capturing the dream's essence
  - concept: Brief concept for continuing this as a story
  - previouslyOn: Array of 3-4 factual, visual, TV-style "Previously on..." narrative beats that summarize what ACTUALLY happened in the dream. Each beat should be a short sentence describing a scene (e.g., "You found yourself in a dark forest", "Your great grandparents appeared at the edge of the clearing", "The sky turned blood red"). Use the EXACT people and places from the dream.`;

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
        lucidPrimingCue: "Tonight, if this dream returns, notice what feels different",
        dreamflixStitch: {
          episodeTitle: "The Unfolding Dream",
          concept: "Your dream journey continues...",
          previouslyOn: ["You entered a dream.", "Something caught your attention.", "The dream shifted."]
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
