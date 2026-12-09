import type { ReactNode } from "react";

export function BrowseToolbar({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-2 items-start gap-x-3 gap-y-4 rounded-lg border border-white/10 bg-secondary/80 p-4 md:grid-cols-4 xl:flex xl:gap-4 xl:p-5">
      {children}
    </div>
  );
}
