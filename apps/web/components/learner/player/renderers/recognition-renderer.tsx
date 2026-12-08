import { useId } from "react";

import { ChoiceGroup } from "@/components/learner/player/renderers/choice-group";
import { RendererFrame } from "@/components/learner/player/renderers/renderer-frame";
import type { RendererProps } from "@/components/learner/player/renderers/types";
import type { RecognitionResponse } from "@/lib/learning/response";
import type { RecognitionPresentation } from "@/lib/learning/types";

export function RecognitionRenderer({
  disabled,
  onChange,
  presentation,
  value,
}: RendererProps<RecognitionPresentation, RecognitionResponse>) {
  const instructionId = useId();

  return (
    <RendererFrame instruction={presentation.instruction} instructionId={instructionId} visual={presentation.visual}>
      <ChoiceGroup
        describedBy={instructionId}
        disabled={disabled}
        legend="Answer options"
        onChange={(optionId) => onChange({ optionId, type: "recognition" })}
        options={presentation.options}
        value={value?.optionId ?? null}
      />
    </RendererFrame>
  );
}
