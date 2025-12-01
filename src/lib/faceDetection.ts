import { pipeline, env } from '@huggingface/transformers';

// Configure transformers.js
env.allowLocalModels = false;
env.useBrowserCache = true;

export interface DetectedFace {
  x: number;
  y: number;
  width: number;
  height: number;
  blob: Blob;
}

/**
 * Detect faces in an image and return cropped face blobs
 */
export async function detectAndExtractFaces(imageFile: File): Promise<DetectedFace[]> {
  try {
    // Check file size (limit to 10MB to prevent memory issues)
    const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
    if (imageFile.size > MAX_FILE_SIZE) {
      throw new Error('Image is too large. Please use an image smaller than 10MB.');
    }

    console.log('Loading face detection model...');
    
    // Detect constrained environments (like iOS Safari) and fail fast
    const ua = navigator.userAgent || '';
    const isIOS = /iP(hone|ad|od)/i.test(ua);
    const isSafari = /^((?!chrome|android).)*safari/i.test(ua);

    if (isIOS && isSafari) {
      console.warn('Face detection disabled on iOS Safari due to memory limits');
      throw new Error(
        'Face detection is not supported on this device yet. Please try on a desktop browser for now.'
      );
    }
    
    // Try WebGPU first, fallback to WASM if not available
    let detector;
    try {
      detector = await pipeline(
        'object-detection',
        'Xenova/yolos-tiny',
        { device: 'webgpu' }
      );
      console.log('Using WebGPU for face detection');
    } catch (webgpuError) {
      console.log('WebGPU not available, falling back to WASM');
      detector = await pipeline(
        'object-detection',
        'Xenova/yolos-tiny',
        { device: 'wasm' }
      );
    }

    // Load image to canvas with size limits
    const img = await loadImage(imageFile);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not get canvas context');

    // Limit canvas size to prevent memory issues
    const MAX_DIMENSION = 1280;
    let width = img.naturalWidth;
    let height = img.naturalHeight;
    
    if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
      const scale = MAX_DIMENSION / Math.max(width, height);
      width = Math.floor(width * scale);
      height = Math.floor(height * scale);
      console.log(`Resizing image from ${img.naturalWidth}x${img.naturalHeight} to ${width}x${height}`);
    }

    canvas.width = width;
    canvas.height = height;
    ctx.drawImage(img, 0, 0, width, height);

    console.log('Detecting faces...');
    
    // Detect objects (including faces/people)
    const result = await detector(canvas.toDataURL());
    const detections = Array.isArray(result) ? result : [result];
    
    // Log all detections for debugging
    console.log('All detections:', detections.map((d: any) => ({
      label: d.label,
      score: d.score,
      box: d.box
    })));

    // Filter for person detections with lower threshold for better face detection
    // We look for person detections and will crop the upper portion (where faces are)
    const faceDetections = detections.filter((d: any) => 
      d.label === 'person' && d.score > 0.3
    );

    console.log(`Found ${faceDetections.length} person detection(s) with score > 0.3`);

    if (faceDetections.length === 0) {
      // Try even lower threshold as fallback
      const lowThresholdDetections = detections.filter((d: any) => 
        d.label === 'person' && d.score > 0.15
      );
      
      if (lowThresholdDetections.length > 0) {
        console.log(`Using lower threshold - found ${lowThresholdDetections.length} detection(s)`);
        faceDetections.push(...lowThresholdDetections);
      } else {
        throw new Error('No faces detected in the image. Please try a photo with clear, front-facing faces.');
      }
    }

    console.log(`Found ${faceDetections.length} face(s)`);

    // Extract each face
    const faces: DetectedFace[] = [];
    for (const detection of faceDetections) {
      const box = (detection as any).box;
      if (!box) continue;
      
      // Since we're detecting "person", focus on upper 40% where face typically is
      const boxWidth = box.xmax - box.xmin;
      const boxHeight = box.ymax - box.ymin;
      
      // Calculate face region (upper 40% of detected person)
      const faceHeight = boxHeight * 0.4;
      
      // Add padding for better face framing
      const padding = Math.max(boxWidth, boxHeight) * 0.15;
      
      const x = Math.max(0, box.xmin - padding);
      const y = Math.max(0, box.ymin - padding);
      const width = Math.min(canvas.width - x, boxWidth + padding * 2);
      const height = Math.min(canvas.height - y, faceHeight + padding * 2);

      // Create a new canvas for this face
      const faceCanvas = document.createElement('canvas');
      const faceCtx = faceCanvas.getContext('2d');
      if (!faceCtx) continue;

      faceCanvas.width = width;
      faceCanvas.height = height;

      // Draw the face region
      faceCtx.drawImage(
        canvas,
        x, y, width, height,
        0, 0, width, height
      );

      // Convert to blob
      const blob = await new Promise<Blob>((resolve, reject) => {
        faceCanvas.toBlob(
          (b) => {
            if (b) resolve(b);
            else reject(new Error('Failed to create blob'));
          },
          'image/jpeg',
          0.9
        );
      });

      faces.push({ x, y, width, height, blob });
    }

    return faces;
  } catch (error) {
    console.error('Error detecting faces:', error);
    throw error;
  }
}

function loadImage(file: File | Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}
