import { Lightbulb } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  flipDesignSuggestionApplyLabel,
  flipDesignSuggestionBadge,
  flipDesignSuggestionExplanation,
  flipDesignSuggestionHeadline,
  type FlipDesignSuggestion,
} from "@/lib/flipDesignSuggestions";

export function FlipDesignSuggestionsCard({
  suggestions,
  disabled = false,
  onApply,
  onDismiss,
}: {
  suggestions: readonly FlipDesignSuggestion[];
  disabled?: boolean;
  onApply: (suggestion: FlipDesignSuggestion) => void;
  onDismiss: (suggestion: FlipDesignSuggestion) => void;
}) {
  if (suggestions.length === 0) return null;

  return (
    <Card
      className="border-[#b88a3d]/50 bg-[#fbf6ea]"
      data-testid="flip-design-suggestions"
    >
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 font-serif text-xl">
          <Lightbulb className="h-5 w-5 text-[#b88a3d]" />
          Design Improvement Suggestions
        </CardTitle>
        <p className="text-xs leading-5 text-muted-foreground">
          A wider upper that matches the base below can replace a narrow cabinet
          plus filler, keeping the same coverage with fewer pieces.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        {suggestions.map((suggestion) => (
          <div
            key={suggestion.id}
            className="rounded-lg border border-[#b88a3d]/30 bg-card p-3"
            data-testid="flip-design-suggestion"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="font-semibold leading-6">
                {flipDesignSuggestionHeadline(suggestion)}
              </p>
              <Badge variant="secondary" data-testid="flip-design-suggestion-badge">
                {flipDesignSuggestionBadge(suggestion)}
              </Badge>
            </div>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {flipDesignSuggestionExplanation(suggestion)}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => onApply(suggestion)}
                disabled={disabled}
                data-testid="flip-design-suggestion-apply"
              >
                {flipDesignSuggestionApplyLabel(suggestion)}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => onDismiss(suggestion)}
                disabled={disabled}
                data-testid="flip-design-suggestion-dismiss"
              >
                Dismiss
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
