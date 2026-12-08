export type RendererProps<TPresentation, TResponse> = {
  disabled?: boolean;
  /** Reports the learner's current response, or `null` when there is none (yet). */
  onChange: (response: TResponse | null) => void;
  presentation: TPresentation;
  /** The current response. Renderers are controlled so the player owns the response. */
  value: TResponse | null;
};
