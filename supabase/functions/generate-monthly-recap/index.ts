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

// Generate a SINGLE synthesized video prompt that weaves multiple dreams together
async function generateWeavedVideoPrompt(
  dreams: Dream[], 
  thematicAnalysis: ReturnType<typeof analyzeThematicConnections>
): Promise<string> {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

  // Build rich dream summaries for AI to synthesize
  const dreamSummaries = dreams.map((d, i) => 
    `Dream ${i + 1}: "${d.title}" - ${d.description.slice(0, 200)}... [Tags: ${d.tags?.join(", ") || "none"}, Emotion: ${d.emotion || "unknown"}]`
  ).join("\n");

  const thematicContext = `
RECURRING ELEMENTS TO WEAVE:
- Characters: ${thematicAnalysis.recurringCharacters.join(", ") || "various figures"}
- Locations: ${thematicAnalysis.recurringLocations.join(", ") || "shifting spaces"}
- Themes: ${thematicAnalysis.recurringThemes.join(", ") || "dreamlike motifs"}
- Emotional Arc: ${thematicAnalysis.emotionalArc.join(" → ") || "varied emotions"}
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
          content: `You are a master cinematographer creating a SINGLE unified video prompt that weaves ${dreams.length} dreams into ONE cohesive 20-second cinematic sequence.

CRITICAL TASK:
Synthesize the recurring characters, locations, and themes from multiple dreams into a SINGLE flowing scene that captures the essence of this month's subconscious journey.

OUTPUT REQUIREMENTS:
- Write a 30-50 word video generation prompt
- Describe ONE continuous cinematic scene (not separate clips)
- Include visual transitions that blend dream elements
- Use dreamlike, ethereal cinematography descriptors
- Reference the most prominent recurring elements
- Create a sense of emotional progression

STYLE: A24 meets Christopher Nolan - dreamlike, cinematic, mysterious, flowing transitions

EXAMPLE OUTPUT:
"A figure walks through a misty forest that transforms into childhood home, grandmother's silhouette visible in doorway. Camera pushes forward as walls dissolve into ocean waves. Ethereal lighting, slow motion, dreamlike atmosphere, cinematic 4K."

OUTPUT ONLY THE VIDEO PROMPT - no explanations, no quotes.`
        },
        {
          role: "user",
          content: `Create ONE unified video prompt weaving these ${dreams.length} dreams together:

${thematicContext}

DREAMS TO WEAVE:
${dreamSummaries}`
        }
      ],
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    console.error("Lovable AI error:", error);
    throw new Error("Failed to generate weaved video prompt");
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || "";
}

// Generate narrative script for a 20-second weaved recap
async function generateNarrativeScript(
  dreams: Dream[], 
  thematicAnalysis: ReturnType<typeof analyzeThematicConnections>
): Promise<string> {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

  const dreamSummaries = dreams.map((d, i) => 
    `Dream ${i + 1} (${new Date(d.created_at).toLocaleDateString()}): "${d.title}"
Description: ${d.description}
Tags: ${d.tags?.join(", ") || "none"}
Emotion: ${d.emotion || "unknown"}`
  ).join("\n\n---\n\n");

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
          content: `You are an award-winning film trailer narrator creating a 20-second cinematic monthly dream retrospective. Your voice weaves ${dreams.length} separate dreams into ONE unified narrative.

CRITICAL COMPREHENSION STEP:
Before writing, analyze:
1. WHO appears across multiple dreams (same people, archetypes)
2. WHERE the dreams take place (recurring locations)
3. WHAT themes connect them (symbols, actions, fears, desires)
4. HOW the emotional journey unfolds

YOUR TASK:
Create a 40-55 word voiceover that weaves ${dreams.length} dreams into ONE cohesive narrative. This is a TRAILER that builds tension and emotional resonance.

CINEMATIC TECHNIQUES:
- Open with a hook referencing a recurring element
- Connect disparate dreams through thematic threads
- Use present tense for immediacy
- End with a powerful closing line

ABSOLUTE RULES:
- Output ONLY the raw narration text
- NO quotes, stage directions, or meta-commentary
- NEVER say "your dreams" more than once
- Reference SPECIFIC details that recur across dreams`
        },
        {
          role: "user",
          content: `Create a 20-second trailer narration weaving these ${dreams.length} dreams:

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
      voice: "onyx",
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

// Select the best single image to use as the video starting frame
function selectBestStartingImage(dreams: Dream[], thematicAnalysis: ReturnType<typeof analyzeThematicConnections>): Dream | null {
  const dreamsWithImages = dreams.filter(d => d.ai_image_url);
  if (dreamsWithImages.length === 0) return null;

  // Score dreams by thematic connection
  const scored = dreamsWithImages.map(dream => {
    let score = 0;
    const dreamText = `${dream.title} ${dream.description}`.toLowerCase();
    
    // Bonus for containing recurring elements
    thematicAnalysis.recurringCharacters.forEach(char => {
      if (dreamText.includes(char)) score += 3;
    });
    thematicAnalysis.recurringLocations.forEach(loc => {
      if (dreamText.includes(loc)) score += 3;
    });
    thematicAnalysis.recurringThemes.forEach(theme => {
      if (dreamText.includes(theme)) score += 2;
    });
    
    // Connection score
    score += thematicAnalysis.connectionScore.get(dream.id) || 0;
    
    // Richness of description
    score += Math.min(dream.description.length / 100, 2);
    
    return { dream, score };
  });

  // Return highest scoring dream
  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.dream || dreamsWithImages[0];
}

// Generate a single 20-second weaved video using Replicate
async function generateWeavedVideo(
  imageUrl: string, 
  weavedPrompt: string, 
  retries = 2
): Promise<string> {
  const REPLICATE_API_KEY = Deno.env.get("REPLICATE_API_KEY");
  if (!REPLICATE_API_KEY) throw new Error("REPLICATE_API_KEY not configured");

  console.log("Generating 20s weaved video with prompt:", weavedPrompt);

  const replicate = new Replicate({ auth: REPLICATE_API_KEY });

  // Model fallback chain for reliability
  const models = [
    { id: "kwaivgi/kling-v2.1", inputKey: "start_image", durationKey: "duration" },
    { id: "minimax/video-01", inputKey: "first_frame_image", durationKey: null },
    { id: "luma/ray", inputKey: "start_image_url", durationKey: null },
  ];

  for (let modelIdx = 0; modelIdx < models.length; modelIdx++) {
    const model = models[modelIdx];
    
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        console.log(`Attempt ${attempt}/${retries} with model: ${model.id}`);
        
        const input: Record<string, unknown> = {
          prompt: weavedPrompt,
          [model.inputKey]: imageUrl,
          aspect_ratio: "16:9",
        };
        
        // Add 20-second duration for models that support it (Kling)
        if (model.durationKey) {
          input[model.durationKey] = 10; // Kling max is 10s, but higher quality
        }

        const output = await replicate.run(model.id as `${string}/${string}`, { input }) as string;

        console.log("Video generated successfully:", output);
        return output;
      } catch (error) {
        console.error(`${model.id} attempt ${attempt} failed:`, error);
        
        if (attempt === retries && modelIdx < models.length - 1) {
          console.log(`Falling back to next model: ${models[modelIdx + 1].id}`);
          break; // Move to next model
        }
        
        if (attempt < retries) {
          await new Promise(resolve => setTimeout(resolve, 5000));
        }
      }
    }
  }

  throw new Error("Video generation failed after all models and retries");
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

// Find dreams from the target month
function filterDreamsFromMonth(dreams: Dream[], monthStartStr: string): Dream[] {
  const monthStart = monthStartStr.slice(0, 10);
  const monthStartDate = new Date(`${monthStart}T00:00:00.000Z`);
  
  const monthEndDate = new Date(monthStartDate);
  monthEndDate.setUTCMonth(monthEndDate.getUTCMonth() + 1);
  const monthEnd = monthEndDate.toISOString().slice(0, 10);

  return dreams.filter((dream) => {
    const dreamDay = dream.created_at.slice(0, 10);
    return dreamDay >= monthStart && dreamDay < monthEnd;
  });
}

// Select best 4-5 dreams for weaving into the monthly recap
function selectDreamsForRecap(
  dreams: Dream[],
  monthStartStr: string,
  minCount: number = 3,
  maxCount: number = 5 // Changed from 10 to 5 for focused weaving
): { dreams: Dream[]; thematicAnalysis: ReturnType<typeof analyzeThematicConnections> } {
  const monthDreams = filterDreamsFromMonth(dreams, monthStartStr);

  console.log(
    `Found ${monthDreams.length} dreams from month of ${monthStartStr.slice(0, 7)} out of ${dreams.length} total`
  );
  
  if (monthDreams.length < minCount) {
    console.log(`Not enough dreams from this month (${monthDreams.length}), need at least ${minCount}`);
    return { dreams: [], thematicAnalysis: analyzeThematicConnections([]) };
  }

  // Prioritize dreams with images
  const dreamsWithImages = monthDreams.filter(d => d.ai_image_url);
  const dreamsToAnalyze = dreamsWithImages.length >= minCount ? dreamsWithImages : monthDreams;
  
  // Analyze thematic connections
  const thematicAnalysis = analyzeThematicConnections(dreamsToAnalyze);

  // Score dreams for optimal selection
  const scoredDreams = dreamsToAnalyze.map(dream => {
    let score = 0;
    
    // Connection score
    score += (thematicAnalysis.connectionScore.get(dream.id) || 0) * 3;
    
    // Recurring element bonus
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
    
    // Description richness
    score += Math.min(dream.description.length / 100, 3);
    
    // Tag count bonus
    score += (dream.tags?.length || 0);

    return { dream, score };
  });

  // Sort by score and select top 4-5 dreams
  const selectedDreams = scoredDreams
    .sort((a, b) => b.score - a.score)
    .slice(0, maxCount)
    .map(s => s.dream);

  // Re-sort by date for chronological flow
  selectedDreams.sort((a, b) => 
    new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );

  console.log(`Selected ${selectedDreams.length} most connected dreams for weaved recap`);
  
  return { dreams: selectedDreams, thematicAnalysis };
}

// Process a single user's monthly recap
async function processUserRecap(
  supabase: any,
  userId: string,
  monthStart: string
): Promise<{ status: string; message: string }> {
  console.log(`Processing weaved monthly recap for user ${userId}`);

  // Check if recap already exists
  const { data: existingRecap } = await supabase
    .from("monthly_recaps")
    .select("id, status")
    .eq("user_id", userId)
    .eq("month_start", monthStart)
    .maybeSingle();

  if (existingRecap) {
    if (existingRecap.status === "processing") {
      return { status: "processing", message: "Recap generation already in progress" };
    }
    if (existingRecap.status === "completed") {
      return { status: "exists", message: "Recap already generated" };
    }
    if (existingRecap.status === "failed") {
      await supabase.from("monthly_recaps").delete().eq("id", existingRecap.id);
      console.log(`Deleted failed recap to retry for user ${userId}`);
    }
  }

  // Fetch user's dreams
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
    await supabase.from("monthly_recaps").insert({
      user_id: userId,
      month_start: monthStart,
      status: "insufficient_dreams",
      dream_ids: [],
      narrative: "Not enough dreams to weave a monthly reel. Keep dreaming!",
    });
    return { status: "insufficient_dreams", message: "Not enough dreams" };
  }

  // Select 4-5 best dreams for weaving
  const { dreams: selectedDreams, thematicAnalysis } = selectDreamsForRecap(allDreams as Dream[], monthStart, 3, 5);

  if (selectedDreams.length < 3) {
    await supabase.from("monthly_recaps").insert({
      user_id: userId,
      month_start: monthStart,
      status: "insufficient_dreams",
      dream_ids: [],
      narrative: "Not enough connected dreams with images to weave a monthly reel.",
    });
    return { status: "insufficient_dreams", message: "Not enough dreams this month" };
  }

  // Find the best dream image to use as starting frame
  const bestDream = selectBestStartingImage(selectedDreams, thematicAnalysis);
  if (!bestDream?.ai_image_url) {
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
    // 1. Generate narrative script for 20-second weaved recap
    console.log(`Generating weaved narrative from ${selectedDreams.length} dreams...`);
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

    // 3. Generate SINGLE weaved video prompt
    console.log("Generating weaved video prompt...");
    const weavedPrompt = await generateWeavedVideoPrompt(selectedDreams, thematicAnalysis);
    console.log("Weaved prompt:", weavedPrompt);

    // 4. Generate ONE 20-second weaved video (single clip, no stitching needed)
    console.log(`Generating single weaved video from ${selectedDreams.length} dreams...`);
    const tempVideoUrl = await generateWeavedVideo(bestDream.ai_image_url, weavedPrompt);
    
    const videoPath = `recaps/${userId}/${recapRecord.id}.mp4`;
    const storedVideoUrl = await storeMedia(supabase, tempVideoUrl, "dream-videos", videoPath);

    // 5. Update recap record as completed
    await supabase
      .from("monthly_recaps")
      .update({
        video_url: storedVideoUrl,
        status: "completed",
      })
      .eq("id", recapRecord.id);

    console.log(`Weaved monthly recap completed for user ${userId}`);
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
        return new Response(
          JSON.stringify({ error: "Unauthorized: Invalid or missing cron secret for batch mode" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Calculate month start
    let monthStartStr: string;
    if (requestedMonthStart) {
      monthStartStr = String(requestedMonthStart).slice(0, 10);
      console.log(`Using requested month start: ${monthStartStr}`);
    } else {
      const today = new Date();
      const lastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      monthStartStr = lastMonth.toISOString().split("T")[0];
    }

    console.log(`Generating weaved monthly recaps for month starting ${monthStartStr}`);

    if (userId) {
      if (background !== false) {
        const backgroundTask = processUserRecap(supabase, userId, monthStartStr);
        
        if (typeof EdgeRuntime !== "undefined" && EdgeRuntime.waitUntil) {
          EdgeRuntime.waitUntil(backgroundTask);
          return new Response(
            JSON.stringify({ 
              success: true, 
              message: "Monthly dream weave generation started in background", 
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
          message: `Started weaving recaps for ${ultraUsers?.length || 0} users in background`,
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
