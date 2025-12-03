import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ArrowUpDown } from "lucide-react";

export type SortOption = "newest" | "oldest" | "happy-to-scary" | "scary-to-happy";

interface DreamSortProps {
  value: SortOption;
  onChange: (value: SortOption) => void;
}

const SORT_OPTIONS = [
  { value: "newest", label: "Newest First" },
  { value: "oldest", label: "Oldest First" },
  { value: "happy-to-scary", label: "😊 → 😱 Happy to Scary" },
  { value: "scary-to-happy", label: "😱 → 😊 Scary to Happy" },
];

export const DreamSort = ({ value, onChange }: DreamSortProps) => {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as SortOption)}>
      <SelectTrigger className="w-[180px] h-9">
        <ArrowUpDown className="h-4 w-4 mr-2" />
        <SelectValue placeholder="Sort by" />
      </SelectTrigger>
      <SelectContent>
        {SORT_OPTIONS.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

// Emotion order for sorting (0 = happiest, 4 = scariest)
const EMOTION_ORDER: Record<string, number> = {
  happy: 0,
  calm: 1,
  neutral: 2,
  sad: 3,
  scary: 4,
};

export const getEmotionScore = (emotion?: string): number => {
  return EMOTION_ORDER[emotion || "neutral"] ?? 2;
};
