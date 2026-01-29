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
// Includes automatic retry logic with exponential backoff
async function generateWithReplicate(
  imageUrl: string,
  prompt: string,
  videoLength: number,
  apiKey: string,
  tier: string,
  maxRetries: number = 3
): Promise<string> {
  console.log("Replicate: Starting Kling v2.1 Standard generation for tier:", tier, "requested length:", videoLength, "seconds");
  
  const replicate = new Replicate({ auth: apiKey });
  
  const videoPrompt = `Cinematic dream visualization: ${prompt}. Flowing, dynamic movement with surreal, ethereal quality. Smooth camera motion and subject animation.`;
  
  // Kling v2.1 supports 5s or 10s duration at 720p (standard) or 1080p (pro)
  const duration = videoLength >= 8 ? 10 : 5;
  
  let lastError: Error | null = null;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`Replicate: Attempt ${attempt}/${maxRetries} - Running Kling v2.1 Standard model with duration: ${duration}s`);
      
      const output = await replicate.run(
        "kwaivgi/kling-v2.1",
        {
          input: {
            start_image: imageUrl,
            prompt: videoPrompt,
            duration: duration,
            mode: "standard",
            negative_prompt: "blurry, low quality, distorted, ugly, deformed",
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
      
      if (videoUrl) {
        console.log(`Replicate: Success on attempt ${attempt}/${maxRetries}`);
        return videoUrl;
      }
      
      throw new Error("No video URL in Replicate response");
      
    } catch (error) {
      lastError = error as Error;
      console.error(`Replicate: Attempt ${attempt}/${maxRetries} failed:`, error);
      
      if (attempt < maxRetries) {
        // Exponential backoff: 5s, 10s, 20s
        const waitTime = 5000 * Math.pow(2, attempt - 1);
        console.log(`Replicate: Waiting ${waitTime / 1000}s before retry...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
      }
    }
  }
  
  throw new Error(`Kling video generation failed after ${maxRetries} attempts: ${lastError?.message || 'Unknown error'}`);
}

// Background task to generate video and update dream
// IMPORTANT: Credit consumption happens HERE after success, not before generation
async function generateVideoInBackground(
  imageUrl: string,
  prompt: string,
  userId: string,
  dreamId: string,
  videoLength: number,
  subscriptionTier: string,
  replicateKey: string,
  supabase: any,
  creditInfo: {
    isUsingFreeVideo: boolean;
    freeVideosRemaining: number;
    monthlyVideosUsed: number;
    hasPaidUnlock: boolean;
  }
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
        // SUCCESS: Update dream with video URL
        await supabase
          .from('dreams')
          .update({ ai_video_url: permanentUrl })
          .eq('id', dreamId)
          .eq('user_id', userId);
        console.log("Background: Dream updated with permanent video URL:", permanentUrl);
        
        // SUCCESS: NOW consume the credit (only after successful storage)
        if (creditInfo.isUsingFreeVideo) {
          // Ultra tier using free video - decrement free_videos_remaining and increment monthly usage
          await supabase
            .from("profiles")
            .update({ 
              monthly_videos_used: creditInfo.monthlyVideosUsed + 1,
              free_videos_remaining: creditInfo.freeVideosRemaining - 1
            })
            .eq("id", userId);
          console.log("Background: Credit consumed - Ultra free video, remaining:", creditInfo.freeVideosRemaining - 1);
        } else if (creditInfo.hasPaidUnlock) {
          // Paid video - reset the unlock flag
          await supabase
            .from("profiles")
            .update({ video_feature_unlocked: false })
            .eq("id", userId);
          console.log("Background: Credit consumed - Paid video unlock reset");
        }
      } else {
        // FAILURE: Storage failed - DO NOT consume credit
        console.error("Background: All storage attempts failed. NOT consuming credit - user can retry.", lastError);
      }
    } else {
      // FAILURE: No video URL - DO NOT consume credit
      console.error("Background: No video URL received. NOT consuming credit - user can retry.");
    }
  } catch (error) {
    // FAILURE: Generation error - DO NOT consume credit
    console.error("Background: Error generating video. NOT consuming credit - user can retry:", error);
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

    // Determine credit type but DON'T consume yet - consumption happens after success in background
    const isUsingFreeVideo = subscriptionTier === 'ultra' && freeVideosRemaining > 0 && !profile.video_feature_unlocked;
    const hasPaidUnlock = profile.video_feature_unlocked === true;
    
    console.log("Credit info - isUsingFreeVideo:", isUsingFreeVideo, "hasPaidUnlock:", hasPaidUnlock);

    // Start background task with credit info - credit will be consumed ONLY on success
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
        supabase,
        {
          isUsingFreeVideo,
          freeVideosRemaining,
          monthlyVideosUsed,
          hasPaidUnlock
        }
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
