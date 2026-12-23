import "./loading-state.css";

type LoadingLayout = "screen" | "region" | "inline";

export function LoadingState({
  label,
  description,
  layout = "screen",
  headingId,
}: {
  label: string;
  description?: string;
  layout?: LoadingLayout;
  headingId?: string;
}) {
  const Label = headingId ? "h1" : "p";
  return (
    <div
      className="tv-loading-state"
      data-loading
      data-loading-layout={layout}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <div className="tv-loading-content">
        <span className="tv-loading-indicator" aria-hidden="true" />
        <div className="tv-loading-copy">
          <Label className="tv-loading-label" id={headingId}>{label}</Label>
          {description && <p className="tv-loading-description">{description}</p>}
        </div>
      </div>
    </div>
  );
}
