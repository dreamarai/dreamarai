/**
 * Apply branded watermark to image using Canvas API
 * Watermark: "dreamarAI" with tagline - bottom center, styled for brand recognition
 */
export async function applyWatermark(imageUrl: string, includeTagline = false): Promise<Blob> {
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
      
      // Configure branded watermark
      const brandName = "dreamarAI";
      const tagline = "visualize your dreams";
      const fontSize = Math.max(img.width * 0.035, 18); // 3.5% of width, min 18px
      const taglineFontSize = fontSize * 0.5;
      
      // Calculate position - bottom center with padding
      const x = canvas.width / 2;
      const bottomPadding = fontSize * 1.5;
      
      // Add subtle gradient overlay at bottom for better readability
      const gradientHeight = fontSize * 4;
      const gradient = ctx.createLinearGradient(0, canvas.height - gradientHeight, 0, canvas.height);
      gradient.addColorStop(0, "rgba(0, 0, 0, 0)");
      gradient.addColorStop(1, "rgba(0, 0, 0, 0.4)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, canvas.height - gradientHeight, canvas.width, gradientHeight);
      
      // Brand name styling
      ctx.font = `600 ${fontSize}px "SF Pro Display", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      
      // Subtle shadow for depth
      ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
      ctx.shadowBlur = 4;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 2;
      
      // White text with good opacity
      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      const brandY = includeTagline ? canvas.height - bottomPadding - taglineFontSize - 4 : canvas.height - bottomPadding;
      ctx.fillText(brandName, x, brandY);
      
      // Tagline below brand name
      if (includeTagline) {
        ctx.font = `300 ${taglineFontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
        ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
        ctx.shadowBlur = 2;
        ctx.fillText(tagline, x, canvas.height - bottomPadding + 2);
      }
      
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
