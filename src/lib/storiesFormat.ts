/**
 * Generate a vertical stories-format image (9:16 aspect ratio)
 * with branded watermark and swipe-up call-to-action for Instagram/TikTok
 */
export async function createStoriesImage(
  imageUrl: string,
  dreamTitle: string
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";

    img.onload = () => {
      // Stories format: 1080x1920 (9:16 aspect ratio)
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");

      if (!ctx) {
        reject(new Error("Could not get canvas context"));
        return;
      }

      const STORIES_WIDTH = 1080;
      const STORIES_HEIGHT = 1920;
      canvas.width = STORIES_WIDTH;
      canvas.height = STORIES_HEIGHT;

      // Background gradient (dark dreamy theme)
      const bgGradient = ctx.createLinearGradient(0, 0, 0, STORIES_HEIGHT);
      bgGradient.addColorStop(0, "#0a0a1a");
      bgGradient.addColorStop(0.5, "#1a1a2e");
      bgGradient.addColorStop(1, "#0f0f23");
      ctx.fillStyle = bgGradient;
      ctx.fillRect(0, 0, STORIES_WIDTH, STORIES_HEIGHT);

      // Add subtle stars/sparkle effect
      ctx.fillStyle = "rgba(255, 255, 255, 0.3)";
      for (let i = 0; i < 50; i++) {
        const x = Math.random() * STORIES_WIDTH;
        const y = Math.random() * STORIES_HEIGHT * 0.4;
        const size = Math.random() * 2 + 0.5;
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Calculate image positioning - centered with padding
      const padding = 60;
      const maxImageWidth = STORIES_WIDTH - padding * 2;
      const maxImageHeight = STORIES_HEIGHT * 0.55; // 55% of height for image

      let drawWidth = img.width;
      let drawHeight = img.height;
      const aspectRatio = img.width / img.height;

      if (drawWidth > maxImageWidth) {
        drawWidth = maxImageWidth;
        drawHeight = drawWidth / aspectRatio;
      }
      if (drawHeight > maxImageHeight) {
        drawHeight = maxImageHeight;
        drawWidth = drawHeight * aspectRatio;
      }

      const imageX = (STORIES_WIDTH - drawWidth) / 2;
      const imageY = 180; // Top area for branding

      // Add glow effect behind image
      ctx.shadowColor = "rgba(139, 92, 246, 0.4)";
      ctx.shadowBlur = 60;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;

      // Draw rounded rectangle clip for image
      const cornerRadius = 24;
      ctx.beginPath();
      ctx.roundRect(imageX, imageY, drawWidth, drawHeight, cornerRadius);
      ctx.clip();

      // Draw the dream image
      ctx.drawImage(img, imageX, imageY, drawWidth, drawHeight);

      // Reset clip and shadow
      ctx.restore();
      ctx.save();

      // Add subtle border around image
      ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(imageX, imageY, drawWidth, drawHeight, cornerRadius);
      ctx.stroke();

      // Dream title below image
      const titleY = imageY + drawHeight + 60;
      ctx.font = `600 42px "SF Pro Display", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
      ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 2;

      // Wrap title if too long
      const maxTitleWidth = STORIES_WIDTH - 100;
      const words = dreamTitle.split(" ");
      let lines: string[] = [];
      let currentLine = "";

      for (const word of words) {
        const testLine = currentLine ? `${currentLine} ${word}` : word;
        const metrics = ctx.measureText(testLine);
        if (metrics.width > maxTitleWidth && currentLine) {
          lines.push(currentLine);
          currentLine = word;
        } else {
          currentLine = testLine;
        }
      }
      if (currentLine) lines.push(currentLine);

      // Draw title lines (max 2 lines)
      lines = lines.slice(0, 2);
      lines.forEach((line, index) => {
        ctx.fillText(line, STORIES_WIDTH / 2, titleY + index * 50);
      });

      // Reset shadow
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Swipe-up CTA area at bottom
      const ctaY = STORIES_HEIGHT - 200;

      // Animated arrow indicator (static in image)
      ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
      const arrowX = STORIES_WIDTH / 2;
      const arrowY = ctaY - 20;

      // Draw chevron up arrow
      ctx.beginPath();
      ctx.moveTo(arrowX - 15, arrowY + 10);
      ctx.lineTo(arrowX, arrowY);
      ctx.lineTo(arrowX + 15, arrowY + 10);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();

      // Second chevron for animation effect
      ctx.beginPath();
      ctx.moveTo(arrowX - 15, arrowY + 25);
      ctx.lineTo(arrowX, arrowY + 15);
      ctx.lineTo(arrowX + 15, arrowY + 25);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
      ctx.stroke();

      // Swipe up text
      ctx.font = `500 28px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      ctx.fillText("Swipe up to visualize your dreams", STORIES_WIDTH / 2, ctaY + 30);

      // App branding at very bottom
      const brandY = STORIES_HEIGHT - 80;
      ctx.font = `600 32px "SF Pro Display", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
      ctx.fillText("dreamarAI", STORIES_WIDTH / 2, brandY);

      // Tagline
      ctx.font = `300 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
      ctx.fillText("AI Dream Visualization", STORIES_WIDTH / 2, brandY + 28);

      // Convert to blob
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error("Failed to create stories image blob"));
          }
        },
        "image/png",
        1.0
      );
    };

    img.onerror = () => {
      reject(new Error("Failed to load image for stories format"));
    };

    img.src = imageUrl;
  });
}

/**
 * Get stories image as base64
 */
export async function getStoriesBase64(
  imageUrl: string,
  dreamTitle: string
): Promise<string> {
  const blob = await createStoriesImage(imageUrl, dreamTitle);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
