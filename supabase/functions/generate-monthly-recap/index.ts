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

// Analyze thematic connections between dreams
function analyzeThematicConnections(dreams: Dream[]): {
  recurringCharacters: string[];
  recurringLocations: string[];
  recurringThemes: string[];
  emotionalArc: string[];
  connectionScore: Map<string, number>;
} {
  const characterPatterns = /\b(mother|father|mom|dad|brother|sister|friend|stranger|child|woman|man|grandmother|grandfather|grandma|grandpa|wife|husband|partner|boss|teacher|doctor)\b/gi;
  const locationPatterns = /\b(house|home|school|work|office|forest|ocean|beach|city|mountain|road|street|building|room|garden|hospital|church|car|plane|train)\b/gi;
  const themePatterns = /\b(flying|falling|chasing|running|lost|searching|hiding|fighting|dying|water|fire|darkness|light|door|stairs|mirror|phone|money|animal|death|birth|wedding|exam|naked|teeth|trapped)\b/gi;

  const characters: Record<string, number> = {};
  const locations: Record<string, number> = {};
  const themes: Record<string, number> = {};
  const emotionalArc: string[] = [];
  const connectionScore = new Map<string, number>();

  dreams.forEach((dream, idx) => {
    const text = `${dream.title} ${dream.description}`.toLowerCase();
    
    // Extract recurring elements
    const foundChars = text.match(characterPatterns) || [];
    foundChars.forEach(c => { characters[c.toLowerCase()] = (characters[c.toLowerCase()] || 0) + 1; });
    
    const foundLocs = text.match(locationPatterns) || [];
    foundLocs.forEach(l => { locations[l.toLowerCase()] = (locations[l.toLowerCase()] || 0) + 1; });
    
    const foundThemes = text.match(themePatterns) || [];
    foundThemes.forEach(t => { themes[t.toLowerCase()] = (themes[t.toLowerCase()] || 0) + 1; });

    // Track emotional journey
    if (dream.emotion) emotionalArc.push(dream.emotion);

    // Calculate connection scores based on tag overlap
    dream.tags?.forEach(tag => {
      connectionScore.set(dream.id, (connectionScore.get(dream.id) || 0) + 
        dreams.filter(d => d.id !== dream.id && d.tags?.includes(tag)).length);
    });
  });

  return {
    recurringCharacters: Object.entries(characters).filter(([_, count]) => count >= 2).map(([char]) => char),
    recurringLocations: Object.entries(locations).filter(([_, count]) => count >= 2).map(([loc]) => loc),
    recurringThemes: Object.entries(themes).filter(([_, count]) => count >= 2).map(([theme]) => theme),
    emotionalArc,
    connectionScore,
  };
}

// Generate narrative script using Lovable AI for a cinematic 30-second monthly recap
async function generateNarrativeScript(dreams: Dream[], thematicAnalysis: ReturnType<typeof analyzeThematicConnections>): Promise<string> {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

  // Build rich dream summaries with full context
  const dreamSummaries = dreams.map((d, i) => 
    `Dream ${i + 1} (${new Date(d.created_at).toLocaleDateString()}): "${d.title}"
Description: ${d.description}
Tags: ${d.tags?.join(", ") || "none"}
Emotion: ${d.emotion || "unknown"}`
  ).join("\n\n---\n\n");

  // Build thematic context
  const thematicContext = `
RECURRING ELEMENTS ACROSS THIS MONTH'S DREAMS:
- Characters appearing multiple times: ${thematicAnalysis.recurringCharacters.join(", ") || "none identified"}
- Locations appearing multiple times: ${thematicAnalysis.recurringLocations.join(", ") || "none identified"}
- Themes appearing multiple times: ${thematicAnalysis.recurringThemes.join(", ") || "none identified"}
- Emotional journey through the month: ${thematicAnalysis.emotionalArc.join(" → ") || "varied"}
`;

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
          content: `You are an award-winning film trailer narrator creating a 30-second cinematic monthly dream retrospective. Your voice is that of a master storyteller—think Christopher Nolan's Inception meets A24's dreamlike artistry.

CRITICAL COMPREHENSION STEP:
Before writing, you MUST carefully analyze:
1. WHO appears across multiple dreams (same people, archetypes, relationships)
2. WHERE the dreams take place (recurring locations, evolving settings)
3. WHAT themes connect them (symbols, actions, fears, desires)
4. HOW the emotional journey unfolds across the month

YOUR TASK:
Create a 70-90 word voiceover that weaves ${dreams.length} dreams into ONE cohesive cinematic narrative. This is NOT a summary—it's a TRAILER that builds tension, mystery, and emotional resonance.

CINEMATIC TECHNIQUES TO USE:
- Open with a hook that references a recurring element
- Build through the month's emotional arc
- Connect disparate dreams through thematic threads
- Use present tense for immediacy
- Include 1-2 callback phrases that link dreams ("The door appears again...", "She returns...")
- End with a powerful, resonant closing line

STYLE REFERENCE:
"In a world where memories blur with meaning... the same faces return, night after night. A house that shifts. A chase that never ends. This month, your dreams spoke in patterns—and the message is finally clear."

ABSOLUTE RULES:
- Output ONLY the raw narration text
- NO quotes, stage directions, or meta-commentary
- NEVER say "your dreams" more than once—be immersive
- Reference SPECIFIC details from the dreams to prove deep understanding
- The narration must feel like it could play over a cinematic montage`
        },
        {
          role: "user",
          content: `Create a cinematic 30-second trailer narration that deeply connects these ${dreams.length} dreams through their recurring elements and emotional journey.

${thematicContext}

FULL DREAM CONTENT:
${dreamSummaries}`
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

// Generate a single video clip using Replicate
async function generateVideoClip(imageUrl: string, prompt: string, retries = 2): Promise<string> {
  const REPLICATE_API_KEY = Deno.env.get("REPLICATE_API_KEY");
  if (!REPLICATE_API_KEY) throw new Error("REPLICATE_API_KEY not configured");

  console.log("Generating video clip with kwaivgi/kling-v2.1");

  const replicate = new Replicate({ auth: REPLICATE_API_KEY });

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      console.log(`Video generation attempt ${attempt}/${retries}`);
      
      // Use Kling 2.1 for 10-second high-quality clips that we'll stitch together
      const output = await replicate.run(
        "kwaivgi/kling-v2.1",
        {
          input: {
            prompt: prompt,
            start_image: imageUrl,
            duration: 10, // 10 seconds per clip, 3 clips = 30 seconds
            aspect_ratio: "16:9",
          },
        }
      ) as string;

      console.log("Video clip generated:", output);
      return output;
    } catch (error) {
      console.error(`Video generation attempt ${attempt} failed:`, error);
      if (attempt === retries) {
        // Fallback to minimax for cost efficiency
        console.log("Falling back to minimax/video-01");
        try {
          const output = await replicate.run(
            "minimax/video-01",
            {
              input: {
                prompt: prompt,
                first_frame_image: imageUrl,
              },
            }
          ) as string;
          return output;
        } catch (fallbackError) {
          console.error("Minimax fallback also failed:", fallbackError);
          throw fallbackError;
        }
      }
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

// Find dreams from the previous month
function filterDreamsFromMonth(dreams: Dream[], monthStartStr: string): Dream[] {
  // monthStartStr expected: YYYY-MM-DD (first of month)
  const monthStart = monthStartStr.slice(0, 10);
  const monthStartDate = new Date(`${monthStart}T00:00:00.000Z`);
  
  // Calculate end of month
  const monthEndDate = new Date(monthStartDate);
  monthEndDate.setUTCMonth(monthEndDate.getUTCMonth() + 1);
  const monthEnd = monthEndDate.toISOString().slice(0, 10);

  return dreams.filter((dream) => {
    const dreamDay = dream.created_at.slice(0, 10);
    return dreamDay >= monthStart && dreamDay < monthEnd;
  });
}

// Select best dreams for the monthly recap - prioritizing thematic connections
function selectDreamsForRecap(
  dreams: Dream[],
  monthStartStr: string,
  minCount: number = 3,
  maxCount: number = 10
): { dreams: Dream[]; thematicAnalysis: ReturnType<typeof analyzeThematicConnections> } {
  const monthDreams = filterDreamsFromMonth(dreams, monthStartStr);

  console.log(
    `Found ${monthDreams.length} dreams from month of ${monthStartStr.slice(0, 7)} out of ${dreams.length} total`
  );
  
  if (monthDreams.length < minCount) {
    console.log(`Not enough dreams from this month (${monthDreams.length}), need at least ${minCount}`);
    return { dreams: [], thematicAnalysis: analyzeThematicConnections([]) };
  }

  // Prioritize dreams with images for video generation
  const dreamsWithImages = monthDreams.filter(d => d.ai_image_url);
  const dreamsToAnalyze = dreamsWithImages.length >= minCount ? dreamsWithImages : monthDreams;
  
  // Analyze thematic connections across all dreams
  const thematicAnalysis = analyzeThematicConnections(dreamsToAnalyze);

  // Score dreams by multiple factors for optimal selection
  const scoredDreams = dreamsToAnalyze.map(dream => {
    let score = 0;
    
    // Connection score: how many other dreams share tags with this one
    score += (thematicAnalysis.connectionScore.get(dream.id) || 0) * 3;
    
    // Recurring element bonus: dreams containing recurring characters/locations/themes
    const dreamText = `${dream.title} ${dream.description}`.toLowerCase();
    thematicAnalysis.recurringCharacters.forEach(char => {
      if (dreamText.includes(char)) score += 2;
    });
    thematicAnalysis.recurringLocations.forEach(loc => {
      if (dreamText.includes(loc)) score += 2;
    });
    thematicAnalysis.recurringThemes.forEach(theme => {
      if (dreamText.includes(theme)) score += 2;
    });
    
    // Image availability bonus
    if (dream.ai_image_url) score += 5;
    
    // Description richness bonus (more detail = better video)
    score += Math.min(dream.description.length / 100, 3);
    
    // Tag count bonus
    score += (dream.tags?.length || 0);

    return { dream, score };
  });

  // Sort by score and select top dreams
  const selectedDreams = scoredDreams
    .sort((a, b) => b.score - a.score)
    .slice(0, maxCount)
    .map(s => s.dream);

  // Re-sort by date for chronological narrative flow
  selectedDreams.sort((a, b) => 
    new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );

  console.log(`Selected ${selectedDreams.length} most connected dreams for recap`);
  
  return { dreams: selectedDreams, thematicAnalysis };
}

// Process a single user's monthly recap
async function processUserRecap(
  supabase: any,
  userId: string,
  monthStart: string
): Promise<{ status: string; message: string }> {
  console.log(`Processing monthly recap for user ${userId}`);

  // Check if recap already exists for this month
  const { data: existingRecap } = await supabase
    .from("monthly_recaps")
    .select("id, status")
    .eq("user_id", userId)
    .eq("month_start", monthStart)
    .maybeSingle();

  if (existingRecap) {
    if (existingRecap.status === "processing") {
      console.log(`Recap already processing for user ${userId} month ${monthStart}`);
      return { status: "processing", message: "Recap generation already in progress" };
    }
    if (existingRecap.status === "completed") {
      console.log(`Recap already exists for user ${userId} month ${monthStart}`);
      return { status: "exists", message: "Recap already generated" };
    }
    if (existingRecap.status === "failed") {
      await supabase.from("monthly_recaps").delete().eq("id", existingRecap.id);
      console.log(`Deleted failed recap to retry for user ${userId}`);
    }
  }

  // Fetch user's dreams (wider range to ensure we capture all from the month)
  const { data: allDreams, error: dreamsError } = await supabase
    .from("dreams")
    .select("id, title, description, tags, emotion, ai_image_url, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (dreamsError) {
    console.error("Error fetching dreams:", dreamsError);
    return { status: "error", message: "Failed to fetch dreams" };
  }

  if (!allDreams || allDreams.length < 3) {
    console.log(`User ${userId} has fewer than 3 dreams total - skipping`);
    await supabase.from("monthly_recaps").insert({
      user_id: userId,
      month_start: monthStart,
      status: "insufficient_dreams",
      dream_ids: [],
      narrative: "Not enough dreams to create a monthly movie. Keep dreaming!",
    });
    return { status: "insufficient_dreams", message: "Not enough dreams" };
  }

  // Select dreams for the recap with thematic analysis
  const { dreams: selectedDreams, thematicAnalysis } = selectDreamsForRecap(allDreams as Dream[], monthStart, 3, 10);

  if (selectedDreams.length < 3) {
    console.log(`Could not find 3+ dreams with images for user ${userId}`);
    await supabase.from("monthly_recaps").insert({
      user_id: userId,
      month_start: monthStart,
      status: "insufficient_dreams",
      dream_ids: [],
      narrative: "Not enough dreams with images to create a monthly movie. Generate some dream visuals!",
    });
    return { status: "insufficient_dreams", message: "Not enough dreams this month" };
  }

  // Get up to 3 dreams with images for video clips
  const dreamsWithImages = selectedDreams.filter(d => d.ai_image_url).slice(0, 3);
  if (dreamsWithImages.length === 0) {
    console.log(`No dreams with images for user ${userId}`);
    await supabase.from("monthly_recaps").insert({
      user_id: userId,
      month_start: monthStart,
      status: "no_images",
      dream_ids: selectedDreams.map(d => d.id),
      narrative: "Your dreams need images first. Generate some dream visuals!",
    });
    return { status: "no_images", message: "No dream images available" };
  }

  // Create pending recap record
  const { data: recapRecord, error: insertError } = await supabase
    .from("monthly_recaps")
    .insert({
      user_id: userId,
      month_start: monthStart,
      status: "processing",
      dream_ids: selectedDreams.map(d => d.id),
    })
    .select()
    .single();

  if (insertError || !recapRecord) {
    console.error("Error creating recap record:", insertError);
    return { status: "error", message: "Failed to create recap record" };
  }

  try {
    // 1. Generate narrative script for 30-second recap with thematic context
    console.log("Generating narrative with thematic analysis...");
    console.log("Recurring elements:", {
      characters: thematicAnalysis.recurringCharacters,
      locations: thematicAnalysis.recurringLocations,
      themes: thematicAnalysis.recurringThemes,
    });
    const narrative = await generateNarrativeScript(selectedDreams, thematicAnalysis);
    console.log("Narrative:", narrative);

    // 2. Generate voiceover
    console.log("Generating voiceover...");
    const audioBuffer = await generateVoiceover(narrative);
    const audioPath = `recaps/${userId}/${recapRecord.id}.mp3`;
    const audioUrl = await storeAudio(supabase, audioBuffer, audioPath);

    await supabase
      .from("monthly_recaps")
      .update({
        audio_url: audioUrl,
        narrative: narrative,
      })
      .eq("id", recapRecord.id);

    // 3. Generate video clips (up to 3 x 10 second clips = 30 seconds)
    console.log("Generating video clips...");
    const videoUrls: string[] = [];
    
    for (let i = 0; i < Math.min(dreamsWithImages.length, 3); i++) {
      const dream = dreamsWithImages[i];
      const clipPrompt = `Cinematic dream sequence: ${dream.title}. ${dream.tags?.slice(0, 3).join(", ") || "Ethereal"}. Dreamlike atmosphere, flowing transitions, mysterious lighting.`;
      
      console.log(`Generating clip ${i + 1} for dream: ${dream.title}`);
      const tempVideoUrl = await generateVideoClip(dream.ai_image_url!, clipPrompt);
      
      const videoPath = `recaps/${userId}/${recapRecord.id}_clip${i + 1}.mp4`;
      const storedUrl = await storeMedia(supabase, tempVideoUrl, "dream-videos", videoPath);
      videoUrls.push(storedUrl);
    }

    // Use the first clip as the main video (full stitching would require ffmpeg)
    // For now, we'll use the concatenation of URLs or just the first high-quality clip
    const mainVideoUrl = videoUrls[0];

    // 4. Update recap record as completed
    await supabase
      .from("monthly_recaps")
      .update({
        video_url: mainVideoUrl,
        status: "completed",
      })
      .eq("id", recapRecord.id);

    console.log(`Monthly recap completed for user ${userId}`);
    return { status: "completed", message: "Recap generated successfully" };
  } catch (error) {
    console.error(`Error generating recap for user ${userId}:`, error);
    await supabase
      .from("monthly_recaps")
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

    const body = await req.json().catch(() => ({}));
    const { userId, monthStart: requestedMonthStart, cronSecret, background } = body;
    
    const authHeader = req.headers.get("Authorization");
    
    if (userId) {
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
      
      if (userId !== authenticatedUserId) {
        return new Response(
          JSON.stringify({ error: "Unauthorized: Cannot generate recap for another user" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    } else {
      const expectedCronSecret = Deno.env.get("CRON_SECRET");
      if (!expectedCronSecret || cronSecret !== expectedCronSecret) {
        console.log("Batch mode requires valid CRON_SECRET");
        return new Response(
          JSON.stringify({ error: "Unauthorized: Invalid or missing cron secret for batch mode" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Calculate month start - use provided monthStart or default to PREVIOUS month
    let monthStartStr: string;
    if (requestedMonthStart) {
      monthStartStr = String(requestedMonthStart).slice(0, 10);
      console.log(`Using requested month start: ${monthStartStr}`);
    } else {
      // For cron job running on 1st at midnight, generate recap for the PREVIOUS month
      const today = new Date();
      const lastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      monthStartStr = lastMonth.toISOString().split("T")[0];
    }

    console.log(`Generating monthly recaps for month starting ${monthStartStr}`);

    if (userId) {
      if (background !== false) {
        const backgroundTask = processUserRecap(supabase, userId, monthStartStr);
        
        if (typeof EdgeRuntime !== "undefined" && EdgeRuntime.waitUntil) {
          EdgeRuntime.waitUntil(backgroundTask);
          return new Response(
            JSON.stringify({ 
              success: true, 
              message: "Monthly recap generation started in background", 
              monthStart: monthStartStr,
              status: "processing"
            }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }
      
      const result = await processUserRecap(supabase, userId, monthStartStr);
      return new Response(
        JSON.stringify({ success: true, ...result, monthStart: monthStartStr }),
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

    const processAllUsers = async () => {
      const results: Array<{ userId: string; status: string; error?: string }> = [];
      for (const user of ultraUsers || []) {
        try {
          const result = await processUserRecap(supabase, user.id, monthStartStr);
          results.push({ userId: user.id, status: result.status });
        } catch (error) {
          console.error(`Failed for user ${user.id}:`, error);
          results.push({ userId: user.id, status: "failed", error: String(error) });
        }
      }
      console.log(`Batch processing complete. Results:`, results);
    };

    if (typeof EdgeRuntime !== "undefined" && EdgeRuntime.waitUntil) {
      EdgeRuntime.waitUntil(processAllUsers());
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: `Started processing ${ultraUsers?.length || 0} users in background`,
          monthStart: monthStartStr 
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    await processAllUsers();
    return new Response(
      JSON.stringify({ success: true, processed: ultraUsers?.length || 0, monthStart: monthStartStr }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in generate-monthly-recap:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

addEventListener("beforeunload", (ev: any) => {
  console.log("Function shutdown due to:", ev.detail?.reason);
});
