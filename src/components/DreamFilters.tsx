import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Filter, X } from "lucide-react";

export interface DreamFilters {
  emotions: string[];
  mediaType: "all" | "image" | "video";
}

interface DreamFiltersProps {
  filters: DreamFilters;
  onChange: (filters: DreamFilters) => void;
  activeCount: number;
}

const EMOTIONS = [
  { value: "happy", label: "Happy", emoji: "😊" },
  { value: "calm", label: "Calm", emoji: "😌" },
  { value: "excited", label: "Excited", emoji: "🤯" },
  { value: "romantic", label: "Romantic", emoji: "❤️" },
  { value: "sad", label: "Sad", emoji: "😢" },
  { value: "scary", label: "Scary", emoji: "😱" },
];

const MEDIA_TYPES = [
  { value: "all", label: "All" },
  { value: "image", label: "Image Only" },
  { value: "video", label: "Has Video" },
];

export const DreamFiltersSheet = ({ filters, onChange, activeCount }: DreamFiltersProps) => {
  const toggleEmotion = (emotion: string) => {
    const newEmotions = filters.emotions.includes(emotion)
      ? filters.emotions.filter(e => e !== emotion)
      : [...filters.emotions, emotion];
    onChange({ ...filters, emotions: newEmotions });
  };

  const setMediaType = (mediaType: "all" | "image" | "video") => {
    onChange({ ...filters, mediaType });
  };

  const clearFilters = () => {
    onChange({ emotions: [], mediaType: "all" });
  };

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="relative w-full sm:w-auto h-9">
          <Filter className="h-4 w-4 sm:mr-2" />
          <span className="hidden sm:inline">Filter</span>
          {activeCount > 0 && (
            <Badge 
              variant="default" 
              className="absolute -top-2 -right-2 h-5 w-5 p-0 flex items-center justify-center text-xs"
            >
              {activeCount}
            </Badge>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="h-auto max-h-[70vh]">
        <SheetHeader className="flex flex-row items-center justify-between">
          <SheetTitle>Filter Dreams</SheetTitle>
          {activeCount > 0 && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="h-4 w-4 mr-1" />
              Clear all
            </Button>
          )}
        </SheetHeader>
        
        <div className="space-y-6 py-4">
          {/* Emotion Filter */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Emotion</Label>
            <div className="flex flex-wrap gap-2">
              {EMOTIONS.map(emotion => (
                <Button
                  key={emotion.value}
                  variant={filters.emotions.includes(emotion.value) ? "default" : "outline"}
                  size="sm"
                  onClick={() => toggleEmotion(emotion.value)}
                  className="gap-1.5"
                >
                  <span>{emotion.emoji}</span>
                  {emotion.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Media Type Filter */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Media Type</Label>
            <div className="flex flex-wrap gap-2">
              {MEDIA_TYPES.map(type => (
                <Button
                  key={type.value}
                  variant={filters.mediaType === type.value ? "default" : "outline"}
                  size="sm"
                  onClick={() => setMediaType(type.value as "all" | "image" | "video")}
                >
                  {type.label}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};
