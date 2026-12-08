import { useId } from "react";

import type { ExerciseChoiceOption } from "@/lib/learning/types";

type ChoiceGroupProps = {
  /** Id of the element that describes the group, usually the exercise instruction. */
  describedBy?: string;
  disabled?: boolean;
  /** Accessible name of the group. */
  legend: string;
  onChange: (optionId: string) => void;
  options: ExerciseChoiceOption[];
  value: string | null;
};

/** A single-select group built on native radio inputs, so arrow keys, Tab and Space work without extra code. */
export function ChoiceGroup({ describedBy, disabled, legend, onChange, options, value }: ChoiceGroupProps) {
  const name = useId();

  return (
    <fieldset aria-describedby={describedBy} className="space-y-2" disabled={disabled}>
      <legend className="sr-only">{legend}</legend>
      {options.map((option) => (
        <label
          className="flex cursor-pointer items-center gap-3 border border-border p-3 text-sm transition-colors hover:bg-muted has-checked:border-primary has-checked:bg-primary/5 has-checked:font-medium has-focus-visible:ring-2 has-focus-visible:ring-ring/30 has-disabled:cursor-not-allowed has-disabled:opacity-60"
          key={option.id}
        >
          <input
            checked={value === option.id}
            className="size-4 accent-primary"
            name={name}
            onChange={() => onChange(option.id)}
            type="radio"
            value={option.id}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}
