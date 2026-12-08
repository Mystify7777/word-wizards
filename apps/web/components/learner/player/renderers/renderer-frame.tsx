import type { ReactNode } from "react";

import type { ExerciseVisual } from "@/lib/learning/types";

type RendererFrameProps = {
  children: ReactNode;
  instruction: string;
  /** Id for the instruction, so controls can reference it with `aria-describedby`. */
  instructionId?: string;
  prompt?: string;
  visual?: ExerciseVisual;
};

/** Shared layout for every renderer: a clear instruction, the optional visual and prompt, then the interaction. */
export function RendererFrame({ children, instruction, instructionId, prompt, visual }: RendererFrameProps) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground" id={instructionId}>
        {instruction}
      </p>
      {visual ? (
        <div
          aria-label={visual.label}
          className="flex h-28 items-center justify-center border border-border bg-muted/40 text-6xl"
          role="img"
        >
          {visual.symbol}
        </div>
      ) : null}
      {prompt ? <p className="font-heading text-lg font-semibold">{prompt}</p> : null}
      {children}
    </div>
  );
}
