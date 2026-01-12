import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import Replicate from "https://esm.sh/replicate@0.25.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface Dream {
  id: string;
  title: string;
  description: string;
  tags: string[] | null;
  emotion: string | null;
  ai_image_url: string | null;
  created_at: string;
}

// Generate narrative script using Lovable AI
async function generateNarrativeScript(dreams: Dream[]): Promise<string> {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

  const dreamSummaries = dreams.map((d, i) => 
    `Dream ${i + 1}: "${d.title}" - ${d.description.slice(0, 200)}... Tags: ${d.tags?.join(", ") || "none"}`
  ).join("\n\n");

  const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${LOVABLE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash",
      messages: [
        {
          role: "system",
          content: `You are a cinematic movie trailer narrator with a deep, mysterious voice. Create a 25-35 word voiceover script (15-20 seconds when spoken) that weaves these dreams into one cohesive narrative.

Style: Dramatic and atmospheric, like a Netflix series trailer. Use evocative phrases. Build tension and mystery.

Rules: Output ONLY the raw narration text. No quotes, no stage directions, no commentary.`
        },
        {
          role: "user",
          content: `Create a cinematic narration for these dreams:\n\n${dreamSummaries}`
        }
      ],
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    console.error("Lovable AI error:", error);
    throw new Error("Failed to generate narrative");
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || "";
}

// Generate voiceover using OpenAI TTS
async function generateVoiceover(text: string): Promise<ArrayBuffer> {
  const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
  if (!OPENAI_API_KEY) throw new Error("OPENAI_API_KEY not configured");

  console.log("Generating voiceover for:", text);

  const response = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "tts-1",
      input: text,
      voice: "onyx", // Deep male voice
      response_format: "mp3",
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    console.error("OpenAI TTS error:", error);
    throw new Error("Failed to generate voiceover");
  }

  return await response.arrayBuffer();
}

// Generate video using Replicate minimax
async function generateVideo(imageUrl: string, prompt: string): Promise<string> {
  const REPLICATE_API_KEY = Deno.env.get("REPLICATE_API_KEY");
  if (!REPLICATE_API_KEY) throw new Error("REPLICATE_API_KEY not configured");

  console.log("Generating video with minimax/video-01");

  const replicate = new Replicate({ auth: REPLICATE_API_KEY });

  const output = await replicate.run(
    "minimax/video-01",
    {
      input: {
        prompt: prompt,
        first_frame_image: imageUrl,
      },
    }
  ) as string;

  console.log("Video generated:", output);
  return output;
}

// Download and store video to Supabase Storage
async function storeMedia(
  supabase: any,
  url: string,
  bucket: string,
  path: string
): Promise<string> {
  console.log(`Downloading from ${url}`);
  const response = await fetch(url);
  const blob = await response.blob();

  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, blob, { contentType: blob.type, upsert: true });

  if (error) {
    console.error("Storage upload error:", error);
    throw error;
  }

  const { data: publicUrl } = supabase.storage.from(bucket).getPublicUrl(path);
  return publicUrl.publicUrl;
}

async function storeAudio(
  supabase: any,
  audioBuffer: ArrayBuffer,
  path: string
): Promise<string> {
  const { error } = await supabase.storage
    .from("dream-videos")
    .upload(path, audioBuffer, { contentType: "audio/mpeg", upsert: true });

  if (error) {
    console.error("Audio storage error:", error);
    throw error;
  }

  const { data: publicUrl } = supabase.storage.from("dream-videos").getPublicUrl(path);
  return publicUrl.publicUrl;
}

// Find dreams from a specific week (UTC date-part based)
function filterDreamsFromWeek(dreams: Dream[], weekStartStr: string): Dream[] {
  // weekStartStr expected: YYYY-MM-DD
  const weekStart = weekStartStr.slice(0, 10);

  const weekStartDate = new Date(`${weekStart}T00:00:00.000Z`);
  const weekEndDate = new Date(weekStartDate);
  weekEndDate.setUTCDate(weekEndDate.getUTCDate() + 7);
  const weekEnd = weekEndDate.toISOString().slice(0, 10);

  return dreams.filter((dream) => {
    const dreamDay = dream.created_at.slice(0, 10);
    return dreamDay >= weekStart && dreamDay < weekEnd;
  });
}

// Find related dreams based on common tags/themes - for a specific week
function findRelatedDreams(
  dreams: Dream[],
  weekStartStr: string,
  minCount: number = 3,
  maxCount: number = 5
): Dream[] {
  // Filter to only include dreams from the specified week (UTC date-part)
  const weekDreams = filterDreamsFromWeek(dreams, weekStartStr);

  console.log(
    `Found ${weekDreams.length} dreams from week of ${weekStartStr.slice(0, 10)} out of ${dreams.length} total`
  );
  
  // If we don't have enough dreams from this specific week, we can't generate
  if (weekDreams.length < minCount) {
    console.log(`Not enough dreams from this week (${weekDreams.length}), need at least ${minCount}`);
    return [];
  }

  // Score dreams by tag overlap
  const tagCounts: Record<string, number> = {};
  weekDreams.forEach(dream => {
    dream.tags?.forEach(tag => {
      tagCounts[tag] = (tagCounts[tag] || 0) + 1;
    });
  });

  // Sort tags by frequency (recurring themes)
  const popularTags = Object.entries(tagCounts)
    .filter(([_, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([tag]) => tag);

  if (popularTags.length === 0) {
    // No recurring tags, just take dreams with images
    return weekDreams
      .filter(d => d.ai_image_url)
      .slice(0, maxCount);
  }

  // Score each dream by how many popular tags it has
  const scoredDreams = weekDreams.map(dream => {
    return {
      dream,
      score: dream.tags?.filter(t => popularTags.includes(t)).length || 0,
      hasImage: dream.ai_image_url ? 1 : 0,
    };
  });

  // Sort by score and image availability
  return scoredDreams
    .sort((a, b) => (b.score + b.hasImage) - (a.score + a.hasImage))
    .slice(0, maxCount)
    .map(s => s.dream);
}

// Process a single user's weekly recap
async function processUserRecap(
  supabase: any,
  userId: string,
  weekStart: string
): Promise<void> {
  console.log(`Processing recap for user ${userId}`);

  // Check if recap already exists for this week
  const { data: existingRecap } = await supabase
    .from("weekly_recaps")
    .select("id")
    .eq("user_id", userId)
    .eq("week_start", weekStart)
    .single();

  if (existingRecap) {
    console.log(`Recap already exists for user ${userId} week ${weekStart}`);
    return;
  }

  // Fetch user's dreams (all time for finding patterns)
  const { data: allDreams, error: dreamsError } = await supabase
    .from("dreams")
    .select("id, title, description, tags, emotion, ai_image_url, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (dreamsError) {
    console.error("Error fetching dreams:", dreamsError);
    return;
  }

  if (!allDreams || allDreams.length < 3) {
    console.log(`User ${userId} has fewer than 3 dreams total - skipping`);
    // Create a placeholder record so we don't retry
    await supabase.from("weekly_recaps").insert({
      user_id: userId,
      week_start: weekStart,
      status: "insufficient_dreams",
      dream_ids: [],
      narrative: "Not enough dreams to create a movie. Keep dreaming!",
    });
    return;
  }

  // Find related dreams from this specific week
  const selectedDreams = findRelatedDreams(allDreams as Dream[], weekStart, 3, 5);

  if (selectedDreams.length < 3) {
    console.log(`Could not find 3+ related dreams for user ${userId}`);
    await supabase.from("weekly_recaps").insert({
      user_id: userId,
      week_start: weekStart,
      status: "insufficient_dreams",
      dream_ids: [],
      narrative: "Not enough dreams to create a movie. Keep dreaming!",
    });
    return;
  }

  // Find a dream with an image to use as base
  const baseDream = selectedDreams.find(d => d.ai_image_url);
  if (!baseDream?.ai_image_url) {
    console.log(`No dreams with images for user ${userId}`);
    await supabase.from("weekly_recaps").insert({
      user_id: userId,
      week_start: weekStart,
      status: "no_images",
      dream_ids: selectedDreams.map(d => d.id),
      narrative: "Your dreams need images first. Generate some dream visuals!",
    });
    return;
  }

  // Create pending recap record
  const { data: recapRecord, error: insertError } = await supabase
    .from("weekly_recaps")
    .insert({
      user_id: userId,
      week_start: weekStart,
      status: "processing",
      dream_ids: selectedDreams.map(d => d.id),
    })
    .select()
    .single();

  if (insertError || !recapRecord) {
    console.error("Error creating recap record:", insertError);
    return;
  }

  try {
    // 1. Generate narrative script
    console.log("Generating narrative...");
    const narrative = await generateNarrativeScript(selectedDreams);
    console.log("Narrative:", narrative);

    // 2. Generate voiceover
    console.log("Generating voiceover...");
    const audioBuffer = await generateVoiceover(narrative);
    const audioPath = `recaps/${userId}/${recapRecord.id}.mp3`;
    const audioUrl = await storeAudio(supabase, audioBuffer, audioPath);

    // 3. Generate video
    console.log("Generating video...");
    const videoPrompt = `Cinematic dream sequence: ${selectedDreams.map(d => d.title).join(", ")}. Ethereal, mysterious, flowing transitions, dreamlike atmosphere.`;
    const tempVideoUrl = await generateVideo(baseDream.ai_image_url, videoPrompt);

    // 4. Store video
    const videoPath = `recaps/${userId}/${recapRecord.id}.mp4`;
    const videoUrl = await storeMedia(supabase, tempVideoUrl, "dream-videos", videoPath);

    // 5. Update recap record
    await supabase
      .from("weekly_recaps")
      .update({
        video_url: videoUrl,
        audio_url: audioUrl,
        narrative: narrative,
        status: "completed",
      })
      .eq("id", recapRecord.id);

    console.log(`Recap completed for user ${userId}`);
  } catch (error) {
    console.error(`Error generating recap for user ${userId}:`, error);
    await supabase
      .from("weekly_recaps")
      .update({
        status: "failed",
        narrative: `Generation failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      })
      .eq("id", recapRecord.id);
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Parse request body
    const body = await req.json().catch(() => ({}));
    const { userId, weekStart: requestedWeekStart, cronSecret } = body;
    
    // Security: Require authentication or cron secret for batch mode
    // Single user requests (userId provided) require valid auth token
    // Batch mode (no userId) requires cron secret for scheduled jobs
    const authHeader = req.headers.get("Authorization");
    
    if (userId) {
      // For single-user mode, verify the user is authenticated and requesting their own recap
      if (!authHeader?.startsWith("Bearer ")) {
        return new Response(
          JSON.stringify({ error: "Authentication required" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      // Verify the token and check if user is requesting their own data
      const token = authHeader.replace("Bearer ", "");
      const userSupabase = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: authHeader } },
        auth: { persistSession: false },
      });

      // In Deno/Edge there is no session storage, so pass the JWT explicitly
      const { data: userData, error: userError } = await userSupabase.auth.getUser(token);

      if (userError || !userData?.user) {
        console.error("Auth error:", userError?.message || userError);
        return new Response(
          JSON.stringify({ error: "Invalid authentication" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const authenticatedUserId = userData.user.id;
      
      // Users can only generate recaps for themselves
      if (userId !== authenticatedUserId) {
        return new Response(
          JSON.stringify({ error: "Unauthorized: Cannot generate recap for another user" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    } else {
      // For batch mode (scheduled cron jobs), require cron secret
      const expectedCronSecret = Deno.env.get("CRON_SECRET");
      if (!expectedCronSecret || cronSecret !== expectedCronSecret) {
        console.log("Batch mode requires valid CRON_SECRET");
        return new Response(
          JSON.stringify({ error: "Unauthorized: Invalid or missing cron secret for batch mode" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Calculate week start - use provided weekStart or default to current week (Monday)
    let weekStartStr: string;
    if (requestedWeekStart) {
      // Use the provided week start date (normalize to YYYY-MM-DD)
      weekStartStr = String(requestedWeekStart).slice(0, 10);
      console.log(`Using requested week start: ${weekStartStr}`);
    } else {
      // Default to current week
      const today = new Date();
      const dayOfWeek = today.getDay();
      const daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
      const weekStart = new Date(today);
      weekStart.setDate(today.getDate() - daysToMonday);
      weekStartStr = weekStart.toISOString().split("T")[0];
    }

    console.log(`Generating weekly recaps for week starting ${weekStartStr}`);

    if (userId) {
      // Single user mode (for testing or manual trigger)
      await processUserRecap(supabase, userId, weekStartStr);
      return new Response(
        JSON.stringify({ success: true, message: "Recap generation started", weekStart: weekStartStr }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get all Ultra tier users for batch mode
    const { data: ultraUsers, error: usersError } = await supabase
      .from("profiles")
      .select("id")
      .eq("subscription_tier", "ultra");

    if (usersError) {
      console.error("Error fetching ultra users:", usersError);
      throw usersError;
    }

    console.log(`Found ${ultraUsers?.length || 0} Ultra users`);

    // Batch mode for all Ultra users
    const results: Array<{ userId: string; status: string; error?: string }> = [];
    for (const user of ultraUsers || []) {
      try {
        await processUserRecap(supabase, user.id, weekStartStr);
        results.push({ userId: user.id, status: "processed" });
      } catch (error) {
        console.error(`Failed for user ${user.id}:`, error);
        results.push({ userId: user.id, status: "failed", error: String(error) });
      }
    }

    return new Response(
      JSON.stringify({ success: true, processed: results.length, results }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in generate-weekly-recap:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
