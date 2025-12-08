import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import Replicate from "https://esm.sh/replicate@0.25.2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const DEAPI_BASE_URL = "https://api.deapi.ai/api/v1/client";

// Fetch image from URL and convert to Blob
async function fetchImageAsBlob(imageUrl: string): Promise<Blob> {
  console.log("Fetching image from URL:", imageUrl.substring(0, 100));
  
  const response = await fetch(imageUrl);
  if (!response.ok) {
    throw new Error(`Failed to fetch image: ${response.status} ${response.statusText}`);
  }
  
  const arrayBuffer = await response.arrayBuffer();
  const contentType = response.headers.get('content-type') || 'image/png';
  
  console.log("Image fetched successfully, size:", arrayBuffer.byteLength, "type:", contentType);
  return new Blob([arrayBuffer], { type: contentType });
}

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

// Poll for deAPI job completion
async function pollDeAPIForResult(requestId: string, apiKey: string, maxWait = 600, interval = 5): Promise<any> {
  const start = Date.now();
  
  while ((Date.now() - start) / 1000 < maxWait) {
    const response = await fetch(`${DEAPI_BASE_URL}/request-status/${requestId}`, {
      headers: { "Authorization": `Bearer ${apiKey}` }
    });
    
    const responseData = await response.json();
    console.log(`Poll status for ${requestId}:`, JSON.stringify(responseData));
    
    const data = responseData.data || responseData;
    const status = (data.status || '').toLowerCase();
    
    if (status === "done" || status === "completed" || status === "complete" || status === "success") {
      console.log("Video generation completed! Status:", status);
      return {
        video_url: data.result_url || data.video_url || data.output_url || data.output,
        ...data
      };
    } else if (status === "failed" || status === "error" || status === "failure") {
      throw new Error(`Video generation failed: ${data.error || data.message || 'Unknown error'}`);
    }
    
    if (data.progress !== undefined) {
      console.log(`Progress: ${data.progress}%`);
    }
    
    await new Promise(resolve => setTimeout(resolve, interval * 1000));
    interval = Math.min(interval * 1.3, 30);
  }
  
  throw new Error(`Video generation timed out after ${maxWait} seconds`);
}

// Generate video using deAPI (LTX model) - for FREE tier
async function generateWithDeAPI(
  imageBlob: Blob,
  prompt: string,
  videoLength: number,
  apiKey: string
): Promise<string> {
  const fps = 30;
  const frames = Math.min(videoLength * fps, 120);
  const videoPrompt = `Cinematic dream sequence: ${prompt}. Smooth, ethereal motion with dreamlike quality.`;

  console.log("deAPI: Submitting with frames:", frames, "fps:", fps);

  const formData = new FormData();
  formData.append("prompt", videoPrompt);
  formData.append("first_frame_image", imageBlob, "dream-image.png");
  formData.append("model", "Ltxv_13B_0_9_8_Distilled_FP8");
  formData.append("width", "512");
  formData.append("height", "512");
  formData.append("frames", frames.toString());
  formData.append("fps", fps.toString());
  formData.append("steps", "1");
  formData.append("guidance", "7.5");
  formData.append("seed", Math.floor(Math.random() * 1000000).toString());

  const submitResponse = await fetch(`${DEAPI_BASE_URL}/img2video`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Accept": "application/json",
    },
    body: formData,
  });

  const responseText = await submitResponse.text();
  console.log("deAPI raw response:", responseText);

  if (!submitResponse.ok) {
    throw new Error(`deAPI error: ${submitResponse.status} ${responseText}`);
  }

  const submitData = JSON.parse(responseText);
  const responseData = submitData.data || submitData;
  const requestId = responseData.request_id || responseData.requestId || responseData.id || responseData.task_id || responseData.job_id;
  
  // Check for direct video URL
  const directVideoUrl = submitData.video_url || submitData.output_url || submitData.output || submitData.result?.video_url;
  if (directVideoUrl) {
    return directVideoUrl;
  }
  
  if (!requestId) {
    throw new Error("No request_id or video URL in deAPI response");
  }

  console.log("deAPI job submitted, request_id:", requestId);
  const result = await pollDeAPIForResult(requestId, apiKey);
  
  return result.video_url || result.output_url || result.output || result.result?.video_url;
}

// Generate video using Replicate Wan 2.2 - for PREMIUM/ULTRA tier
async function generateWithReplicate(
  imageUrl: string,
  prompt: string,
  videoLength: number,
  apiKey: string,
  tier: string
): Promise<string> {
  console.log("Replicate: Starting Wan 2.2 generation for tier:", tier);
  
  const replicate = new Replicate({ auth: apiKey });
  
  const videoPrompt = `Cinematic dream visualization: ${prompt}. Flowing, dynamic movement with surreal, ethereal quality. Smooth camera motion and subject animation.`;
  
  console.log("Replicate: Running Wan 2.2 model with prompt:", videoPrompt.substring(0, 100));
  
  // Use Wan 2.2 image-to-video model
  // wan-video/wan-2.2-i2v-fast for fast generation with actual motion
  const output = await replicate.run(
    "wan-video/wan-2.2-i2v-fast",
    {
      input: {
        image: imageUrl,
        prompt: videoPrompt,
        max_frames: Math.min(videoLength * 16, 81), // Wan 2.2 uses 16fps, max 81 frames
        enable_safety_checker: false,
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
  imageBlob: Blob,
  imageUrl: string,
  prompt: string,
  userId: string,
  dreamId: string,
  videoLength: number,
  subscriptionTier: string,
  useFreeDeAPI: boolean,
  deapiKey: string,
  replicateKey: string | undefined,
  supabase: any
) {
  try {
    let videoUrl: string;
    
    // Choose provider: deAPI for free videos, Replicate for all paid videos
    if (useFreeDeAPI) {
      // Free deAPI video (basic camera pan)
      console.log("Background: Using deAPI for FREE video credit");
      videoUrl = await generateWithDeAPI(imageBlob, prompt, videoLength, deapiKey);
    } else {
      // All paid videos use Replicate Wan 2.2 - real motion
      if (!replicateKey) {
        console.error("Background: REPLICATE_API_KEY not configured, falling back to deAPI");
        videoUrl = await generateWithDeAPI(imageBlob, prompt, videoLength, deapiKey);
      } else {
        console.log("Background: Using Replicate Wan 2.2 for PAID video");
        videoUrl = await generateWithReplicate(imageUrl, prompt, videoLength, replicateKey, subscriptionTier);
      }
    }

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

    const DEAPI_API_KEY = Deno.env.get("DEAPI_API_KEY");
    const REPLICATE_API_KEY = Deno.env.get("REPLICATE_API_KEY");
    
    if (!DEAPI_API_KEY) {
      throw new Error("DEAPI_API_KEY is not configured");
    }

    // Verify user can generate video and get their tier
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('subscription_tier, video_feature_unlocked, free_videos_remaining')
      .eq('id', userId)
      .single();

    if (profileError) {
      throw new Error("Failed to fetch user profile");
    }

    const subscriptionTier = profile.subscription_tier || 'free';
    const freeVideosRemaining = profile.free_videos_remaining ?? 0;
    const canGenerateVideo = 
      profile.video_feature_unlocked || 
      freeVideosRemaining > 0 ||
      subscriptionTier === 'premium' || 
      subscriptionTier === 'ultra';

    if (!canGenerateVideo) {
      return new Response(
        JSON.stringify({ error: "No video credits remaining." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Determine if this is a free deAPI video (free user using free_videos_remaining)
    const useFreeDeAPI = subscriptionTier === 'free' && freeVideosRemaining > 0 && !profile.video_feature_unlocked;
    console.log("User tier:", subscriptionTier, "- Using free deAPI:", useFreeDeAPI, "- Provider:", useFreeDeAPI ? 'deAPI (LTX)' : 'Replicate (Wan 2.2)');

    if (!imageUrl) {
      throw new Error("Image URL is required");
    }
    
    // Fetch image for deAPI (needs blob)
    let imageBlob: Blob;
    if (imageUrl.startsWith('data:')) {
      const parts = imageUrl.split(',');
      const mimeMatch = parts[0].match(/:(.*?);/);
      const mime = mimeMatch ? mimeMatch[1] : 'image/png';
      const base64 = parts[1];
      const byteCharacters = atob(base64);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      imageBlob = new Blob([byteArray], { type: mime });
    } else {
      imageBlob = await fetchImageAsBlob(imageUrl);
    }
    
    console.log("Image blob size:", imageBlob.size);

    // Decrement free videos for non-ultra users
    if (subscriptionTier !== 'ultra') {
      if (freeVideosRemaining > 0 && !profile.video_feature_unlocked) {
        await supabase
          .from("profiles")
          .update({ free_videos_remaining: freeVideosRemaining - 1 })
          .eq("id", userId);
      } else if (profile.video_feature_unlocked) {
        await supabase
          .from("profiles")
          .update({ video_feature_unlocked: false })
          .eq("id", userId);
      }
    }

    // Start background task and return immediately
    // @ts-ignore - EdgeRuntime is available in Supabase Edge Functions
    EdgeRuntime.waitUntil(
      generateVideoInBackground(
        imageBlob, 
        imageUrl,
        prompt, 
        userId, 
        dreamId, 
        videoLength, 
        subscriptionTier,
        useFreeDeAPI,
        DEAPI_API_KEY, 
        REPLICATE_API_KEY,
        supabase
      )
    );

    const providerInfo = useFreeDeAPI 
      ? "Using basic video generation" 
      : "Using cinematic AI video with real motion";

    return new Response(
      JSON.stringify({ 
        success: true,
        message: `Video generation started. ${providerInfo}. Check back in a few minutes.`,
        status: "processing",
        provider: subscriptionTier === 'free' ? 'basic' : 'premium'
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
