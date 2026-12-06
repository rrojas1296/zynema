import { Clapperboard } from "lucide-react";

export function Brand() {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap text-xl font-semibold tracking-tight">
      <span className="grid size-8 place-items-center rounded-md bg-primary text-primary-foreground">
        <Clapperboard aria-hidden="true" className="size-[17px]" />
      </span>
      Zynema
    </span>
  );
}
