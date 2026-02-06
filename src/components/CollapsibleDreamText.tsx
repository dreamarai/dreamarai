import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, ChevronUp } from "lucide-react";

interface CollapsibleDreamTextProps {
  text: string;
  maxLines?: number;
  startExpanded?: boolean;
}

export const CollapsibleDreamText = ({ text, maxLines = 2, startExpanded = false }: CollapsibleDreamTextProps) => {
  const [isExpanded, setIsExpanded] = useState(startExpanded);
  const [needsCollapse, setNeedsCollapse] = useState(false);
  const textRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (textRef.current) {
      const lineHeight = parseInt(getComputedStyle(textRef.current).lineHeight) || 24;
      const maxHeight = lineHeight * maxLines;
      setNeedsCollapse(textRef.current.scrollHeight > maxHeight + 10);
    }
  }, [text, maxLines]);

  return (
    <div className="relative">
      <motion.div
        initial={false}
        animate={{ 
          maxHeight: isExpanded ? 2000 : needsCollapse ? `${maxLines * 1.75}em` : "none" 
        }}
        transition={{ duration: 0.3, ease: "easeInOut" }}
        className="overflow-hidden"
      >
        <p 
          ref={textRef}
          className="text-muted-foreground whitespace-pre-wrap leading-relaxed"
        >
          {text}
        </p>
      </motion.div>
      
      <AnimatePresence>
        {needsCollapse && (
          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex items-center gap-1 text-sm text-primary hover:text-primary/80 transition-colors mt-2 font-medium"
          >
            {isExpanded ? (
              <>
                Show less <ChevronUp className="h-4 w-4" />
              </>
            ) : (
              <>
                Read more <ChevronDown className="h-4 w-4" />
              </>
            )}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
};
