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
async function generateTrailerScript(dreams: Dream[], arcName: string): Promise<{ narrative: string; videoPrompt: string }> {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

  // Pass fuller dream descriptions to avoid AI misunderstanding truncated content
  const dreamSummaries = dreams.map((d, i) => 
    `Dream ${i + 1}: "${d.title}" - ${d.description.slice(0, 500)}${d.description.length > 500 ? '...' : ''} Emotion: ${d.emotion || "unknown"}, Tags: ${d.tags?.join(", ") || "none"}`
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
          content: `You are a cinematic dream sequence director. Analyze these connected dreams to find their common thread - recurring themes, emotions, symbols, or narrative arc.

CRITICAL COMPREHENSION STEP (DO THIS FIRST):
Before creating content, carefully read EACH dream and note:
• The EXACT people mentioned (e.g., "great grandparents" is NOT "mother" - use the dreamer's actual words)
• Specific locations, objects, and events as described
• Do NOT substitute or generalize characters - if they mention "a stranger", don't change it to "a friend"

Your job is to create a UNIFIED dream experience, not separate scenes. Find the emotional journey that connects all dreams into one flowing story while staying TRUE to the actual dream content.

Respond with EXACTLY this JSON format:
{
  "narrative": "20-30 word poetic voiceover that weaves all dreams into ONE cohesive experience. Reference the ACTUAL characters/events from the dreams. Focus on the emotional journey and transformation.",
  "videoPrompt": "A single flowing dream sequence description (50-80 words) that blends the ACTUAL dream elements together. Describe smooth morphing transitions between scenes, unified color palette, consistent dream logic. The scene should feel like ONE continuous dream, not a montage."
}`
        },
        {
          role: "user",
          content: `Create a unified dream experience from these ${dreams.length} dreams:\n\n${dreamSummaries}\n\nThe series is called "${arcName}". Find the connecting thread and blend them into one seamless vision.`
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
  const content = data.choices?.[0]?.message?.content || "";
  
  try {
    // Parse JSON response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
  } catch (e) {
    console.error("Failed to parse AI response:", e);
  }
  
  // Fallback
  return {
    narrative: content.slice(0, 150),
    videoPrompt: `Dreamlike journey blending ${dreams.map(d => d.title).join(", ")}. Smooth morphing transitions, ethereal atmosphere, unified visual style.`
  };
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

// Generate video using Replicate Kling v2.1 (same as dream videos)
async function generateVideo(imageUrl: string, prompt: string, videoDuration: number = 10): Promise<string> {
  const REPLICATE_API_KEY = Deno.env.get("REPLICATE_API_KEY");
  if (!REPLICATE_API_KEY) throw new Error("REPLICATE_API_KEY not configured");

  console.log(`Starting video generation with Kling v2.1 (${videoDuration}s)`);
  
  const replicate = new Replicate({ auth: REPLICATE_API_KEY });
  
  // Enhanced cinematic prompt for better dream visualizations
  const videoPrompt = `Cinematic dream sequence: ${prompt}. Slow, graceful camera movement. Ethereal lighting with soft glows. Smooth continuous motion. Dreamlike atmosphere with flowing transitions. High production value, professional cinematography.`;
  
  // Kling v2.1 supports 5 or 10 second durations - use 10s for better quality
  const klingDuration = videoDuration >= 10 ? 10 : 5;
  
  const output = await replicate.run(
    "kwaivgi/kling-v2.1",
    {
      input: {
        start_image: imageUrl,
        prompt: videoPrompt,
        duration: klingDuration,
        mode: "standard",
        negative_prompt: "blurry, low quality, distorted, ugly, deformed, shaky camera, abrupt cuts, fast motion, jarring transitions",
      }
    }
  );

  console.log("Replicate output:", JSON.stringify(output));
  
  // Extract URL from various response formats
  let videoUrl: string | null = null;
  
  if (typeof output === 'string') {
    videoUrl = output;
  } else if (Array.isArray(output) && output.length > 0) {
    videoUrl = typeof output[0] === 'string' ? output[0] : output[0].url?.() || String(output[0]);
  } else if (output && typeof output === 'object') {
    if ('url' in output && typeof (output as any).url === 'function') {
      videoUrl = (output as any).url();
    } else if ('output' in output) {
      videoUrl = (output as any).output;
    }
  }
  
  if (!videoUrl) {
    throw new Error("No video URL in Replicate response");
  }
  
  return videoUrl;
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

    const { userId, dreamIds, arcName, duration = 10, pendingEpisodeId, usesFreeVideo = false } = await req.json();

    if (!userId || !dreamIds || dreamIds.length < 1) {
      return new Response(
        JSON.stringify({ error: "User ID and at least 1 dream ID required" }),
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

    if (dreamsError || !dreams || dreams.length < 1) {
      // Update pending episode with error
      if (pendingEpisodeId) {
        await supabase
          .from("pending_episodes")
          .update({ status: "failed", error_message: "Could not find dreams" })
          .eq("id", pendingEpisodeId);
      }
      return new Response(
        JSON.stringify({ error: "Could not find dreams" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Find a dream with an image to use as base
    const baseDream = dreams.find(d => d.ai_image_url);
    if (!baseDream?.ai_image_url) {
      if (pendingEpisodeId) {
        await supabase
          .from("pending_episodes")
          .update({ status: "failed", error_message: "At least one dream needs an image to create a video" })
          .eq("id", pendingEpisodeId);
      }
      return new Response(
        JSON.stringify({ error: "At least one dream needs an image to create a video" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const recapId = pendingEpisodeId || crypto.randomUUID();

    try {
      // Update pending episode to processing
      if (pendingEpisodeId) {
        await supabase
          .from("pending_episodes")
          .update({ status: "processing" })
          .eq("id", pendingEpisodeId);
      }

      // 1. Generate unified narrative and video prompt
      console.log("Generating unified narrative...");
      const { narrative, videoPrompt } = await generateTrailerScript(dreams, arcName || "Dream Saga");
      console.log("Narrative:", narrative);
      console.log("Video prompt:", videoPrompt);

      // 2. Generate voiceover from narrative
      console.log("Generating voiceover...");
      const audioBuffer = await generateVoiceover(narrative);
      const audioPath = `story-arcs/${userId}/${recapId}.mp3`;
      const audioUrl = await storeAudio(supabase, audioBuffer, audioPath);

      // 3. Generate video using Kling v2.1 (10s for better quality)
      console.log("Starting video generation...");
      const tempVideoUrl = await generateVideo(baseDream.ai_image_url, videoPrompt, duration);

      // 4. Store video permanently
      console.log("Storing video...");
      const videoPath = `story-arcs/${userId}/${recapId}.mp4`;
      const videoUrl = await storeMedia(supabase, tempVideoUrl, "dream-videos", videoPath);

      // 5. Update pending episode as completed
      if (pendingEpisodeId) {
        await supabase
          .from("pending_episodes")
          .update({ 
            status: "completed",
            video_url: videoUrl,
            audio_url: audioUrl,
            narrative: narrative,
          })
          .eq("id", pendingEpisodeId);
      }

      // 6. SUCCESS: Only now consume the free video credit
      if (usesFreeVideo) {
        console.log("Video succeeded - consuming free video credit for user:", userId);
        const { data: profile } = await supabase
          .from("profiles")
          .select("free_videos_remaining")
          .eq("id", userId)
          .single();
        
        if (profile && profile.free_videos_remaining > 0) {
          await supabase
            .from("profiles")
            .update({ free_videos_remaining: profile.free_videos_remaining - 1 })
            .eq("id", userId);
        }
      }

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
      
      // Update pending episode with error
      if (pendingEpisodeId) {
        await supabase
          .from("pending_episodes")
          .update({ 
            status: "failed", 
            error_message: error instanceof Error ? error.message : "Failed to generate video",
          })
          .eq("id", pendingEpisodeId);
      }
      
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
