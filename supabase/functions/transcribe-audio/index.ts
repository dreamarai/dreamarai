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

// Transcribe using ElevenLabs Scribe (for iOS AAC format)
async function transcribeWithElevenLabs(binaryAudio: Uint8Array, mimeType: string): Promise<string> {
  const ELEVENLABS_API_KEY = Deno.env.get('ELEVENLABS_API_KEY');
  if (!ELEVENLABS_API_KEY) {
    throw new Error('ELEVENLABS_API_KEY is not configured');
  }

  const formData = new FormData();
  const blob = new Blob([binaryAudio.buffer as ArrayBuffer], { type: mimeType });
  formData.append('file', blob, 'audio');
  formData.append('model_id', 'scribe_v2');
  console.log('Sending to ElevenLabs Scribe API');

  const response = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
    method: 'POST',
    headers: {
      'xi-api-key': ELEVENLABS_API_KEY,
    },
    body: formData,
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('ElevenLabs API error:', errorText);
    throw new Error(`ElevenLabs API error: ${errorText}`);
  }

  const result = await response.json();
  return result.text;
}

// Transcribe using OpenAI Whisper (for web/Android - cheaper)
async function transcribeWithOpenAI(binaryAudio: Uint8Array, mimeType: string): Promise<string> {
  const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
  if (!OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY is not configured');
  }

  // Map MIME types to OpenAI-supported extensions
  let extension = 'webm';
  let openAiMimeType = mimeType;
  
  if (mimeType.includes('mp4') || mimeType.includes('m4a')) {
    extension = 'm4a';
    openAiMimeType = 'audio/mp4';
  } else if (mimeType.includes('mpeg') || mimeType.includes('mp3')) {
    extension = 'mp3';
    openAiMimeType = 'audio/mpeg';
  } else if (mimeType.includes('wav')) {
    extension = 'wav';
    openAiMimeType = 'audio/wav';
  } else if (mimeType.includes('ogg') || mimeType.includes('oga')) {
    extension = 'ogg';
    openAiMimeType = 'audio/ogg';
  } else if (mimeType.includes('flac')) {
    extension = 'flac';
    openAiMimeType = 'audio/flac';
  }

  const formData = new FormData();
  const blob = new Blob([binaryAudio.buffer as ArrayBuffer], { type: openAiMimeType });
  formData.append('file', blob, `audio.${extension}`);
  formData.append('model', 'whisper-1');
  console.log('Sending to OpenAI Whisper API');

  const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${OPENAI_API_KEY}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('OpenAI API error:', errorText);
    throw new Error(`OpenAI API error: ${errorText}`);
  }

  const result = await response.json();
  return result.text;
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

    const { audio, mimeType, platform } = await req.json();
    
    if (!audio) {
      throw new Error('No audio data provided');
    }

    const actualMimeType = mimeType || 'audio/webm';
    const actualPlatform = platform || 'web';
    
    console.log('Received audio data, mimeType:', actualMimeType, 'platform:', actualPlatform);

    // Process audio in chunks
    const binaryAudio = processBase64Chunks(audio);
    console.log('Processed audio data, size:', binaryAudio.length);

    let transcribedText: string;

    // Use ElevenLabs for iOS (AAC format not supported by OpenAI)
    // Use OpenAI Whisper for web/Android (cheaper, supports webm/mp4)
    if (actualPlatform === 'ios' || actualMimeType.includes('aac')) {
      console.log('Using ElevenLabs for iOS/AAC audio');
      transcribedText = await transcribeWithElevenLabs(binaryAudio, actualMimeType);
    } else {
      console.log('Using OpenAI Whisper for web/Android audio');
      transcribedText = await transcribeWithOpenAI(binaryAudio, actualMimeType);
    }

    console.log('Transcription successful');

    return new Response(
      JSON.stringify({ text: transcribedText }),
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