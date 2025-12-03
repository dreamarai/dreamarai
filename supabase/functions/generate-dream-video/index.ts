import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const DEAPI_BASE_URL = "https://api.deapi.ai/api/v1/client";

// Convert base64 data URL to Blob
function base64ToBlob(base64DataUrl: string): Blob {
  const parts = base64DataUrl.split(',');
  const mimeMatch = parts[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const base64 = parts[1];
  const byteCharacters = atob(base64);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNumbers);
  return new Blob([byteArray], { type: mime });
}

// Poll for job completion
async function pollForResult(requestId: string, apiKey: string, maxWait = 600, interval = 5): Promise<any> {
  const start = Date.now();
  
  while ((Date.now() - start) / 1000 < maxWait) {
    const response = await fetch(`${DEAPI_BASE_URL}/request-status/${requestId}`, {
      headers: { "Authorization": `Bearer ${apiKey}` }
    });
    
    const data = await response.json();
    console.log(`Poll status for ${requestId}:`, data.status);
    
    if (data.status === "COMPLETED") {
      return data.result || data;
    } else if (data.status === "FAILED") {
      throw new Error(`Video generation failed: ${data.error || 'Unknown error'}`);
    }
    
    // Wait before next poll (exponential backoff)
    await new Promise(resolve => setTimeout(resolve, interval * 1000));
    interval = Math.min(interval * 1.3, 30);
  }
  
  throw new Error(`Video generation timed out after ${maxWait} seconds`);
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { imageUrl, prompt, userId, dreamId, videoLength = 5 } = await req.json();
    
    console.log("Starting video generation for dream:", dreamId);
    console.log("Image URL length:", imageUrl?.length || 0);
    console.log("Prompt:", prompt?.substring(0, 100));
    console.log("Video length:", videoLength);

    const DEAPI_API_KEY = Deno.env.get("DEAPI_API_KEY");
    if (!DEAPI_API_KEY) {
      throw new Error("DEAPI_API_KEY is not configured");
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify user has video feature unlocked, free videos remaining, or is premium/ultra
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('subscription_tier, video_feature_unlocked, free_videos_remaining')
      .eq('id', userId)
      .single();

    if (profileError) {
      console.error("Error fetching profile:", profileError);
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
        JSON.stringify({ 
          error: "No video credits remaining. Upgrade to premium or purchase video feature." 
        }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    console.log("User can generate video:", { 
      tier: profile.subscription_tier, 
      unlocked: profile.video_feature_unlocked,
      freeRemaining: freeVideosRemaining 
    });

    // Convert base64 image to blob
    if (!imageUrl || !imageUrl.startsWith('data:')) {
      throw new Error("Image must be a base64 data URL");
    }
    
    const imageBlob = base64ToBlob(imageUrl);
    console.log("Image blob size:", imageBlob.size, "bytes");

    // Calculate frames based on video length (30 fps minimum required by deAPI)
    const fps = 30;
    const frames = Math.min(videoLength * fps, 150); // Cap at 150 frames (5 sec at 30fps)

    // Build a cinematic prompt for video generation
    const videoPrompt = `Cinematic dream sequence: ${prompt}. Smooth, ethereal motion with dreamlike quality. Gentle camera movement.`;

    console.log("Submitting to deAPI img2video...");
    console.log("Frames:", frames, "FPS:", fps);

    // Create multipart form data
    const formData = new FormData();
    formData.append("prompt", videoPrompt);
    formData.append("first_frame_image", imageBlob, "dream-image.png");
    formData.append("model", "Ltxv_13B_0_9_8_Distilled_FP8");
    formData.append("width", "512");
    formData.append("height", "512");
    formData.append("frames", frames.toString());
    formData.append("fps", fps.toString());
    formData.append("steps", "20");
    formData.append("guidance", "7.5");
    formData.append("seed", Math.floor(Math.random() * 1000000).toString());

    // Submit video generation job to deAPI
    const submitResponse = await fetch(`${DEAPI_BASE_URL}/img2video`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${DEAPI_API_KEY}`,
        "Accept": "application/json",
      },
      body: formData,
    });

    if (!submitResponse.ok) {
      const errorText = await submitResponse.text();
      console.error("deAPI submit error:", submitResponse.status, errorText);
      throw new Error(`Failed to submit video job: ${errorText}`);
    }

    const submitData = await submitResponse.json();
    const requestId = submitData.request_id;
    
    console.log("Video job submitted, request_id:", requestId);

    // Poll for completion
    const result = await pollForResult(requestId, DEAPI_API_KEY);
    
    const videoUrl = result.video_url || result.output_url || result.output;
    console.log("Video generated successfully:", videoUrl);

    if (!videoUrl) {
      console.error("No video URL in result:", JSON.stringify(result, null, 2));
      throw new Error("No video URL returned from generation");
    }

    // Update dream with video URL if dreamId provided
    if (dreamId) {
      const { error: updateError } = await supabase
        .from('dreams')
        .update({ ai_video_url: videoUrl })
        .eq('id', dreamId)
        .eq('user_id', userId);

      if (updateError) {
        console.error("Error updating dream with video:", updateError);
        // Don't fail the request, just log the error
      } else {
        console.log("Dream updated with video URL");
      }
    }

    return new Response(
      JSON.stringify({ 
        success: true,
        videoUrl: videoUrl,
        requestId: requestId
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error in generate-dream-video:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Unknown error occurred" 
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
