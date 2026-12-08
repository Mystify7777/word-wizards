import { useId } from "react";

import { RendererFrame } from "@/components/learner/player/renderers/renderer-frame";
import type { RendererProps } from "@/components/learner/player/renderers/types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MAX_RESPONSE_TEXT_LENGTH, type SpellingResponse } from "@/lib/learning/response";
import type { SpellingPresentation } from "@/lib/learning/types";

export function SpellingRenderer({
  disabled,
  onChange,
  presentation,
  value,
}: RendererProps<SpellingPresentation, SpellingResponse>) {
  const inputId = useId();
  const instructionId = useId();

  return (
    <RendererFrame
      instruction={presentation.instruction}
      instructionId={instructionId}
      prompt={presentation.prompt}
      visual={presentation.visual}
    >
      <div className="space-y-1">
        <Label htmlFor={inputId}>Your answer</Label>
        <Input
          aria-describedby={instructionId}
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
          disabled={disabled}
          id={inputId}
          maxLength={MAX_RESPONSE_TEXT_LENGTH}
          onChange={(event) => {
            const text = event.target.value;
            onChange(text.trim() ? { text, type: "spelling" } : null);
          }}
          spellCheck={false}
          type="text"
          value={value?.text ?? ""}
        />
      </div>
    </RendererFrame>
  );
}
