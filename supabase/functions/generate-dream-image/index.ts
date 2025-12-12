import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// Helper function to upload base64 image to storage and return URL
async function uploadImageToStorage(
  supabase: any,
  base64Data: string,
  userId: string,
  fileName: string
): Promise<string> {
  // Extract base64 content
  const base64Content = base64Data.replace(/^data:image\/\w+;base64,/, '');
  const binaryData = Uint8Array.from(atob(base64Content), c => c.charCodeAt(0));
  
  const filePath = `${userId}/${fileName}`;
  
  const { data, error } = await supabase.storage
    .from('dream-images')
    .upload(filePath, binaryData, {
      contentType: 'image/png',
      upsert: true
    });

  if (error) {
    console.error("Storage upload error:", error);
    throw new Error(`Failed to upload image: ${error.message}`);
  }

  // Get public URL
  const { data: { publicUrl } } = supabase.storage
    .from('dream-images')
    .getPublicUrl(filePath);

  return publicUrl;
}

// Apply watermark using AI image editing
async function applyWatermarkWithAI(
  base64Image: string,
  lovableApiKey: string
): Promise<string> {
  console.log("Applying watermark via AI...");
  
  const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${lovableApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash-image-preview",
      messages: [{
        role: "user",
        content: [
          {
            type: "text",
            text: "Add a subtle watermark text 'dreamarai' in small, semi-transparent white text at the bottom center of this image. The watermark should be visible but not intrusive - about 30% opacity. Keep the rest of the image exactly the same."
          },
          {
            type: "image_url",
            image_url: { url: base64Image }
          }
        ]
      }],
      modalities: ["image", "text"]
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error("Watermark AI error:", response.status, errText);
    throw new Error("Failed to apply watermark");
  }

  const data = await response.json();
  const watermarkedImage = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
  
  if (!watermarkedImage) {
    throw new Error("No watermarked image in response");
  }
  
  console.log("Watermark applied successfully via AI");
  return watermarkedImage;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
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

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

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
    const { dreamText, emotion, tags, style, faceData, generateVideo, videoLength, hasPaidFace, hasExtraDreamCredit } = await req.json();
    
    // Support legacy faceUrls format for backwards compatibility
    const faces: { url: string; name: string | null; number: number }[] = faceData || [];
    const faceUrls = faces.map(f => f.url);
    
    console.log("Generating dream image for user:", userId);
    console.log("Dream text:", dreamText);
    console.log("Emotion:", emotion);
    console.log("Style:", style);
    console.log("Face data:", faces.length, "faces with numbers");
    console.log("Has paid face:", hasPaidFace);
    console.log("Has extra dream credit:", hasExtraDreamCredit);

    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    // OpenAI is now optional backup - Lovable AI is primary

    // Get user's profile and subscription tier
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("subscription_tier, monthly_generations_used, monthly_reset_date, face_feature_unlocked, sex, ethnicity, avatar_url, monthly_face_insertions_used, streak_face_insertions, daily_face_insertions_used, last_face_insertion_date, extra_images")
      .eq("id", userId)
      .single();

    if (profileError) {
      console.error("Profile error:", profileError);
      throw new Error("Could not fetch user profile");
    }

    const tier = profile.subscription_tier || "free";
    const extraImages = (profile.extra_images as number) || 0;
    
    // Define limits per tier (MONTHLY)
    const limits: Record<string, number> = {
      free: 30,
      premium: 100,
      ultra: 999999, // Unlimited (fair use)
    };

    const monthlyUsed = profile.monthly_generations_used || 0;
    const monthlyLimit = limits[tier];
    const totalAvailable = monthlyLimit + extraImages;

    // Check generation limits (except for ultra)
    if (tier !== "ultra" && monthlyUsed >= totalAvailable) {
      return new Response(
        JSON.stringify({
          error: "Generation limit reached",
          message: `You've used all your images. Purchase more to continue generating!`,
        }),
        {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Deduct from extra_images if over monthly limit
    const useExtraImage = tier !== "ultra" && monthlyUsed >= monthlyLimit && extraImages > 0;

    // Build the dream image prompt based on style and emotion
    const emotionDescriptors: Record<string, string> = {
      happy: "bright natural lighting, warm golden hour tones, joyful atmosphere",
      calm: "soft diffused lighting, peaceful ambiance, serene natural colors",
      neutral: "balanced natural lighting, clear and realistic",
      sad: "overcast lighting, muted natural colors, melancholic mood",
      scary: "dramatic shadows, intense contrast, moody atmosphere",
    };

    const emotionDesc = emotionDescriptors[emotion as string] || "natural lighting";
    
    // Check if user has free streak face insertions (free tier only)
    const hasStreakFaces = tier === "free" && (profile.streak_face_insertions || 0) > 0;
    
    // Check if Premium user has daily free face insertions remaining (3 per day)
    const today = new Date().toISOString().split('T')[0];
    const lastFaceDate = profile.last_face_insertion_date;
    const dailyFaceCount = lastFaceDate === today ? (profile.daily_face_insertions_used || 0) : 0;
    const hasPremiumDailyFaces = tier === "premium" && dailyFaceCount < 3;
    
    // Determine if face insertion is allowed
    const canUseFace = faceUrls && faceUrls.length > 0 && (
      tier === "ultra" || // Ultra gets unlimited free face insertion
      hasPaidFace || // User paid for face bolt-on
      profile.face_feature_unlocked || // Legacy unlock
      hasStreakFaces || // Free user with streak-earned faces
      hasPremiumDailyFaces // Premium user with daily free faces remaining
    );

    // If using streak face insertion (free tier), decrement the counter
    if (canUseFace && hasStreakFaces && !hasPaidFace && !profile.face_feature_unlocked && tier === "free") {
      console.log("Using streak face insertion, decrementing counter");
      await supabase
        .from("profiles")
        .update({ streak_face_insertions: (profile.streak_face_insertions || 1) - 1 })
        .eq("id", userId);
    }
    
    // If using Premium daily face insertion, increment the daily counter
    if (canUseFace && tier === "premium" && hasPremiumDailyFaces && !hasPaidFace && !profile.face_feature_unlocked) {
      console.log("Using Premium daily face insertion, incrementing counter");
      const newDailyCount = lastFaceDate === today ? dailyFaceCount + 1 : 1;
      await supabase
        .from("profiles")
        .update({ 
          daily_face_insertions_used: newDailyCount,
          last_face_insertion_date: today
        })
        .eq("id", userId);
    }

    const tagString = tags && tags.length > 0 ? `Include these elements: ${tags.join(", ")}. ` : "";
    
    // Build person description from profile if no face images
    let personDescription = "";
    if (profile.sex || profile.ethnicity) {
      const sexDesc = profile.sex && profile.sex !== "prefer_not_to_say" ? profile.sex : "";
      const ethnicityDesc = profile.ethnicity && profile.ethnicity !== "prefer_not_to_say" 
        ? profile.ethnicity.replace(/_/g, " ") 
        : "";
      
      if (sexDesc || ethnicityDesc) {
        const personTraits = [sexDesc, ethnicityDesc].filter(Boolean).join(" ");
        personDescription = `If a person appears in this dream, depict them as a ${personTraits} individual. `;
      }
    }

    let imageData: string | undefined;
    let usedModel = "lovable-ai";

    // Always try Lovable AI first (free usage included)
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    
    if (LOVABLE_API_KEY) {
      let stylePrompt: string;
      if (style === "real") {
        stylePrompt = `Photorealistic professional photography, ultra high resolution, ${emotionDesc}. Real photograph with natural colors and authentic lighting.`;
      } else if (style === "cartoon") {
        stylePrompt = `Bold cartoon illustration style, vibrant saturated colors, clean lines, exaggerated features, playful and expressive, ${emotionDesc}. Modern cartoon art with thick outlines and flat colors.`;
      } else {
        // Default: animated (Disney/Pixar dreamy style)
        stylePrompt = `Beautiful artistic animated illustration in Pixar/Disney style, dreamy and ethereal, soft glowing lighting, magical atmosphere, whimsical and fantastical, ${emotionDesc}. High quality digital art with painterly textures.`;
      }
      
      // Build the prompt based on whether we have faces
      let fullPrompt: string;
      const messageContent: any[] = [];
      
      if (canUseFace && faceUrls && faceUrls.length > 0) {
        console.log("Using Lovable AI with face reference:", faceUrls.length, "faces");
        
        // Build numbered face reference instructions
        let faceReferenceList = "";
        if (faces.length > 1) {
          faceReferenceList = faces.map(f => {
            const label = f.name ? `Person (${f.number}) - "${f.name}"` : `Person (${f.number})`;
            return label;
          }).join(", ");
        }
        
        // Strong face likeness instructions - be very explicit about maintaining exact facial features
        const faceInstruction = faceUrls.length === 1 
          ? `CRITICAL: Generate an image where the person has the EXACT same face as shown in the reference photo. 
             You MUST preserve: exact eye shape, eye color, nose shape, lip shape, face shape, skin tone, eyebrow shape, and all distinctive facial features.
             The person in the generated image must be immediately recognizable as the same individual from the reference photo.
             This is a face swap/insertion - maintain perfect facial likeness.`
          : `CRITICAL: Generate an image with exactly ${faceUrls.length} distinct people.
             The reference face images are provided in order: ${faceReferenceList}.
             
             IMPORTANT NUMBERING: In the description below, references like (1), (2), (3) correspond to the face images in order.
             - Face reference image #1 = Person (1)
             - Face reference image #2 = Person (2)
             - And so on...
             
             Each person MUST have the EXACT same face as their corresponding reference photo.
             Preserve for each person: exact eye shape, eye color, nose shape, lip shape, face shape, skin tone, eyebrow shape, and all distinctive facial features.
             Each person must be immediately recognizable as the same individual from their reference photo.
             This is a face swap/insertion - maintain perfect facial likeness for all ${faceUrls.length} people.`;
        
        fullPrompt = `${faceInstruction}

Scene description: ${dreamText}. ${tagString}

Style: ${stylePrompt}`;
        
        // Put face images FIRST for better attention, then the text instruction
        for (let i = 0; i < faceUrls.length; i++) {
          messageContent.push({
            type: "image_url",
            image_url: { url: faceUrls[i] }
          });
        }
        messageContent.push({ type: "text", text: fullPrompt });
      } else {
        console.log("Using Lovable AI for image generation (no faces)");
        fullPrompt = `Dream visualization: ${dreamText}. ${personDescription}${tagString}${stylePrompt}`;
        messageContent.push({ type: "text", text: fullPrompt });
      }
      
      console.log("Lovable AI prompt:", fullPrompt.substring(0, 300) + "...");
      
      // Use the newer model for better face likeness when faces are provided
      const imageModel = canUseFace && faceUrls && faceUrls.length > 0
        ? "google/gemini-3-pro-image-preview"  // Better for face reference/likeness
        : "google/gemini-2.5-flash-image-preview";
      
      console.log("Using Lovable AI model:", imageModel);
      
      // Try up to 4 times for face images (they can be temperamental)
      const maxAttempts = canUseFace && faceUrls?.length > 0 ? 4 : 1;
      
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          console.log(`Lovable AI attempt ${attempt}/${maxAttempts}...`);
          
          const lovableResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${LOVABLE_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: imageModel,
              messages: [{ role: "user", content: messageContent }],
              modalities: ["image", "text"]
            }),
          });

          if (lovableResponse.ok) {
            const lovableData = await lovableResponse.json();
            const generatedImage = lovableData.choices?.[0]?.message?.images?.[0]?.image_url?.url;
            
            if (generatedImage) {
              console.log("Lovable AI image generated successfully on attempt", attempt);
              imageData = generatedImage;
              break; // Success, exit retry loop
            } else {
              console.log("Lovable AI response had no image on attempt", attempt);
            }
          } else {
            const errText = await lovableResponse.text();
            console.log("Lovable AI image generation failed on attempt", attempt, ":", lovableResponse.status, errText);
          }
        } catch (e) {
          console.error("Lovable AI error on attempt", attempt, ":", e);
        }
        
        // Small delay before retry
        if (attempt < maxAttempts) {
          await new Promise(r => setTimeout(r, 1500));
        }
      }
      
      // If Gemini failed for face images, try Replicate face-swap as backup
      if (!imageData && canUseFace && faceUrls && faceUrls.length > 0) {
        console.log("Gemini face generation failed, trying Replicate face-swap...");
        
        const REPLICATE_API_KEY = Deno.env.get("REPLICATE_API_KEY");
        if (REPLICATE_API_KEY) {
          try {
            // First generate a base image without face using Gemini
            const basePrompt = `${dreamText}. ${tagString}${style === "real" 
              ? `Photorealistic professional photography, ultra high resolution, ${emotionDesc}. Real photograph showing a person from the front, clear face visible.`
              : `Beautiful artistic animated illustration, dreamy and vibrant colors, ${emotionDesc}. High quality digital art showing a person from the front, clear face visible.`}`;
            
            console.log("Generating base image for face-swap...");
            const baseResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
              method: "POST",
              headers: {
                "Authorization": `Bearer ${LOVABLE_API_KEY}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                model: "google/gemini-2.5-flash-image-preview",
                messages: [{ role: "user", content: basePrompt }],
                modalities: ["image", "text"]
              }),
            });
            
            if (baseResponse.ok) {
              const baseData = await baseResponse.json();
              const baseImage = baseData.choices?.[0]?.message?.images?.[0]?.image_url?.url;
              
              if (baseImage) {
                console.log("Base image generated, running face-swap with Replicate...");
                
                // Use Replicate's face-swap model
                const replicateResponse = await fetch("https://api.replicate.com/v1/predictions", {
                  method: "POST",
                  headers: {
                    "Authorization": `Token ${REPLICATE_API_KEY}`,
                    "Content-Type": "application/json",
                  },
                  body: JSON.stringify({
                    version: "cdingram/face-swap:d1d6ea8c8be89d664a07a457526f7128109dee7030fdac424788d762c71ed111",
                    input: {
                      swap_image: faceUrls[0], // Source face to use
                      target_image: baseImage, // Target image to swap face into
                    }
                  }),
                });
                
                if (replicateResponse.ok) {
                  const prediction = await replicateResponse.json();
                  console.log("Replicate prediction started:", prediction.id);
                  
                  // Poll for completion (max 60 seconds)
                  let result = prediction;
                  let pollCount = 0;
                  const maxPolls = 30;
                  
                  while (result.status !== "succeeded" && result.status !== "failed" && pollCount < maxPolls) {
                    await new Promise(r => setTimeout(r, 2000));
                    pollCount++;
                    
                    const pollResponse = await fetch(`https://api.replicate.com/v1/predictions/${prediction.id}`, {
                      headers: { "Authorization": `Token ${REPLICATE_API_KEY}` },
                    });
                    
                    if (pollResponse.ok) {
                      result = await pollResponse.json();
                      console.log("Replicate poll", pollCount, "- status:", result.status);
                    }
                  }
                  
                  if (result.status === "succeeded" && result.output) {
                    console.log("Replicate face-swap successful!");
                    // Replicate returns a URL, we need to fetch and convert to base64
                    const swappedImageUrl = Array.isArray(result.output) ? result.output[0] : result.output;
                    const imgResponse = await fetch(swappedImageUrl);
                    if (imgResponse.ok) {
                      const imgBuffer = await imgResponse.arrayBuffer();
                      const base64 = btoa(String.fromCharCode(...new Uint8Array(imgBuffer)));
                      imageData = `data:image/png;base64,${base64}`;
                      usedModel = "replicate-face-swap";
                    }
                  } else {
                    console.error("Replicate face-swap failed or timed out:", result.status, result.error);
                  }
                } else {
                  const errText = await replicateResponse.text();
                  console.error("Replicate API error:", replicateResponse.status, errText);
                }
              }
            }
          } catch (e) {
            console.error("Replicate face-swap error:", e);
          }
        } else {
          console.log("REPLICATE_API_KEY not configured, skipping face-swap fallback");
        }
      }
    }

    // Fallback to OpenAI if Lovable AI didn't work and OpenAI key is available
    if (!imageData && OPENAI_API_KEY) {
      console.log("Lovable AI failed, using OpenAI as backup...");
      
      // Build prompt for OpenAI (no face reference capability)
      let prompt: string;
      
      if (style === "real") {
        prompt = `${dreamText}. ${personDescription}${tagString}Photorealistic professional photography, ultra high resolution, ${emotionDesc}. Real photograph with natural colors and authentic lighting.`;
      } else {
        prompt = `${dreamText}. ${personDescription}${tagString}Beautiful artistic animated illustration in Pixar/Disney style, dreamy and vibrant colors, imaginative and fantastical, ${emotionDesc}. High quality digital art.`;
      }

      console.log("OpenAI image prompt:", prompt.substring(0, 500) + "...");

      // Use lower quality for free tier (faster generation)
      const imageQuality = tier === "free" ? "low" : "high";
      console.log("Image quality for tier", tier, ":", imageQuality);

      // Generate image with OpenAI - try gpt-image-1, fallback to dall-e-3 if 403
      let response = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-image-1",
          prompt: prompt,
          n: 1,
          size: "1024x1024",
          quality: imageQuality
        }),
      });

      // If gpt-image-1 fails with 403 (org verification), fallback to dall-e-3
      if (response.status === 403) {
        console.log("gpt-image-1 returned 403, falling back to dall-e-3...");
        usedModel = "dall-e-3";
        
        // dall-e-3 only supports 1024x1024, 1792x1024, 1024x1792 - use 1024x1024 for all
        response = await fetch("https://api.openai.com/v1/images/generations", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${OPENAI_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "dall-e-3",
            prompt: prompt,
            n: 1,
            size: "1024x1024",
            quality: tier === "free" ? "standard" : "hd",
            response_format: "b64_json"
          }),
        });
      }

      if (!response.ok) {
        const errorText = await response.text();
        console.error("OpenAI error:", response.status, errorText);
        
        // Check if it's a moderation block - fallback to Lovable AI
        if (errorText.includes("moderation_blocked") || errorText.includes("safety system")) {
          console.log("OpenAI moderation blocked, falling back to Lovable AI...");
          
          if (LOVABLE_API_KEY) {
            // Create a sanitized prompt for Lovable AI
            const sanitizedPrompt = style === "real" 
              ? `Dream visualization: ${dreamText}. ${tagString}Photorealistic professional photography, ultra high resolution, ${emotionDesc}. Natural colors and authentic lighting.`
              : `Dream visualization: ${dreamText}. ${tagString}Beautiful artistic animated illustration in Pixar/Disney style, dreamy and vibrant colors, imaginative and fantastical, ${emotionDesc}. High quality digital art.`;
            
            try {
              const lovableFallback = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
                method: "POST",
                headers: {
                  "Authorization": `Bearer ${LOVABLE_API_KEY}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  model: "google/gemini-2.5-flash-image-preview",
                  messages: [{ role: "user", content: sanitizedPrompt }],
                  modalities: ["image", "text"]
                }),
              });

              if (lovableFallback.ok) {
                const lovableData = await lovableFallback.json();
                const generatedImage = lovableData.choices?.[0]?.message?.images?.[0]?.image_url?.url;
                
                if (generatedImage) {
                  console.log("Lovable AI fallback successful");
                  imageData = generatedImage;
                  usedModel = "lovable-ai-fallback";
                }
              } else {
                console.error("Lovable AI fallback failed:", await lovableFallback.text());
              }
            } catch (e) {
              console.error("Lovable AI fallback error:", e);
            }
          }
          
          // If fallback didn't work, return user-friendly error
          if (!imageData!) {
            return new Response(
              JSON.stringify({ 
                error: "Content moderation", 
                message: "Your dream description couldn't be visualized. Try rephrasing it without specific names of real people or teams."
              }),
              {
                status: 400,
                headers: { ...corsHeaders, "Content-Type": "application/json" },
              }
            );
          }
        } else if (response.status === 429) {
          return new Response(
            JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
            {
              status: 429,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        } else if (response.status === 402 || response.status === 401) {
          return new Response(
            JSON.stringify({ error: "OpenAI API error. Please check your API key and credits." }),
            {
              status: 402,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        } else {
          throw new Error(`OpenAI error: ${response.status} - ${errorText}`);
        }
      }

      // Only parse response if we don't have imageData from fallback
      if (!imageData!) {
        const data = await response.json();
        console.log("OpenAI response received, model used:", usedModel);
        
        // Extract the generated image from the response
        const base64Image = data.data?.[0]?.b64_json;
        
        if (!base64Image) {
          console.error("No image in response:", JSON.stringify(data, null, 2));
          throw new Error("No image generated in response");
        }
        
        imageData = `data:image/png;base64,${base64Image}`;
      }
    }
    
    // If no image was generated by any method, return error
    if (!imageData) {
      return new Response(
        JSON.stringify({ 
          error: "Image generation failed", 
          message: "Could not generate image. Please try again."
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("Image generated successfully (base64 length:", imageData.length, ")");

    const timestamp = Date.now();
    const hasWatermark = tier === "free";
    
    let finalImageUrl: string;
    let originalImageUrl: string;
    
    // Upload original image first
    const originalFileName = `dream_${timestamp}_original.png`;
    originalImageUrl = await uploadImageToStorage(supabase, imageData, userId, originalFileName);
    console.log("Original image uploaded:", originalImageUrl);
    
    // For free tier, apply watermark and upload watermarked version
    if (hasWatermark && LOVABLE_API_KEY) {
      console.log("Applying server-side watermark for free tier user");
      try {
        const watermarkedImage = await applyWatermarkWithAI(imageData, LOVABLE_API_KEY);
        const watermarkedFileName = `dream_${timestamp}.png`;
        finalImageUrl = await uploadImageToStorage(supabase, watermarkedImage, userId, watermarkedFileName);
        console.log("Final image uploaded to storage:", finalImageUrl);
      } catch (watermarkError) {
        console.error("Watermark failed, using original:", watermarkError);
        // If watermark fails, use original but still mark as having watermark (client-side fallback)
        finalImageUrl = originalImageUrl;
      }
    } else {
      // Premium/Ultra users get unwatermarked image
      finalImageUrl = originalImageUrl;
    }

    // Only increment generation count AFTER successful upload
    // If using extra images (over monthly limit), deduct from extra_images instead
    if (useExtraImage) {
      await supabase
        .from("profiles")
        .update({
          extra_images: Math.max(0, extraImages - 1),
        })
        .eq("id", userId);
      console.log("Deducted 1 from extra_images");
    } else {
      await supabase
        .from("profiles")
        .update({
          monthly_generations_used: (profile.monthly_generations_used || 0) + 1,
        })
        .eq("id", userId);
    }

    const newMonthlyUsed = useExtraImage ? monthlyUsed : monthlyUsed + 1;
    const newExtraImages = useExtraImage ? extraImages - 1 : extraImages;
    const generationsRemaining = Math.max(0, (monthlyLimit - newMonthlyUsed) + newExtraImages);

    return new Response(
      JSON.stringify({
        imageUrl: finalImageUrl,
        imageUrlOriginal: originalImageUrl,
        imageBase64: imageData,
        videoUrl: null,
        hasWatermark,
        generationsRemaining,
        tier,
        canGenerateVideo: true,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in generate-dream-image:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
