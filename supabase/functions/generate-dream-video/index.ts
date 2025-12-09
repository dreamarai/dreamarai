import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import Replicate from "https://esm.sh/replicate@0.25.2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Download video from temporary URL and upload to Supabase storage
async function downloadAndStoreVideo(
  temporaryUrl: string,
  userId: string,
  dreamId: string,
  supabase: any
): Promise<string> {
  console.log("Downloading video from temporary URL:", temporaryUrl.substring(0, 100));
  
  const response = await fetch(temporaryUrl);
  if (!response.ok) {
    throw new Error(`Failed to download video: ${response.status} ${response.statusText}`);
  }
  
  const arrayBuffer = await response.arrayBuffer();
  const videoData = new Uint8Array(arrayBuffer);
  console.log("Video downloaded, size:", videoData.byteLength);
  
  // Upload to Supabase storage
  const fileName = `${userId}/dream_${dreamId}_${Date.now()}.mp4`;
  
  const { data: uploadData, error: uploadError } = await supabase.storage
    .from('dream-videos')
    .upload(fileName, videoData, {
      contentType: 'video/mp4',
      upsert: true
    });
  
  if (uploadError) {
    console.error("Failed to upload video to storage:", uploadError);
    throw new Error(`Storage upload failed: ${uploadError.message}`);
  }
  
  // Get public URL
  const { data: { publicUrl } } = supabase.storage
    .from('dream-videos')
    .getPublicUrl(fileName);
  
  console.log("Video stored permanently at:", publicUrl);
  return publicUrl;
}

// Generate video using Replicate Wan 2.2 - ALL tiers use this now
async function generateWithReplicate(
  imageUrl: string,
  prompt: string,
  videoLength: number,
  apiKey: string,
  tier: string
): Promise<string> {
  console.log("Replicate: Starting Wan 2.2 generation for tier:", tier, "requested length:", videoLength, "seconds");
  
  const replicate = new Replicate({ auth: apiKey });
  
  const videoPrompt = `Cinematic dream visualization: ${prompt}. Flowing, dynamic movement with surreal, ethereal quality. Smooth camera motion and subject animation.`;
  
  // Calculate num_frames based on video length
  // Wan 2.2 i2v-fast supports 81-121 frames at 16fps
  // 81 frames = ~5 seconds, 121 frames = ~7.5 seconds
  // For longer videos we use the max available (121 frames)
  let numFrames = 81; // Default ~5 seconds
  if (videoLength >= 7) {
    numFrames = 121; // ~7.5 seconds (max supported)
  } else if (videoLength >= 6) {
    numFrames = 96; // ~6 seconds
  }
  
  console.log("Replicate: Running Wan 2.2 model with num_frames:", numFrames, "prompt:", videoPrompt.substring(0, 100));
  
  // Use Wan 2.2 image-to-video model
  const output = await replicate.run(
    "wan-video/wan-2.2-i2v-fast",
    {
      input: {
        image: imageUrl,
        prompt: videoPrompt,
        num_frames: numFrames, // Correct parameter name (81-121 supported)
        frames_per_second: 16,
        disable_safety_checker: true,
      }
    }
  );

  console.log("Replicate output:", JSON.stringify(output));
  
  // Output is typically a URL string or array of URLs
  if (typeof output === 'string') {
    return output;
  } else if (Array.isArray(output) && output.length > 0) {
    return output[0];
  } else if (output && typeof output === 'object' && 'output' in output) {
    return (output as any).output;
  }
  
  throw new Error("No video URL in Replicate response");
}

// Background task to generate video and update dream
async function generateVideoInBackground(
  imageUrl: string,
  prompt: string,
  userId: string,
  dreamId: string,
  videoLength: number,
  subscriptionTier: string,
  replicateKey: string,
  supabase: any
) {
  try {
    console.log("Background: Generating cinematic video with Replicate for tier:", subscriptionTier);
    const videoUrl = await generateWithReplicate(imageUrl, prompt, videoLength, replicateKey, subscriptionTier);

    if (videoUrl && dreamId) {
      console.log("Background: Video ready, downloading and storing permanently...");
      try {
        const permanentUrl = await downloadAndStoreVideo(videoUrl, userId, dreamId, supabase);
        await supabase
          .from('dreams')
          .update({ ai_video_url: permanentUrl })
          .eq('id', dreamId)
          .eq('user_id', userId);
        console.log("Background: Dream updated with permanent video URL:", permanentUrl);
      } catch (storeError) {
        console.error("Background: Failed to store video permanently, using temporary URL:", storeError);
        await supabase
          .from('dreams')
          .update({ ai_video_url: videoUrl })
          .eq('id', dreamId)
          .eq('user_id', userId);
      }
    } else {
      console.error("Background: No video URL received");
    }
  } catch (error) {
    console.error("Background: Error generating video:", error);
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      console.error("Auth error:", authError);
      return new Response(
        JSON.stringify({ error: "Invalid or expired token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const userId = user.id;
    const { imageUrl, prompt, dreamId, videoLength = 5 } = await req.json();
    
    console.log("Starting video generation for dream:", dreamId, "user:", userId, "videoLength:", videoLength);

    const REPLICATE_API_KEY = Deno.env.get("REPLICATE_API_KEY");
    
    if (!REPLICATE_API_KEY) {
      throw new Error("REPLICATE_API_KEY is not configured");
    }

    // Verify user can generate video and get their tier
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('subscription_tier, video_feature_unlocked, monthly_videos_used, free_videos_remaining')
      .eq('id', userId)
      .single();

    if (profileError) {
      throw new Error("Failed to fetch user profile");
    }

    const subscriptionTier = profile.subscription_tier || 'free';
    const monthlyVideosUsed = profile.monthly_videos_used ?? 0;
    const freeVideosRemaining = profile.free_videos_remaining ?? 0;
    
    // Ultra tier: Check free_videos_remaining directly
    // Other tiers: Must have video_feature_unlocked (paid for it)
    const canGenerateVideo = 
      profile.video_feature_unlocked || // Paid for this video
      (subscriptionTier === 'ultra' && freeVideosRemaining > 0); // Ultra with free videos remaining

    if (!canGenerateVideo) {
      return new Response(
        JSON.stringify({ error: "No video credits remaining. Please purchase a video." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("User tier:", subscriptionTier, "- Free videos remaining:", freeVideosRemaining, "- Paid unlock:", profile.video_feature_unlocked);

    if (!imageUrl) {
      throw new Error("Image URL is required");
    }

    // Handle video credit consumption
    if (subscriptionTier === 'ultra' && freeVideosRemaining > 0 && !profile.video_feature_unlocked) {
      // Ultra tier using free video - decrement free_videos_remaining and increment monthly usage
      await supabase
        .from("profiles")
        .update({ 
          monthly_videos_used: monthlyVideosUsed + 1,
          free_videos_remaining: freeVideosRemaining - 1
        })
        .eq("id", userId);
      console.log("Ultra tier: Used 1 free video, remaining:", freeVideosRemaining - 1);
    } else if (profile.video_feature_unlocked) {
      // Paid video - reset the unlock flag
      await supabase
        .from("profiles")
        .update({ video_feature_unlocked: false })
        .eq("id", userId);
      console.log("Paid video consumed for tier:", subscriptionTier);
    }

    // Start background task and return immediately
    // @ts-ignore - EdgeRuntime is available in Supabase Edge Functions
    EdgeRuntime.waitUntil(
      generateVideoInBackground(
        imageUrl,
        prompt, 
        userId, 
        dreamId, 
        videoLength, 
        subscriptionTier,
        REPLICATE_API_KEY,
        supabase
      )
    );

    return new Response(
      JSON.stringify({ 
        success: true,
        message: "Cinematic video generation started. Check back in a few minutes.",
        status: "processing",
        provider: 'replicate'
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error in generate-dream-video:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
