import { type ReactNode } from "react";

export function SettingsHeading({
  icon,
  id,
  children,
}: {
  icon: ReactNode;
  id: string;
  children: ReactNode;
}) {
  return (
    <h2 id={id} className="flex items-center gap-3 text-xl font-semibold tracking-tight">
      <span
        aria-hidden="true"
        className="grid size-10 shrink-0 place-items-center rounded-xl tv-surface-panel text-ui-accent"
      >
        {icon}
      </span>
      {children}
    </h2>
  );
}
