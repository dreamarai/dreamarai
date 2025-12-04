import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

async function downloadAndStoreVideo(
  supabaseAdmin: any,
  videoUrl: string,
  dreamId: string,
  userId: string
): Promise<string | null> {
  try {
    console.log(`Downloading video from: ${videoUrl}`);
    
    const response = await fetch(videoUrl);
    if (!response.ok) {
      console.error(`Failed to download video: ${response.status}`);
      return null;
    }
    
    const videoBlob = await response.blob();
    const videoBuffer = await videoBlob.arrayBuffer();
    
    const fileName = `${userId}/${dreamId}-${Date.now()}.mp4`;
    
    const { data: uploadData, error: uploadError } = await supabaseAdmin.storage
      .from('dream-videos')
      .upload(fileName, videoBuffer, {
        contentType: 'video/mp4',
        upsert: true
      });
    
    if (uploadError) {
      console.error('Upload error:', uploadError);
      return null;
    }
    
    const { data: { publicUrl } } = supabaseAdmin.storage
      .from('dream-videos')
      .getPublicUrl(fileName);
    
    console.log(`Video stored at: ${publicUrl}`);
    return publicUrl;
  } catch (error) {
    console.error('Error downloading/storing video:', error);
    return null;
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // Find all dreams with video URLs that are NOT from our Supabase storage
    const { data: dreams, error: fetchError } = await supabaseAdmin
      .from('dreams')
      .select('id, user_id, ai_video_url')
      .not('ai_video_url', 'is', null)
      .not('ai_video_url', 'ilike', `%${supabaseUrl}%`);

    if (fetchError) {
      throw fetchError;
    }

    console.log(`Found ${dreams?.length || 0} videos to migrate`);

    const results = {
      total: dreams?.length || 0,
      migrated: 0,
      failed: 0,
      skipped: 0,
      details: [] as any[]
    };

    for (const dream of dreams || []) {
      try {
        const permanentUrl = await downloadAndStoreVideo(
          supabaseAdmin,
          dream.ai_video_url,
          dream.id,
          dream.user_id
        );

        if (permanentUrl) {
          const { error: updateError } = await supabaseAdmin
            .from('dreams')
            .update({ ai_video_url: permanentUrl })
            .eq('id', dream.id);

          if (updateError) {
            results.failed++;
            results.details.push({ id: dream.id, status: 'update_failed', error: updateError.message });
          } else {
            results.migrated++;
            results.details.push({ id: dream.id, status: 'migrated' });
          }
        } else {
          results.failed++;
          results.details.push({ id: dream.id, status: 'download_failed' });
        }
      } catch (error) {
        results.failed++;
        results.details.push({ id: dream.id, status: 'error', error: String(error) });
      }
    }

    return new Response(JSON.stringify(results), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error: unknown) {
    console.error('Migration error:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
