import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Brain, Sparkles, RefreshCw, ChevronDown, ChevronUp, Heart, Lightbulb, Layers } from "lucide-react";
import { invokeFunctionWithRetry } from "@/lib/invokeWithRetry";
import { toast } from "sonner";

interface Dream {
  id: string;
  title: string;
  description: string;
  tags: string[] | null;
  emotion: string | null;
  created_at: string;
}

interface PatternAnalysis {
  overarchingThemes: {
    theme: string;
    description: string;
    frequency: string;
    emotionalTone: string;
  }[];
  symbolicPatterns: {
    symbol: string;
    interpretation: string;
    occurrences: number;
    psychologicalMeaning: string;
  }[];
  emotionalJourney: {
    summary: string;
    dominantEmotions: string[];
    emotionalProgression: string;
  };
  recurringElements: {
    element: string;
    significance: string;
    dreamCount: number;
  }[];
  personalInsight: string;
  suggestedReflection: string;
}

interface AIPatternInsightsProps {
  dreams: Dream[];
  onTriggerRef?: (fn: () => void) => void;
}

export const AIPatternInsights = ({ dreams, onTriggerRef }: AIPatternInsightsProps) => {
  const [analysis, setAnalysis] = useState<PatternAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [analyzedCount, setAnalyzedCount] = useState(0);

  // Expose the runAnalysis function to parent via ref callback
  useEffect(() => {
    if (onTriggerRef) {
      onTriggerRef(runAnalysis);
    }
  }, [onTriggerRef, dreams.length]);

  const runAnalysis = async () => {
    if (dreams.length < 3) {
      toast.error("Need at least 3 dreams for pattern analysis");
      return;
    }

    setLoading(true);
    try {
      const result = await invokeFunctionWithRetry<{ analysis: PatternAnalysis; dreamCount: number }>(
        "analyze-dream-patterns",
        { body: { dreams } }
      );
      setAnalysis(result.analysis);
      setAnalyzedCount(result.dreamCount);
      setExpanded(true);
    } catch (error) {
      console.error("Pattern analysis error:", error);
      toast.error("Failed to analyze dream patterns");
    } finally {
      setLoading(false);
    }
  };

  if (dreams.length < 3) {
    return null;
  }

  return (
    <Card className="p-4 bg-gradient-to-br from-violet-950/40 to-indigo-950/40 border-violet-500/20">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-full bg-violet-500/20 flex items-center justify-center">
            <Brain className="h-4 w-4 text-violet-400" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">AI Dream Analyst</h3>
            <p className="text-xs text-muted-foreground">
              {analysis ? `Analyzed ${analyzedCount} dreams` : `${dreams.length} dreams available`}
            </p>
          </div>
        </div>
        
        <Button
          variant="outline"
          size="sm"
          onClick={analysis ? () => setExpanded(!expanded) : runAnalysis}
          disabled={loading}
          className="border-violet-500/30 hover:bg-violet-500/10"
        >
          {loading ? (
            <>
              <RefreshCw className="h-3 w-3 mr-1 animate-spin" />
              Analyzing...
            </>
          ) : analysis ? (
            <>
              {expanded ? <ChevronUp className="h-3 w-3 mr-1" /> : <ChevronDown className="h-3 w-3 mr-1" />}
              {expanded ? "Collapse" : "Expand"}
            </>
          ) : (
            <>
              <Sparkles className="h-3 w-3 mr-1" />
              Analyze Patterns
            </>
          )}
        </Button>
      </div>

      {analysis && expanded && (
        <div className="space-y-4 mt-4 animate-in fade-in duration-300">
          {/* Personal Insight - Hero */}
          <div className="p-4 rounded-lg bg-gradient-to-r from-violet-500/10 to-purple-500/10 border border-violet-500/20">
            <div className="flex items-start gap-3">
              <Lightbulb className="h-5 w-5 text-violet-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-violet-200 mb-1">Personal Insight</p>
                <p className="text-sm text-foreground/90">{analysis.personalInsight}</p>
              </div>
            </div>
          </div>

          {/* Overarching Themes */}
          {analysis.overarchingThemes.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1">
                <Layers className="h-3 w-3" />
                Overarching Themes
              </h4>
              <div className="grid gap-2">
                {analysis.overarchingThemes.slice(0, 3).map((theme, i) => (
                  <div key={i} className="p-3 rounded-lg bg-background/50 border border-border/50">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium text-foreground">{theme.theme}</span>
                      <span className="text-xs text-muted-foreground">{theme.frequency}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{theme.description}</p>
                    <p className="text-xs text-violet-400/80 mt-1 italic">Tone: {theme.emotionalTone}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Symbolic Patterns */}
          {analysis.symbolicPatterns.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1">
                <Sparkles className="h-3 w-3" />
                Symbolic Patterns
              </h4>
              <div className="flex flex-wrap gap-2">
                {analysis.symbolicPatterns.slice(0, 5).map((symbol, i) => (
                  <div 
                    key={i} 
                    className="px-3 py-2 rounded-lg bg-indigo-500/10 border border-indigo-500/20"
                    title={symbol.psychologicalMeaning}
                  >
                    <span className="text-sm font-medium text-indigo-300">{symbol.symbol}</span>
                    <p className="text-xs text-muted-foreground mt-0.5">{symbol.interpretation}</p>
                    <span className="text-xs text-indigo-400/60">×{symbol.occurrences}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Emotional Journey */}
          <div className="p-3 rounded-lg bg-rose-500/5 border border-rose-500/20">
            <h4 className="text-xs font-semibold text-rose-300 mb-2 flex items-center gap-1">
              <Heart className="h-3 w-3" />
              Emotional Journey
            </h4>
            <p className="text-sm text-foreground/90 mb-2">{analysis.emotionalJourney.summary}</p>
            <div className="flex flex-wrap gap-1 mb-2">
              {analysis.emotionalJourney.dominantEmotions.map((emotion, i) => (
                <span 
                  key={i}
                  className="px-2 py-0.5 rounded-full bg-rose-500/20 text-xs text-rose-300"
                >
                  {emotion}
                </span>
              ))}
            </div>
            <p className="text-xs text-muted-foreground italic">{analysis.emotionalJourney.emotionalProgression}</p>
          </div>

          {/* Suggested Reflection */}
          <div className="p-3 rounded-lg bg-amber-500/5 border border-amber-500/20">
            <p className="text-xs font-medium text-amber-300 mb-1">💭 Reflection Prompt</p>
            <p className="text-sm text-foreground/90 italic">"{analysis.suggestedReflection}"</p>
          </div>

          {/* Re-analyze button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={runAnalysis}
            disabled={loading}
            className="w-full text-muted-foreground hover:text-foreground"
          >
            <RefreshCw className={`h-3 w-3 mr-1 ${loading ? 'animate-spin' : ''}`} />
            Re-analyze with latest dreams
          </Button>
        </div>
      )}

      {!analysis && !loading && (
        <p className="text-xs text-muted-foreground">
          Discover hidden patterns, recurring symbols, and emotional themes across your dream history using AI analysis.
        </p>
      )}
    </Card>
  );
};
