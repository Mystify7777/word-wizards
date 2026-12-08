import { useId } from "react";

import { RendererFrame } from "@/components/learner/player/renderers/renderer-frame";
import type { RendererProps } from "@/components/learner/player/renderers/types";
import { Button } from "@/components/ui/button";
import type { DirectManipulationResponse } from "@/lib/learning/response";
import type { DirectManipulationPresentation } from "@/lib/learning/types";
import { cn } from "@/lib/utils";

/**
 * Build an answer by selecting tiles in order.
 *
 * Tiles are toggle buttons that stay in place, so keyboard focus is never lost when one is selected or removed.
 * The built answer is mirrored in a live region so assistive technology announces it.
 */
export function DirectManipulationRenderer({
  disabled,
  onChange,
  presentation,
  value,
}: RendererProps<DirectManipulationPresentation, DirectManipulationResponse>) {
  const answerLabelId = useId();
  const instructionId = useId();
  const placedIds = value?.tileIds ?? [];
  const labelById = new Map(presentation.tiles.map((tile) => [tile.id, tile.label]));

  function update(tileIds: string[]) {
    onChange(tileIds.length > 0 ? { tileIds, type: "direct_manipulation" } : null);
  }

  function toggle(tileId: string) {
    update(placedIds.includes(tileId) ? placedIds.filter((id) => id !== tileId) : [...placedIds, tileId]);
  }

  return (
    <RendererFrame instruction={presentation.instruction} instructionId={instructionId} prompt={presentation.prompt}>
      <div className="space-y-2">
        <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase" id={answerLabelId}>
          Your answer
        </p>
        <output
          aria-atomic="true"
          aria-labelledby={answerLabelId}
          className="block min-h-12 border border-dashed border-border p-2"
        >
          {placedIds.length === 0 ? (
            <p className="px-1 py-1.5 text-sm text-muted-foreground">Select words below to build your answer.</p>
          ) : (
            <ol className="flex flex-wrap gap-2">
              {placedIds.map((id) => (
                <li className="border border-primary/30 bg-primary/5 px-3 py-1.5 text-sm font-medium" key={id}>
                  {labelById.get(id)}
                </li>
              ))}
            </ol>
          )}
        </output>
      </div>

      <fieldset aria-describedby={instructionId} className="space-y-2">
        <legend className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">Words</legend>
        <div className="flex flex-wrap gap-2">
          {presentation.tiles.map((tile) => {
            const position = placedIds.indexOf(tile.id);
            const isPlaced = position !== -1;

            return (
              <button
                aria-pressed={isPlaced}
                className={cn(
                  "inline-flex h-10 items-center gap-2 border px-4 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50",
                  isPlaced ? "border-primary bg-primary/5 text-primary" : "border-border hover:bg-muted",
                )}
                disabled={disabled}
                key={tile.id}
                onClick={() => toggle(tile.id)}
                type="button"
              >
                {isPlaced ? (
                  <span aria-hidden="true" className="text-xs font-semibold">
                    {position + 1}
                  </span>
                ) : null}
                {tile.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <Button
        disabled={disabled || placedIds.length === 0}
        onClick={() => onChange(null)}
        size="sm"
        type="button"
        variant="ghost"
      >
        Clear answer
      </Button>
    </RendererFrame>
  );
}
