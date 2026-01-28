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

// Helper to convert Uint8Array to base64 without stack overflow
function uint8ArrayToBase64(bytes: Uint8Array): string {
  // Process in chunks to avoid stack overflow with large images
  const CHUNK_SIZE = 8192;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    const chunk = bytes.subarray(i, Math.min(i + CHUNK_SIZE, bytes.length));
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

// Apply watermark using Canvas API (reliable server-side approach)
async function applyWatermark(base64Image: string): Promise<string> {
  console.log("Applying watermark using image processing...");
  
  // Import canvas for Deno
  const { createCanvas, loadImage } = await import("https://deno.land/x/canvas@v1.4.2/mod.ts");
  
  try {
    // Load the image from base64
    const imageData = base64Image.replace(/^data:image\/\w+;base64,/, '');
    const imageBuffer = Uint8Array.from(atob(imageData), c => c.charCodeAt(0));
    const image = await loadImage(imageBuffer);
    
    // Create canvas with image dimensions
    const canvas = createCanvas(image.width(), image.height());
    const ctx = canvas.getContext("2d");
    
    // Draw original image
    ctx.drawImage(image, 0, 0);
    
    // Configure watermark
    const brandName = "dreamarAI";
    const fontSize = Math.max(image.width() * 0.035, 18);
    const bottomPadding = fontSize * 1.5;
    
    // Add subtle gradient overlay at bottom for readability
    const gradientHeight = fontSize * 4;
    const gradient = ctx.createLinearGradient(0, canvas.height - gradientHeight, 0, canvas.height);
    gradient.addColorStop(0, "rgba(0, 0, 0, 0)");
    gradient.addColorStop(1, "rgba(0, 0, 0, 0.4)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, canvas.height - gradientHeight, canvas.width, gradientHeight);
    
    // Set up text styling
    ctx.font = `600 ${fontSize}px sans-serif`;
    ctx.textBaseline = "bottom";
    
    // Measure text width and calculate center position manually
    // (some canvas libraries don't support textAlign properly)
    const textMetrics = ctx.measureText(brandName);
    const textWidth = textMetrics.width;
    const x = (canvas.width - textWidth) / 2;
    
    // Add shadow for depth
    ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 2;
    
    // Draw watermark text - manually centered
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.fillText(brandName, x, canvas.height - bottomPadding);
    
    // Convert back to base64 using chunked approach to avoid stack overflow
    const watermarkedBuffer = canvas.toBuffer("image/png");
    const watermarkedBase64 = `data:image/png;base64,${uint8ArrayToBase64(watermarkedBuffer)}`;
    
    console.log("Watermark applied successfully via Canvas");
    return watermarkedBase64;
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    console.error("Canvas watermark error:", err);
    throw new Error(`Failed to apply watermark: ${errorMessage}`);
  }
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

    // Get user's profile and subscription tier
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("subscription_tier, monthly_generations_used, monthly_reset_date, face_feature_unlocked, sex, ethnicity, date_of_birth, hair_color, hair_length, avatar_url, monthly_face_insertions_used, streak_face_insertions, daily_face_insertions_used, last_face_insertion_date, extra_images, monthly_share_bonus_images")
      .eq("id", userId)
      .single();

    if (profileError) {
      console.error("Profile error:", profileError);
      throw new Error("Could not fetch user profile");
    }

    const tier = profile.subscription_tier || "free";
    const extraImages = (profile.extra_images as number) || 0;
    // Share bonus images earned by free tier users through sharing (2 per share, max 20/month)
    const shareBonusImages = tier === "free" ? ((profile as any).monthly_share_bonus_images as number) || 0 : 0;

    // Define limits per tier (MONTHLY)
    const limits: Record<string, number> = {
      free: 20, // Reduced from 30 to lower costs
      premium: 100,
      ultra: 999999, // Unlimited (fair use)
    };

    const monthlyLimit = limits[tier];

    // Historical note: older versions accidentally incremented monthly_generations_used
    // even when consuming purchased extra_images. To ensure purchased images are always
    // honored, cap monthly usage at the tier limit for limit checks.
    const rawMonthlyUsed = (profile.monthly_generations_used as number) || 0;
    const monthlyUsed = tier === "ultra" ? rawMonthlyUsed : Math.min(rawMonthlyUsed, monthlyLimit);

    if (tier !== "ultra" && rawMonthlyUsed > monthlyLimit) {
      // Normalize for future requests (do not touch extra_images)
      await supabase
        .from("profiles")
        .update({ monthly_generations_used: monthlyLimit })
        .eq("id", userId);
      console.log("Normalized monthly_generations_used to tier limit");
    }

    // Total available: monthly limit + share bonus images + purchased extra images
    // Consumption order: monthly limit first, then share bonus, then purchased extras
    const totalAvailable = monthlyLimit + shareBonusImages + extraImages;

    console.log("Limit check - tier:", tier, "monthlyUsed:", monthlyUsed, "monthlyLimit:", monthlyLimit, 
                "shareBonusImages:", shareBonusImages, "extraImages:", extraImages, "totalAvailable:", totalAvailable);

    // Check generation limits (except for ultra)
    if (tier !== "ultra" && monthlyUsed >= totalAvailable) {
      return new Response(
        JSON.stringify({
          error: "Generation limit reached",
          message: `You've used all your images. Purchase more or share to earn bonus images!`,
        }),
        {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Determine which pool to deduct from (in order: monthly, share bonus, purchased)
    // If over monthly limit, use share bonus first, then purchased extras
    const useShareBonus = tier !== "ultra" && monthlyUsed >= monthlyLimit && shareBonusImages > 0;
    const useExtraImage = tier !== "ultra" && monthlyUsed >= monthlyLimit && !useShareBonus && extraImages > 0;

    // Build the dream image prompt based on style and emotion
    const emotionDescriptors: Record<string, string> = {
      joyful: "bright natural lighting, warm golden hour tones, joyful celebratory atmosphere",
      peaceful: "soft diffused lighting, peaceful ambiance, serene tranquil colors",
      neutral: "balanced natural lighting, clear and realistic",
      intense: "dramatic lighting, high contrast, emotionally charged atmosphere",
      nightmare: "dark oppressive shadows, unsettling contrast, eerie nightmarish atmosphere",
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

    // If face insertion was requested but not allowed, return an error message
    if (faceUrls && faceUrls.length > 0 && !canUseFace) {
      console.log("Face insertion requested but user is not eligible");
      return new Response(
        JSON.stringify({
          error: "Face insertion not available",
          message: "You don't have any face insertions available. Build your streak (3+ days) for daily free faces, or purchase a face pack!",
          code: "FACE_NOT_AVAILABLE"
        }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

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
    
    // Build person description from profile if no face images (lite personalization)
    let personDescription = "";
    if (profile.sex || profile.ethnicity || profile.date_of_birth || profile.hair_color || profile.hair_length) {
      const sexDesc = profile.sex && profile.sex !== "prefer_not_to_say" ? profile.sex : "";
      const ethnicityDesc = profile.ethnicity && profile.ethnicity !== "prefer_not_to_say" 
        ? profile.ethnicity.replace(/_/g, " ") 
        : "";
      
      // Calculate age from date of birth
      let ageDesc = "";
      if (profile.date_of_birth) {
        const birthDate = new Date(profile.date_of_birth);
        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
          age--;
        }
        if (age > 0 && age < 120) {
          ageDesc = `${age}-year-old`;
        }
      }
      
      // Build hair description
      let hairDesc = "";
      const hairColor = profile.hair_color && profile.hair_color !== "prefer_not_to_say" ? profile.hair_color : "";
      const hairLength = profile.hair_length && profile.hair_length !== "prefer_not_to_say" ? profile.hair_length : "";
      if (hairColor || hairLength) {
        const hairParts = [hairLength, hairColor].filter(Boolean);
        if (hairParts.length > 0) {
          hairDesc = `with ${hairParts.join(" ")} hair`;
        }
      }
      
      // Combine all traits
      const personTraits = [ageDesc, sexDesc, ethnicityDesc].filter(Boolean).join(" ");
      if (personTraits || hairDesc) {
        const fullDesc = [personTraits, hairDesc].filter(Boolean).join(" ");
        personDescription = `If a person appears in this dream, depict them as a ${fullDesc} individual. `;
      }
    }

    let imageData: string | undefined;

    // Use Lovable AI exclusively for image generation (no external API costs!)
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    
    if (!LOVABLE_API_KEY) {
      console.error("LOVABLE_API_KEY not configured");
      return new Response(
        JSON.stringify({ 
          error: "Configuration error", 
          message: "Image generation service not configured."
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let stylePrompt: string;
    let styleEnforcement: string;
    if (style === "real") {
      stylePrompt = `Photorealistic professional photography, ultra high resolution, ${emotionDesc}. Real photograph with natural colors and authentic lighting.`;
      styleEnforcement = "PHOTOREALISTIC STYLE - render as a real photograph";
    } else if (style === "cartoon") {
      stylePrompt = `Bold cartoon illustration style, vibrant saturated colors, clean lines, exaggerated features, playful and expressive, ${emotionDesc}. Modern cartoon art with thick outlines and flat colors.`;
      styleEnforcement = "CARTOON STYLE - use bold outlines, flat colors, exaggerated features. NOT photorealistic";
    } else {
      // Default: animated (Disney/Pixar dreamy fairy-tale style)
      stylePrompt = `Enchanting Disney/Pixar animated fairy-tale style, magical dreamscape with soft painterly brushstrokes, ethereal glowing light, luminescent colors, whimsical and fantastical atmosphere like a Disney animated film, ${emotionDesc}. Dreamy soft-focus background, delicate details, fairytale storybook illustration quality.`;
      styleEnforcement = "ANIMATED DISNEY/PIXAR STYLE - this MUST be rendered as animated art, NOT a real photograph. Use painterly textures, soft glowing light, and fantastical Disney animation aesthetics. NEVER photorealistic";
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
      
      // Enhanced face likeness instructions - emphasize portrait/character consistency
      const faceInstruction = faceUrls.length === 1 
        ? `CRITICAL INSTRUCTION - FACE REFERENCE:
The attached photo shows a real person whose face you MUST replicate exactly in the generated image.
Study the reference photo carefully and copy these features PRECISELY:
- Face shape (round, oval, square, heart-shaped)
- Eye shape, size, color, and spacing
- Nose shape and size
- Lip shape and fullness  
- Eyebrow shape and thickness
- Skin tone and complexion
- Any distinctive features (dimples, freckles, moles, facial hair)
- Hair color and style

The generated person MUST look like the SAME INDIVIDUAL as in the reference photo.
Do NOT create a generic person - use the reference photo as an exact template for the face.
This is character/portrait consistency - the viewer should immediately recognize the person.`
        : `CRITICAL INSTRUCTION - MULTIPLE FACE REFERENCES:
${faceUrls.length} reference photos are attached showing ${faceUrls.length} different real people.
Generate a scene with exactly ${faceUrls.length} people, where each person's face EXACTLY matches their reference photo.

Reference order: ${faceReferenceList || faces.map((f, i) => `Person ${i + 1}`).join(', ')}
- Photo #1 = Person (1) in the scene
- Photo #2 = Person (2) in the scene
${faceUrls.length > 2 ? '- And so on for additional people...' : ''}

For EACH person, copy these features PRECISELY from their reference:
- Face shape, eye shape/color, nose shape, lip shape
- Eyebrow shape, skin tone, distinctive features
- Hair color and style

Each person MUST be immediately recognizable as the same individual from their reference photo.
Do NOT create generic people - use each reference as an exact template.`;
      
      fullPrompt = `${styleEnforcement}

${faceInstruction}

SCENE TO GENERATE: ${dreamText}. ${tagString}

ARTISTIC STYLE (MANDATORY): ${stylePrompt}

CRITICAL REQUIREMENTS:
1. Style: ${styleEnforcement}
2. Face accuracy: Match the reference photo(s) exactly
Both requirements are equally important - do not sacrifice style for face accuracy.`;
      
      // Structure: text instruction first with clear context, then face references
      messageContent.push({ type: "text", text: `${styleEnforcement}. I'm providing ${faceUrls.length} reference photo(s) of real people. Generate an image featuring these EXACT people (matching their faces precisely) in the following scene:` });
      
      // Convert face URLs to signed URLs since face-images bucket is private
      for (let i = 0; i < faceUrls.length; i++) {
        const faceUrl = faceUrls[i];
        let accessibleUrl = faceUrl;
        
        // Check if this is a Supabase storage URL for the private face-images bucket
        if (faceUrl.includes('/storage/v1/object/public/face-images/')) {
          // Extract the path from the URL to generate a signed URL
          const pathMatch = faceUrl.match(/\/face-images\/(.+)$/);
          if (pathMatch) {
            const filePath = pathMatch[1];
            console.log("Generating signed URL for face image:", filePath);
            
            const { data: signedData, error: signedError } = await supabase.storage
              .from('face-images')
              .createSignedUrl(filePath, 3600); // 1 hour expiry
            
            if (signedData?.signedUrl && !signedError) {
              accessibleUrl = signedData.signedUrl;
              console.log("Generated signed URL successfully");
            } else {
              console.error("Failed to generate signed URL:", signedError);
              // Fall back to trying to fetch and convert to base64
              try {
                const imageResponse = await fetch(faceUrl);
                if (imageResponse.ok) {
                  const imageBuffer = await imageResponse.arrayBuffer();
                  const base64 = btoa(String.fromCharCode(...new Uint8Array(imageBuffer)));
                  const contentType = imageResponse.headers.get('content-type') || 'image/jpeg';
                  accessibleUrl = `data:${contentType};base64,${base64}`;
                  console.log("Converted face image to base64");
                }
              } catch (fetchError) {
                console.error("Failed to fetch and convert face image:", fetchError);
              }
            }
          }
        }
        
        messageContent.push({
          type: "image_url",
          image_url: { url: accessibleUrl }
        });
      }
      messageContent.push({ type: "text", text: fullPrompt });
    } else {
      console.log("Using Lovable AI for image generation (no faces)");
      fullPrompt = `${styleEnforcement}. Dream visualization: ${dreamText}. ${personDescription}${tagString}${stylePrompt}`;
      messageContent.push({ type: "text", text: fullPrompt });
    }
    
    console.log("Lovable AI prompt:", fullPrompt.substring(0, 300) + "...");
    
    // Tiered image model selection:
    // - Free tier (no face): flash-lite (faster, cheaper)
    // - Free tier (with face): pro (requires payment or streak)
    // - Premium/Ultra: flash for regular, pro for faces
    // - Purchased images (extra_images): flash (HD quality)
    let imageModel: string;
    
    if (canUseFace && faceUrls && faceUrls.length > 0) {
      // Face insertion always uses pro model for best likeness
      imageModel = "google/gemini-3-pro-image-preview";
    } else {
      // All tiers use gemini-2.5-flash-image for standard generation
      imageModel = "google/gemini-2.5-flash-image";
    }
    
    console.log("Using Lovable AI model:", imageModel);
    
    // Try up to 4 times for face images (they can be temperamental), 2 for regular
    const maxAttempts = canUseFace && faceUrls?.length > 0 ? 4 : 2;
    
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

        if (lovableResponse.status === 429) {
          console.log("Rate limited on attempt", attempt);
          if (attempt < maxAttempts) {
            await new Promise(r => setTimeout(r, 3000)); // Longer wait for rate limit
            continue;
          }
          return new Response(
            JSON.stringify({ 
              error: "Rate limit exceeded", 
              message: "Too many requests. Please try again in a moment."
            }),
            { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (lovableResponse.status === 402) {
          console.error("Lovable AI credits exhausted");
          return new Response(
            JSON.stringify({ 
              error: "Service temporarily unavailable", 
              message: "Please try again later."
            }),
            { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (lovableResponse.ok) {
          const lovableData = await lovableResponse.json();
          const generatedImage = lovableData.choices?.[0]?.message?.images?.[0]?.image_url?.url;
          
          if (generatedImage) {
            console.log("Lovable AI image generated successfully on attempt", attempt);
            imageData = generatedImage;
            break; // Success, exit retry loop
          } else {
            // Log the actual response to understand why no image
            const textContent = lovableData.choices?.[0]?.message?.content || "No content";
            console.log("Lovable AI response had no image on attempt", attempt, "- Response text:", textContent.substring(0, 200));
          }
        } else {
          const errText = await lovableResponse.text();
          console.log("Lovable AI image generation failed on attempt", attempt, ":", lovableResponse.status, errText.substring(0, 300));
        }
      } catch (e) {
        console.error("Lovable AI error on attempt", attempt, ":", e);
      }
      
      // Small delay before retry
      if (attempt < maxAttempts) {
        await new Promise(r => setTimeout(r, 1500));
      }
    }
    
    // If no image was generated with faces, try falling back to generation without faces
    if (!imageData && canUseFace && faceUrls && faceUrls.length > 0) {
      console.log("Face generation failed, attempting fallback without faces...");
      
      // Try generating without face references as a fallback
      const fallbackPrompt = `Dream visualization: ${dreamText}. ${personDescription}${tagString}${stylePrompt}`;
      const fallbackContent = [{ type: "text", text: fallbackPrompt }];
      
      // Use appropriate model for tier (without face, so flash is fine)
      const fallbackModel = "google/gemini-2.5-flash-image";
      
      try {
        console.log("Fallback attempt without faces using model:", fallbackModel);
        const fallbackResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${LOVABLE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: fallbackModel,
            messages: [{ role: "user", content: fallbackContent }],
            modalities: ["image", "text"]
          }),
        });
        
        if (fallbackResponse.ok) {
          const fallbackData = await fallbackResponse.json();
          const fallbackImage = fallbackData.choices?.[0]?.message?.images?.[0]?.image_url?.url;
          
          if (fallbackImage) {
            console.log("Fallback image generated successfully (without faces)");
            imageData = fallbackImage;
            // Note: Face insertion failed, so we should NOT charge for face
          }
        } else {
          const errText = await fallbackResponse.text();
          console.log("Fallback generation also failed:", fallbackResponse.status, errText);
        }
      } catch (fallbackError) {
        console.error("Fallback generation error:", fallbackError);
      }
    }
    
    // If still no image, return a helpful error message
    if (!imageData) {
      const errorMessage = canUseFace && faceUrls && faceUrls.length > 1
        ? "Could not generate image with multiple faces. Try using just one face, or generate without face insertion."
        : canUseFace && faceUrls && faceUrls.length > 0
        ? "Could not generate image with face insertion. Please try again or generate without the face."
        : "Could not generate image. Please try again with a different description.";
        
      return new Response(
        JSON.stringify({ 
          error: "Image generation failed", 
          message: errorMessage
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
    if (hasWatermark) {
      console.log("Applying server-side watermark for free tier user");
      try {
        const watermarkedImage = await applyWatermark(imageData);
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
    // Deduction order: monthly limit first, then share bonus, then purchased extras
    if (useShareBonus) {
      await supabase
        .from("profiles")
        .update({
          monthly_share_bonus_images: Math.max(0, shareBonusImages - 1),
        })
        .eq("id", userId);
      console.log("Deducted 1 from monthly_share_bonus_images");
    } else if (useExtraImage) {
      await supabase
        .from("profiles")
        .update({
          extra_images: Math.max(0, extraImages - 1),
        })
        .eq("id", userId);
      console.log("Deducted 1 from extra_images");
    } else {
      // Keep monthly counter capped at the tier limit
      const nextMonthlyUsed = tier === "ultra" ? rawMonthlyUsed + 1 : Math.min(monthlyLimit, monthlyUsed + 1);
      await supabase
        .from("profiles")
        .update({
          monthly_generations_used: nextMonthlyUsed,
        })
        .eq("id", userId);
      console.log("Incremented monthly_generations_used to", nextMonthlyUsed);
    }

    // Calculate remaining generations for response
    const newMonthlyUsed = (useShareBonus || useExtraImage) ? monthlyUsed : Math.min(monthlyLimit, monthlyUsed + 1);
    const newShareBonusImages = useShareBonus ? shareBonusImages - 1 : shareBonusImages;
    const newExtraImages = useExtraImage ? extraImages - 1 : extraImages;
    const generationsRemaining = Math.max(0, (monthlyLimit - newMonthlyUsed) + newShareBonusImages + newExtraImages);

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
