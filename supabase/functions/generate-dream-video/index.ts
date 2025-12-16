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

// Generate video using Kling v2.1 Standard - 720p, 5s or 10s duration
async function generateWithReplicate(
  imageUrl: string,
  prompt: string,
  videoLength: number,
  apiKey: string,
  tier: string
): Promise<string> {
  console.log("Replicate: Starting Kling v2.1 Standard generation for tier:", tier, "requested length:", videoLength, "seconds");
  
  const replicate = new Replicate({ auth: apiKey });
  
  const videoPrompt = `Cinematic dream visualization: ${prompt}. Flowing, dynamic movement with surreal, ethereal quality. Smooth camera motion and subject animation.`;
  
  // Kling v2.1 supports 5s or 10s duration at 720p (standard) or 1080p (pro)
  // Pricing: Standard (720p) = $0.05/sec, so 5s = $0.25, 10s = $0.50
  const duration = videoLength >= 8 ? 10 : 5; // Use 10s for requests >= 8s, otherwise 5s
  
  console.log("Replicate: Running Kling v2.1 Standard model with duration:", duration, "s, prompt:", videoPrompt.substring(0, 100));
  
  // Use Kling v2.1 image-to-video model (standard mode = 720p, 24fps)
  const output = await replicate.run(
    "kwaivgi/kling-v2.1",
    {
      input: {
        start_image: imageUrl,
        prompt: videoPrompt,
        duration: duration, // 5 or 10 seconds
        mode: "standard", // 720p resolution
        negative_prompt: "blurry, low quality, distorted, ugly, deformed",
      }
    }
  );

  console.log("Replicate output:", JSON.stringify(output));
  
  // Output is typically a URL string or FileOutput object
  if (typeof output === 'string') {
    return output;
  } else if (Array.isArray(output) && output.length > 0) {
    return typeof output[0] === 'string' ? output[0] : output[0].url?.() || String(output[0]);
  } else if (output && typeof output === 'object') {
    // Kling returns a FileOutput object with url() method
    if ('url' in output && typeof (output as any).url === 'function') {
      return (output as any).url();
    }
    if ('output' in output) {
      return (output as any).output;
    }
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
      
      // Retry logic for permanent storage - never save temporary URLs
      let permanentUrl: string | null = null;
      let lastError: Error | null = null;
      
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          console.log(`Background: Storage attempt ${attempt}/3...`);
          permanentUrl = await downloadAndStoreVideo(videoUrl, userId, dreamId, supabase);
          break; // Success, exit retry loop
        } catch (storeError) {
          lastError = storeError as Error;
          console.error(`Background: Storage attempt ${attempt} failed:`, storeError);
          if (attempt < 3) {
            // Wait before retry (exponential backoff)
            await new Promise(resolve => setTimeout(resolve, 2000 * attempt));
          }
        }
      }
      
      if (permanentUrl) {
        await supabase
          .from('dreams')
          .update({ ai_video_url: permanentUrl })
          .eq('id', dreamId)
          .eq('user_id', userId);
        console.log("Background: Dream updated with permanent video URL:", permanentUrl);
      } else {
        // NEVER save temporary URLs - they expire and waste user's purchase
        console.error("Background: All storage attempts failed. NOT saving temporary URL to prevent expiration issues.", lastError);
        // Video generation succeeded but storage failed - user keeps their credit
        // They can try regenerating later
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
