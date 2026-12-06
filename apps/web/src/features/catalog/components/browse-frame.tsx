import type { ReactNode } from "react";

export function BrowseFrame({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-7 px-4 py-8 sm:px-9 sm:py-10 lg:px-12">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{title}</h1>
        <p className="max-w-2xl text-sm leading-6 text-pretty text-muted-foreground">
          {description}
        </p>
      </header>
      {children}
    </div>
  );
}
