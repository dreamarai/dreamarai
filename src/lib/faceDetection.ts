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
    console.log('Loading face detection model...');
    
    // Load the face detection pipeline
    const detector = await pipeline(
      'object-detection',
      'Xenova/yolos-tiny',
      { device: 'webgpu' }
    );

    // Load image to canvas
    const img = await loadImage(imageFile);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not get canvas context');

    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    ctx.drawImage(img, 0, 0);

    console.log('Detecting faces...');
    
    // Detect objects (including faces/people)
    const result = await detector(canvas.toDataURL());
    const detections = Array.isArray(result) ? result : [result];
    console.log('Detections:', detections);

    // Filter for person detections (which typically include faces)
    const faceDetections = detections.filter((d: any) => 
      d.label === 'person' && d.score > 0.5
    );

    if (faceDetections.length === 0) {
      throw new Error('No faces detected in the image');
    }

    console.log(`Found ${faceDetections.length} face(s)`);

    // Extract each face
    const faces: DetectedFace[] = [];
    for (const detection of faceDetections) {
      const box = (detection as any).box;
      if (!box) continue;
      
      // Add padding around the detected box for better face framing
      const padding = 20;
      const x = Math.max(0, box.xmin - padding);
      const y = Math.max(0, box.ymin - padding);
      const width = Math.min(canvas.width - x, box.xmax - box.xmin + padding * 2);
      const height = Math.min(canvas.height - y, box.ymax - box.ymin + padding * 2);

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
