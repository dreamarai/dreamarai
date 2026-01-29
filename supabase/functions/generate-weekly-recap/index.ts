import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import Replicate from "https://esm.sh/replicate@0.25.2";

// Declare EdgeRuntime for Supabase edge environment
declare const EdgeRuntime: { waitUntil: (promise: Promise<unknown>) => void } | undefined;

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

  // Pass full dream descriptions to avoid AI misunderstanding truncated content
  const dreamSummaries = dreams.map((d, i) => 
    `Dream ${i + 1}: "${d.title}" - ${d.description.slice(0, 500)}${d.description.length > 500 ? '...' : ''} Tags: ${d.tags?.join(", ") || "none"}, Emotion: ${d.emotion || "unknown"}`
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

CRITICAL: Before writing, carefully read each dream and note the EXACT people mentioned. If a dream mentions "great grandparents", use "great grandparents" - never substitute "mother" or "parents". Stay true to the actual dream content.

Style: Dramatic and atmospheric, like a Netflix series trailer. Use evocative phrases. Build tension and mystery.

Rules: Output ONLY the raw narration text. No quotes, no stage directions, no commentary. Reference the ACTUAL characters and events from the dreams.`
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

// Generate video using Replicate minimax with timeout and retry
async function generateVideo(imageUrl: string, prompt: string, retries = 2): Promise<string> {
  const REPLICATE_API_KEY = Deno.env.get("REPLICATE_API_KEY");
  if (!REPLICATE_API_KEY) throw new Error("REPLICATE_API_KEY not configured");

  console.log("Generating video with minimax/video-01");

  const replicate = new Replicate({ auth: REPLICATE_API_KEY });

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      console.log(`Video generation attempt ${attempt}/${retries}`);
      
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
    } catch (error) {
      console.error(`Video generation attempt ${attempt} failed:`, error);
      if (attempt === retries) {
        throw error;
      }
      // Wait 5 seconds before retry
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }

  throw new Error("Video generation failed after all retries");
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

// Process a single user's weekly recap - runs as background task
async function processUserRecap(
  supabase: any,
  userId: string,
  weekStart: string
): Promise<{ status: string; message: string }> {
  console.log(`Processing recap for user ${userId}`);

  // Check if recap already exists for this week
  const { data: existingRecap } = await supabase
    .from("weekly_recaps")
    .select("id, status")
    .eq("user_id", userId)
    .eq("week_start", weekStart)
    .single();

  if (existingRecap) {
    // If it's already processing or completed, don't restart
    if (existingRecap.status === "processing") {
      console.log(`Recap already processing for user ${userId} week ${weekStart}`);
      return { status: "processing", message: "Recap generation already in progress" };
    }
    if (existingRecap.status === "completed") {
      console.log(`Recap already exists for user ${userId} week ${weekStart}`);
      return { status: "exists", message: "Recap already generated" };
    }
    // If failed, delete and retry
    if (existingRecap.status === "failed") {
      await supabase.from("weekly_recaps").delete().eq("id", existingRecap.id);
      console.log(`Deleted failed recap to retry for user ${userId}`);
    }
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
    return { status: "error", message: "Failed to fetch dreams" };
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
    return { status: "insufficient_dreams", message: "Not enough dreams" };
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
    return { status: "insufficient_dreams", message: "Not enough dreams this week" };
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
    return { status: "no_images", message: "No dream images available" };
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
    return { status: "error", message: "Failed to create recap record" };
  }

  // Run the heavy video generation work
  try {
    // 1. Generate narrative script (fast - ~2 seconds)
    console.log("Generating narrative...");
    const narrative = await generateNarrativeScript(selectedDreams);
    console.log("Narrative:", narrative);

    // 2. Generate voiceover (fast - ~3 seconds)
    console.log("Generating voiceover...");
    const audioBuffer = await generateVoiceover(narrative);
    const audioPath = `recaps/${userId}/${recapRecord.id}.mp3`;
    const audioUrl = await storeAudio(supabase, audioBuffer, audioPath);

    // Update with audio first so user can see progress
    await supabase
      .from("weekly_recaps")
      .update({
        audio_url: audioUrl,
        narrative: narrative,
      })
      .eq("id", recapRecord.id);

    // 3. Generate video (slow - ~2 minutes, with retries)
    console.log("Generating video...");
    const videoPrompt = `Cinematic dream sequence: ${selectedDreams.map(d => d.title).join(", ")}. Ethereal, mysterious, flowing transitions, dreamlike atmosphere.`;
    const tempVideoUrl = await generateVideo(baseDream.ai_image_url, videoPrompt);

    // 4. Store video
    const videoPath = `recaps/${userId}/${recapRecord.id}.mp4`;
    const videoUrl = await storeMedia(supabase, tempVideoUrl, "dream-videos", videoPath);

    // 5. Update recap record as completed
    await supabase
      .from("weekly_recaps")
      .update({
        video_url: videoUrl,
        status: "completed",
      })
      .eq("id", recapRecord.id);

    console.log(`Recap completed for user ${userId}`);
    return { status: "completed", message: "Recap generated successfully" };
  } catch (error) {
    console.error(`Error generating recap for user ${userId}:`, error);
    await supabase
      .from("weekly_recaps")
      .update({
        status: "failed",
        narrative: `Generation failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      })
      .eq("id", recapRecord.id);
    return { status: "failed", message: error instanceof Error ? error.message : "Unknown error" };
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
    const { userId, weekStart: requestedWeekStart, cronSecret, background } = body;
    
    // Security: Require authentication or cron secret for batch mode
    const authHeader = req.headers.get("Authorization");
    
    if (userId) {
      // For single-user mode, verify the user is authenticated
      if (!authHeader?.startsWith("Bearer ")) {
        return new Response(
          JSON.stringify({ error: "Authentication required" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      const token = authHeader.replace("Bearer ", "");
      const userSupabase = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: authHeader } },
        auth: { persistSession: false },
      });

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

    // Calculate week start - use provided weekStart or default to PREVIOUS week (for Monday morning generation)
    let weekStartStr: string;
    if (requestedWeekStart) {
      weekStartStr = String(requestedWeekStart).slice(0, 10);
      console.log(`Using requested week start: ${weekStartStr}`);
    } else {
      // For cron job running Monday at midnight, generate recap for the PREVIOUS week
      const today = new Date();
      const dayOfWeek = today.getDay();
      // Go back to last Monday (7 days ago if it's Monday)
      const daysToLastMonday = dayOfWeek === 0 ? 13 : dayOfWeek + 6;
      const lastWeekStart = new Date(today);
      lastWeekStart.setDate(today.getDate() - daysToLastMonday);
      weekStartStr = lastWeekStart.toISOString().split("T")[0];
    }

    console.log(`Generating weekly recaps for week starting ${weekStartStr}`);

    if (userId) {
      // Single user mode - use background task for faster response
      if (background !== false) {
        // Start processing in background and return immediately
        const backgroundTask = processUserRecap(supabase, userId, weekStartStr);
        
        // Use EdgeRuntime.waitUntil if available (Supabase Edge Runtime)
        if (typeof EdgeRuntime !== "undefined" && EdgeRuntime.waitUntil) {
          EdgeRuntime.waitUntil(backgroundTask);
          return new Response(
            JSON.stringify({ 
              success: true, 
              message: "Recap generation started in background", 
              weekStart: weekStartStr,
              status: "processing"
            }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }
      
      // Fallback: wait for completion (for environments without waitUntil)
      const result = await processUserRecap(supabase, userId, weekStartStr);
      return new Response(
        JSON.stringify({ success: true, ...result, weekStart: weekStartStr }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Batch mode for all Ultra users
    const { data: ultraUsers, error: usersError } = await supabase
      .from("profiles")
      .select("id")
      .eq("subscription_tier", "ultra");

    if (usersError) {
      console.error("Error fetching ultra users:", usersError);
      throw usersError;
    }

    console.log(`Found ${ultraUsers?.length || 0} Ultra users`);

    // Process all users in background
    const processAllUsers = async () => {
      const results: Array<{ userId: string; status: string; error?: string }> = [];
      for (const user of ultraUsers || []) {
        try {
          const result = await processUserRecap(supabase, user.id, weekStartStr);
          results.push({ userId: user.id, status: result.status });
        } catch (error) {
          console.error(`Failed for user ${user.id}:`, error);
          results.push({ userId: user.id, status: "failed", error: String(error) });
        }
      }
      console.log(`Batch processing complete. Results:`, results);
    };

    // Use background processing for batch mode too
    if (typeof EdgeRuntime !== "undefined" && EdgeRuntime.waitUntil) {
      EdgeRuntime.waitUntil(processAllUsers());
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: `Started processing ${ultraUsers?.length || 0} users in background`,
          weekStart: weekStartStr 
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fallback synchronous processing
    await processAllUsers();
    return new Response(
      JSON.stringify({ success: true, processed: ultraUsers?.length || 0, weekStart: weekStartStr }),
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

// Handle shutdown gracefully
addEventListener("beforeunload", (ev: any) => {
  console.log("Function shutdown due to:", ev.detail?.reason);
});
