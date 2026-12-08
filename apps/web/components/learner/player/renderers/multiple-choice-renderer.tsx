import { useId } from "react";

import { ChoiceGroup } from "@/components/learner/player/renderers/choice-group";
import { RendererFrame } from "@/components/learner/player/renderers/renderer-frame";
import type { RendererProps } from "@/components/learner/player/renderers/types";
import type { MultipleChoiceResponse } from "@/lib/learning/response";
import type { MultipleChoicePresentation } from "@/lib/learning/types";

export function MultipleChoiceRenderer({
  disabled,
  onChange,
  presentation,
  value,
}: RendererProps<MultipleChoicePresentation, MultipleChoiceResponse>) {
  const instructionId = useId();

  return (
    <RendererFrame instruction={presentation.instruction} instructionId={instructionId} prompt={presentation.prompt}>
      <ChoiceGroup
        describedBy={instructionId}
        disabled={disabled}
        legend={presentation.prompt}
        onChange={(optionId) => onChange({ optionId, type: "multiple_choice" })}
        options={presentation.options}
        value={value?.optionId ?? null}
      />
    </RendererFrame>
  );
}
