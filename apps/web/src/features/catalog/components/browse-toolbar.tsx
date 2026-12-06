import type { ReactNode } from "react";

export function BrowseToolbar({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-2 items-start gap-x-3 gap-y-4 border-y border-border py-5 md:grid-cols-4 xl:flex xl:gap-4">
      {children}
    </div>
  );
}
