import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    );

    // Get the user
    const {
      data: { user },
    } = await supabaseClient.auth.getUser();

    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log('Detecting faces for user:', user.id);

    const formData = await req.formData();
    const imageFile = formData.get('image') as File;

    if (!imageFile) {
      return new Response(JSON.stringify({ error: 'No image provided' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log('Image received:', imageFile.name, imageFile.size, 'bytes');

    // Check file size (limit to 10MB)
    const MAX_FILE_SIZE = 10 * 1024 * 1024;
    if (imageFile.size > MAX_FILE_SIZE) {
      return new Response(
        JSON.stringify({ error: 'Image is too large. Please use an image smaller than 10MB.' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Convert image to base64 for AI processing
    const imageBuffer = await imageFile.arrayBuffer();
    const base64Image = btoa(String.fromCharCode(...new Uint8Array(imageBuffer)));
    const imageDataUrl = `data:${imageFile.type};base64,${base64Image}`;

    console.log('Calling Lovable AI for face detection...');

    // Use Lovable AI to detect faces
    const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${Deno.env.get('LOVABLE_API_KEY')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `Analyze this image and detect all human faces. For each face detected, provide the bounding box coordinates as percentages of the image dimensions.
                
Return your response as a JSON array with this exact structure:
[
  {
    "x": <percentage from left, 0-100>,
    "y": <percentage from top, 0-100>,
    "width": <percentage of image width, 0-100>,
    "height": <percentage of image height, 0-100>
  }
]

Important:
- Only return the JSON array, nothing else
- x and y are the top-left corner of the face bounding box
- All values should be percentages (0-100)
- If no faces are detected, return an empty array []
- Focus on clearly visible front-facing or side-facing faces
- Include some padding around each face for better cropping`
              },
              {
                type: 'image_url',
                image_url: {
                  url: imageDataUrl
                }
              }
            ]
          }
        ]
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error('Lovable AI error:', errorText);
      throw new Error(`Face detection failed: ${errorText}`);
    }

    const aiData = await aiResponse.json();
    const aiResponseText = aiData.choices?.[0]?.message?.content || '[]';
    
    console.log('AI response:', aiResponseText);

    // Parse the face coordinates
    let faceCoordinates: Array<{ x: number; y: number; width: number; height: number }>;
    try {
      // Extract JSON from the response (in case there's extra text)
      const jsonMatch = aiResponseText.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        throw new Error('No valid JSON found in response');
      }
      faceCoordinates = JSON.parse(jsonMatch[0]);
    } catch (parseError) {
      console.error('Failed to parse AI response:', parseError);
      console.error('Response was:', aiResponseText);
      throw new Error('Failed to parse face detection results');
    }

    if (!Array.isArray(faceCoordinates) || faceCoordinates.length === 0) {
      return new Response(
        JSON.stringify({ 
          error: 'No faces detected in the image. Please try a photo with clear, front-facing faces.',
          faces: []
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    console.log(`Detected ${faceCoordinates.length} face(s)`);

    // Load the image to get dimensions
    const imageBitmap = await createImageBitmap(imageFile);
    const imgWidth = imageBitmap.width;
    const imgHeight = imageBitmap.height;
    imageBitmap.close();

    console.log(`Image dimensions: ${imgWidth}x${imgHeight}`);

    // Process each face and upload to storage
    const uploadedFaces = [];

    for (let i = 0; i < faceCoordinates.length; i++) {
      const face = faceCoordinates[i];
      
      // Convert percentages to pixels
      const x = Math.max(0, Math.floor((face.x / 100) * imgWidth));
      const y = Math.max(0, Math.floor((face.y / 100) * imgHeight));
      const width = Math.min(imgWidth - x, Math.floor((face.width / 100) * imgWidth));
      const height = Math.min(imgHeight - y, Math.floor((face.height / 100) * imgHeight));

      console.log(`Face ${i + 1} - x:${x}, y:${y}, w:${width}, h:${height}`);

      // Use canvas to crop the face (simplified - you may need a proper image processing library)
      // For now, we'll upload the full image and store the coordinates
      // The frontend can then crop if needed, or we can use a proper image processing library

      const fileName = `${user.id}/${Date.now()}_face_${i + 1}.jpg`;

      // Upload to Supabase storage
      const { data: uploadData, error: uploadError } = await supabaseClient.storage
        .from('face-images')
        .upload(fileName, imageFile, {
          contentType: imageFile.type,
          upsert: false,
        });

      if (uploadError) {
        console.error(`Error uploading face ${i + 1}:`, uploadError);
        continue;
      }

      // Get public URL
      const { data: { publicUrl } } = supabaseClient.storage
        .from('face-images')
        .getPublicUrl(fileName);

      // Store in database
      const { data: faceData, error: dbError } = await supabaseClient
        .from('user_faces')
        .insert({
          user_id: user.id,
          face_image_url: publicUrl,
          face_name: `Photo - Face ${i + 1}`,
        })
        .select()
        .single();

      if (dbError) {
        console.error(`Error saving face ${i + 1} to database:`, dbError);
        continue;
      }

      uploadedFaces.push({
        id: faceData.id,
        url: publicUrl,
        name: faceData.face_name,
        coordinates: { x, y, width, height }
      });
    }

    console.log(`Successfully processed ${uploadedFaces.length} face(s)`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        faces: uploadedFaces,
        message: `Detected and saved ${uploadedFaces.length} face(s)`
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error) {
    console.error('Error in detect-faces function:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
