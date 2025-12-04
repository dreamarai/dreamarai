/**
 * Apply watermark to image using Canvas API
 * Watermark: "dreamarai" - bottom center, semi-transparent, thin sans-serif
 */
export async function applyWatermark(imageUrl: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      
      if (!ctx) {
        reject(new Error("Could not get canvas context"));
        return;
      }
      
      canvas.width = img.width;
      canvas.height = img.height;
      
      // Draw the original image
      ctx.drawImage(img, 0, 0);
      
      // Configure watermark text
      const text = "dreamarai";
      const fontSize = Math.max(img.width * 0.025, 14); // ~2.5% of width, min 14px
      
      ctx.font = `300 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      
      // Calculate position - bottom center with small padding
      const x = canvas.width / 2;
      const y = canvas.height - (fontSize * 0.8); // Small padding from bottom
      
      // Semi-transparent white with subtle shadow for visibility on any background
      ctx.shadowColor = "rgba(0, 0, 0, 0.3)";
      ctx.shadowBlur = 2;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 1;
      
      // 60-70% transparency (30-40% opacity)
      ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
      ctx.fillText(text, x, y);
      
      // Convert to blob
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error("Failed to create watermarked blob"));
          }
        },
        "image/png",
        1.0
      );
    };
    
    img.onerror = () => {
      reject(new Error("Failed to load image for watermarking"));
    };
    
    img.src = imageUrl;
  });
}

/**
 * Get image as base64 with watermark applied
 */
export async function getWatermarkedBase64(imageUrl: string): Promise<string> {
  const blob = await applyWatermark(imageUrl);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
