import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

const emotions = [
  { value: 0, label: "Nightmare", emoji: "😨", color: "hsl(0 70% 40%)" },
  { value: 25, label: "Intense", emoji: "😰", color: "hsl(30 70% 45%)" },
  { value: 50, label: "Neutral", emoji: "😐", color: "hsl(240 20% 60%)" },
  { value: 75, label: "Peaceful", emoji: "😌", color: "hsl(200 70% 55%)" },
  { value: 100, label: "Joyful", emoji: "😊", color: "hsl(45 80% 55%)" },
];

interface EmotionSliderProps {
  value: number;
  onChange: (value: number) => void;
}

export const EmotionSlider = ({ value, onChange }: EmotionSliderProps) => {
  const currentEmotion = emotions.reduce((prev, curr) =>
    Math.abs(curr.value - value) < Math.abs(prev.value - value) ? curr : prev
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium">Dream Emotion</label>
        <div className="flex items-center gap-2">
          <span className="text-2xl">{currentEmotion.emoji}</span>
          <span className="text-sm text-muted-foreground">{currentEmotion.label}</span>
        </div>
      </div>
      
      <Slider
        value={[value]}
        onValueChange={(vals) => onChange(vals[0])}
        max={100}
        step={25}
        className="w-full"
      />
      
      <div className="flex justify-between text-xs text-muted-foreground px-1">
        {emotions.map((emotion) => (
          <div
            key={emotion.value}
            className={cn(
              "flex flex-col items-center gap-1 transition-opacity",
              value === emotion.value ? "opacity-100" : "opacity-40"
            )}
          >
            <span>{emotion.emoji}</span>
            <span>{emotion.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
