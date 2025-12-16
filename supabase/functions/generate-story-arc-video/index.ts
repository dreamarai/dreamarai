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

// Generate narrative script using Lovable AI for story arc trailer
async function generateTrailerScript(dreams: Dream[], arcName: string): Promise<string> {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

  const dreamSummaries = dreams.map((d, i) => 
    `Episode ${i + 1}: "${d.title}" - ${d.description.slice(0, 150)}... Tags: ${d.tags?.join(", ") || "none"}`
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
          content: `You are a cinematic movie trailer narrator. Create a 20-30 word voiceover script (10-15 seconds when spoken) for a dream series trailer called "${arcName}".

Style: Dramatic and atmospheric, like a blockbuster movie trailer. Build anticipation and mystery. Reference the recurring themes across these connected dreams.

Rules: Output ONLY the raw narration text. No quotes, no stage directions, no commentary.`
        },
        {
          role: "user",
          content: `Create a trailer narration for this dream series:\n\n${dreamSummaries}`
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
      voice: "onyx", // Deep dramatic voice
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

// Generate video using Replicate kling
async function generateVideo(imageUrl: string, prompt: string, duration: number = 10): Promise<string> {
  const REPLICATE_API_KEY = Deno.env.get("REPLICATE_API_KEY");
  if (!REPLICATE_API_KEY) throw new Error("REPLICATE_API_KEY not configured");

  console.log("Generating video with kling v2.1");

  const replicate = new Replicate({ auth: REPLICATE_API_KEY });

  const output = await replicate.run(
    "kwaivgi/kling-v2.1-pro:86bc60cc8b3ccacb72685f49efb59167576c0d15be6a2e1ad58468f2cd04c2f1",
    {
      input: {
        prompt: prompt,
        start_image: imageUrl,
        duration: duration <= 5 ? "5" : "10",
        aspect_ratio: "16:9",
        cfg_scale: 0.5,
      },
    }
  ) as string;

  console.log("Video generated:", output);
  return output;
}

// Store media to Supabase Storage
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

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { userId, dreamIds, arcName, duration = 10 } = await req.json();

    if (!userId || !dreamIds || dreamIds.length < 2) {
      return new Response(
        JSON.stringify({ error: "User ID and at least 2 dream IDs required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Generating story arc video for user ${userId}, arc: ${arcName}, ${dreamIds.length} dreams`);

    // Fetch the dreams
    const { data: dreams, error: dreamsError } = await supabase
      .from("dreams")
      .select("id, title, description, tags, emotion, ai_image_url, created_at")
      .in("id", dreamIds)
      .eq("user_id", userId);

    if (dreamsError || !dreams || dreams.length < 2) {
      return new Response(
        JSON.stringify({ error: "Could not find dreams" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Find a dream with an image to use as base
    const baseDream = dreams.find(d => d.ai_image_url);
    if (!baseDream?.ai_image_url) {
      return new Response(
        JSON.stringify({ error: "At least one dream needs an image to create a video" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const recapId = crypto.randomUUID();

    try {
      // 1. Generate narrative script
      console.log("Generating trailer narrative...");
      const narrative = await generateTrailerScript(dreams, arcName || "Dream Saga");
      console.log("Narrative:", narrative);

      // 2. Generate voiceover
      console.log("Generating voiceover...");
      const audioBuffer = await generateVoiceover(narrative);
      const audioPath = `story-arcs/${userId}/${recapId}.mp3`;
      const audioUrl = await storeAudio(supabase, audioBuffer, audioPath);

      // 3. Generate video
      console.log("Generating video...");
      const videoPrompt = `Cinematic dream movie trailer: ${dreams.map(d => d.title).join(", ")}. Epic, dramatic, flowing scene transitions, dreamlike atmosphere, sweeping camera movements.`;
      const tempVideoUrl = await generateVideo(baseDream.ai_image_url, videoPrompt, duration);

      // 4. Store video
      const videoPath = `story-arcs/${userId}/${recapId}.mp4`;
      const videoUrl = await storeMedia(supabase, tempVideoUrl, "dream-videos", videoPath);

      console.log(`Story arc video completed for user ${userId}`);

      return new Response(
        JSON.stringify({
          success: true,
          videoUrl,
          audioUrl,
          narrative,
          recapId,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    } catch (error) {
      console.error(`Error generating story arc video:`, error);
      return new Response(
        JSON.stringify({ 
          error: error instanceof Error ? error.message : "Failed to generate video",
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
  } catch (error) {
    console.error("Error in generate-story-arc-video:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
