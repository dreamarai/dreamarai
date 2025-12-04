import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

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

// Poll for job completion
async function pollForResult(requestId: string, apiKey: string, maxWait = 600, interval = 5): Promise<any> {
  const start = Date.now();
  
  while ((Date.now() - start) / 1000 < maxWait) {
    const response = await fetch(`${DEAPI_BASE_URL}/request-status/${requestId}`, {
      headers: { "Authorization": `Bearer ${apiKey}` }
    });
    
    const responseData = await response.json();
    console.log(`Poll status for ${requestId}:`, JSON.stringify(responseData));
    
    // deAPI wraps response in 'data' object
    const data = responseData.data || responseData;
    const status = (data.status || '').toLowerCase();
    
    // Handle completed states: "done", "completed", "complete", "success"
    if (status === "done" || status === "completed" || status === "complete" || status === "success") {
      console.log("Video generation completed! Status:", status);
      // Return the result_url or other video URL fields
      return {
        video_url: data.result_url || data.video_url || data.output_url || data.output,
        ...data
      };
    } else if (status === "failed" || status === "error" || status === "failure") {
      throw new Error(`Video generation failed: ${data.error || data.message || 'Unknown error'}`);
    }
    
    // Still processing - log progress if available
    if (data.progress !== undefined) {
      console.log(`Progress: ${data.progress}%`);
    }
    
    await new Promise(resolve => setTimeout(resolve, interval * 1000));
    interval = Math.min(interval * 1.3, 30);
  }
  
  throw new Error(`Video generation timed out after ${maxWait} seconds`);
}

// Background task to generate video and update dream
async function generateVideoInBackground(
  imageBlob: Blob,
  prompt: string,
  userId: string,
  dreamId: string,
  videoLength: number,
  apiKey: string,
  supabase: any
) {
  try {
    const fps = 30;
    const frames = Math.min(videoLength * fps, 120);
    const videoPrompt = `Cinematic dream sequence: ${prompt}. Smooth, ethereal motion with dreamlike quality.`;

    console.log("Background: Submitting to deAPI with frames:", frames, "fps:", fps);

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
    console.log("Background: deAPI raw response:", responseText);

    if (!submitResponse.ok) {
      console.error("Background: deAPI error:", submitResponse.status, responseText);
      return;
    }

    let submitData;
    try {
      submitData = JSON.parse(responseText);
    } catch (e) {
      console.error("Background: Failed to parse deAPI response:", e);
      return;
    }

    console.log("Background: deAPI parsed response:", JSON.stringify(submitData));

    // Try different possible field names for request ID (deAPI wraps in 'data' object)
    const responseData = submitData.data || submitData;
    const requestId = responseData.request_id || responseData.requestId || responseData.id || responseData.task_id || responseData.job_id;
    
    if (!requestId) {
      // Check if video URL is directly in response (synchronous mode)
      const directVideoUrl = submitData.video_url || submitData.output_url || submitData.output || submitData.result?.video_url;
      if (directVideoUrl && dreamId) {
        console.log("Background: Direct video URL received, storing permanently...");
        try {
          const permanentUrl = await downloadAndStoreVideo(directVideoUrl, userId, dreamId, supabase);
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
            .update({ ai_video_url: directVideoUrl })
            .eq('id', dreamId)
            .eq('user_id', userId);
        }
        return;
      }
      
      console.error("Background: No request_id or video URL in response. Full response:", JSON.stringify(submitData));
      return;
    }

    console.log("Background: Job submitted, request_id:", requestId);

    const result = await pollForResult(requestId, apiKey);
    console.log("Background: Poll result:", JSON.stringify(result));
    
    const temporaryVideoUrl = result.video_url || result.output_url || result.output || result.result?.video_url;

    if (temporaryVideoUrl && dreamId) {
      console.log("Background: Video ready, downloading and storing permanently...");
      try {
        const permanentUrl = await downloadAndStoreVideo(temporaryVideoUrl, userId, dreamId, supabase);
        await supabase
          .from('dreams')
          .update({ ai_video_url: permanentUrl })
          .eq('id', dreamId)
          .eq('user_id', userId);
        console.log("Background: Dream updated with permanent video URL:", permanentUrl);
      } catch (storeError) {
        console.error("Background: Failed to store video permanently, using temporary URL:", storeError);
        // Fallback to temporary URL if storage fails
        await supabase
          .from('dreams')
          .update({ ai_video_url: temporaryVideoUrl })
          .eq('id', dreamId)
          .eq('user_id', userId);
      }
    } else {
      console.error("Background: No video URL in result:", JSON.stringify(result));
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
    // Extract user from JWT token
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

    // Verify the JWT and get user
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
    console.log("Image URL type:", imageUrl?.startsWith('data:') ? 'base64' : 'storage URL');

    const DEAPI_API_KEY = Deno.env.get("DEAPI_API_KEY");
    if (!DEAPI_API_KEY) {
      throw new Error("DEAPI_API_KEY is not configured");
    }

    // Verify user can generate video
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('subscription_tier, video_feature_unlocked, free_videos_remaining')
      .eq('id', userId)
      .single();

    if (profileError) {
      throw new Error("Failed to fetch user profile");
    }

    const freeVideosRemaining = profile.free_videos_remaining ?? 0;
    const canGenerateVideo = 
      profile.video_feature_unlocked || 
      freeVideosRemaining > 0 ||
      profile.subscription_tier === 'premium' || 
      profile.subscription_tier === 'ultra';

    if (!canGenerateVideo) {
      return new Response(
        JSON.stringify({ error: "No video credits remaining." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate image URL
    if (!imageUrl) {
      throw new Error("Image URL is required");
    }
    
    // Fetch image - handle both storage URLs and base64
    let imageBlob: Blob;
    if (imageUrl.startsWith('data:')) {
      // Legacy base64 handling (shouldn't happen for new images)
      console.log("Converting base64 to blob (legacy)");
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
      // Fetch from storage URL
      imageBlob = await fetchImageAsBlob(imageUrl);
    }
    
    console.log("Image blob size:", imageBlob.size);

    // Decrement free videos immediately for non-ultra users
    if (profile.subscription_tier !== 'ultra') {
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
      generateVideoInBackground(imageBlob, prompt, userId, dreamId, videoLength, DEAPI_API_KEY, supabase)
    );

    return new Response(
      JSON.stringify({ 
        success: true,
        message: "Video generation started. Check back in a few minutes.",
        status: "processing"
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