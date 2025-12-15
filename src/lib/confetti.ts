import confetti from "canvas-confetti";

// Standard celebration confetti for purchases
export const triggerPurchaseConfetti = () => {
  // Initial burst
  confetti({
    particleCount: 100,
    spread: 70,
    origin: { y: 0.6 },
    colors: ['#8B5CF6', '#D946EF', '#0EA5E9', '#F97316', '#22C55E']
  });
  
  // Side bursts after slight delay
  setTimeout(() => {
    confetti({
      particleCount: 50,
      angle: 60,
      spread: 55,
      origin: { x: 0 }
    });
    confetti({
      particleCount: 50,
      angle: 120,
      spread: 55,
      origin: { x: 1 }
    });
  }, 250);
};

// Smaller confetti for minor purchases
export const triggerSmallConfetti = () => {
  confetti({
    particleCount: 50,
    spread: 60,
    origin: { y: 0.7 },
    colors: ['#8B5CF6', '#D946EF', '#0EA5E9']
  });
};
