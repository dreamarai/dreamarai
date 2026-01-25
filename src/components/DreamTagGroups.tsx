import { Badge } from "@/components/ui/badge";

interface DreamTagGroupsProps {
  tags: string[];
  onRemoveTag?: (tag: string) => void;
  editable?: boolean;
}

// Primary emotional/thematic tags
const PRIMARY_TAG_PATTERNS = [
  "fear", "chase", "public", "anxiety", "love", "joy", "anger", "sadness",
  "confusion", "freedom", "loss", "hope", "flying", "falling", "death",
  "lucid", "nightmare", "peaceful", "stress", "adventure", "mystery",
  "romantic", "scary", "happy", "calm", "neutral", "sad", "anxious",
  "excited", "terrified", "nostalgic", "surreal", "prophetic", "recurring"
];

const categorizeTags = (tags: string[]): { primary: string[]; contextual: string[] } => {
  const primary: string[] = [];
  const contextual: string[] = [];

  tags.forEach(tag => {
    const lowerTag = tag.toLowerCase();
    const isPrimary = PRIMARY_TAG_PATTERNS.some(pattern => 
      lowerTag.includes(pattern) || pattern.includes(lowerTag)
    );
    
    if (isPrimary) {
      primary.push(tag);
    } else {
      contextual.push(tag);
    }
  });

  return { primary, contextual };
};

export const DreamTagGroups = ({ tags, onRemoveTag, editable = false }: DreamTagGroupsProps) => {
  const { primary, contextual } = categorizeTags(tags);

  const renderTag = (tag: string, isPrimary: boolean) => (
    <Badge
      key={tag}
      variant={isPrimary ? "default" : "secondary"}
      className={`
        ${editable ? "cursor-pointer hover:bg-destructive/20" : ""}
        ${isPrimary 
          ? "bg-primary/15 text-primary border-primary/30 hover:bg-primary/25" 
          : "bg-muted/50 text-muted-foreground"
        }
      `}
      onClick={editable && onRemoveTag ? () => onRemoveTag(tag) : undefined}
    >
      {tag}
      {editable && " ×"}
    </Badge>
  );

  if (tags.length === 0) return null;

  return (
    <div className="space-y-2">
      {primary.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {primary.map(tag => renderTag(tag, true))}
        </div>
      )}
      {contextual.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {contextual.map(tag => renderTag(tag, false))}
        </div>
      )}
    </div>
  );
};
