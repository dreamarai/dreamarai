import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Process base64 in chunks to prevent memory issues
function processBase64Chunks(base64String: string, chunkSize = 32768) {
  const chunks: Uint8Array[] = [];
  let position = 0;
  
  while (position < base64String.length) {
    const chunk = base64String.slice(position, position + chunkSize);
    const binaryChunk = atob(chunk);
    const bytes = new Uint8Array(binaryChunk.length);
    
    for (let i = 0; i < binaryChunk.length; i++) {
      bytes[i] = binaryChunk.charCodeAt(i);
    }
    
    chunks.push(bytes);
    position += chunkSize;
  }

  const totalLength = chunks.reduce((acc, chunk) => acc + chunk.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;

  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }

  return result;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Verify user is authenticated
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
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
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Transcribing audio for user:', user.id);

    const { audio, mimeType } = await req.json();
    
    if (!audio) {
      throw new Error('No audio data provided');
    }

    // Determine file extension from client mimeType
    // iOS sends audio/aac, Android may send audio/mp4 or audio/aac, web sends audio/webm
    const actualMimeType = mimeType || 'audio/webm';
    
    // Map MIME types to OpenAI-supported extensions
    let extension = 'webm';
    let openAiMimeType = actualMimeType;
    
    if (actualMimeType.includes('aac') || actualMimeType.includes('mp4') || actualMimeType.includes('m4a')) {
      extension = 'm4a';
      openAiMimeType = 'audio/mp4'; // OpenAI accepts audio/mp4 for m4a files
    } else if (actualMimeType.includes('mpeg') || actualMimeType.includes('mp3')) {
      extension = 'mp3';
      openAiMimeType = 'audio/mpeg';
    } else if (actualMimeType.includes('wav')) {
      extension = 'wav';
      openAiMimeType = 'audio/wav';
    } else if (actualMimeType.includes('ogg') || actualMimeType.includes('oga')) {
      extension = 'ogg';
      openAiMimeType = 'audio/ogg';
    } else if (actualMimeType.includes('flac')) {
      extension = 'flac';
      openAiMimeType = 'audio/flac';
    }
    // webm stays as default
    
    console.log('Received audio data for transcription, clientMimeType:', actualMimeType, 'openAiMimeType:', openAiMimeType, 'extension:', extension);

    // Process audio in chunks
    const binaryAudio = processBase64Chunks(audio);
    console.log('Processed audio data, size:', binaryAudio.length);
    
    // Prepare form data with correct mime type for OpenAI
    const formData = new FormData();
    const blob = new Blob([binaryAudio], { type: openAiMimeType });
    formData.append('file', blob, `audio.${extension}`);
    formData.append('model', 'whisper-1');

    console.log('Sending to OpenAI Whisper API');

    // Send to OpenAI
    const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
      },
      body: formData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('OpenAI API error:', errorText);
      throw new Error(`OpenAI API error: ${errorText}`);
    }

    const result = await response.json();
    console.log('Transcription successful');

    return new Response(
      JSON.stringify({ text: result.text }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Transcription error:', error);
    return new Response(
      JSON.stringify({ error: error.message || 'Transcription failed' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});