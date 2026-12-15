import { type ReactNode, type RefObject } from "react";
import { Brand } from "@/shared/components/brand";
import authBackdrop from "@/assets/auth-background.webp";

export function AuthLayout({
  view,
  children,
}: {
  view: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  return (
    <div
      className="relative isolate flex min-h-screen text-ui-ink flex-col bg-[#0b0910] px-[clamp(1.5rem,5.2vw,5rem)] pt-7 pb-[1.35rem] after:pointer-events-none after:absolute after:inset-0 after:-z-1 after:bg-[linear-gradient(90deg,#10091bbd,#120b17a3_44%,#0d0a11_91%),linear-gradient(0deg,#0b0910,transparent_55%,#0b0910bb)] outline-none [&_[data-focus]:focus]:z-10 [&_[data-focus]:focus]:outline-3 [&_[data-focus]:focus]:outline-offset-4 [&_[data-focus]:focus]:outline-focus"
      ref={view}
      data-remote-scope
      tabIndex={-1}
    >
      <div
        className="absolute inset-0 -z-2 bg-cover bg-center opacity-[.56]"
        style={{ backgroundImage: `url(${authBackdrop})` }}
      />
      <header className="flex items-center justify-between gap-2 text-[.6rem] font-semibold tracking-widest text-[#b6adc1] [&_span]:rounded-full [&_span]:border [&_span]:border-white/20 [&_span]:px-2 [&_span]:py-1">
        <Brand />
        <span>ZYNEMA / SMART TV</span>
      </header>
      <div className="grid flex-1 items-center gap-[5vw] py-10 min-[721px]:grid-cols-[1.2fr_1fr]">
        <div>
          <span className="block text-[.61rem] font-bold tracking-[.2em] text-[#d6b1ff] uppercase">
            Tu biblioteca, en pantalla grande
          </span>
          <h1 className="my-[.74rem] text-[clamp(3rem,7vw,6.8rem)] leading-[.91] font-bold tracking-[-.075em]">
            Tu cine.
            <br />
            En casa.
          </h1>
          <p className="max-w-96 text-[.94rem] text-[#d6cddd]">
            Películas, series y tus historias favoritas, desde el sofá.
          </p>
        </div>
        <div className="w-full max-w-[26rem] justify-self-center rounded-[1.1rem] border border-[#493752] bg-[#130f19] p-6 shadow-[0_1.2rem_3.2rem_#0008]">
          {children}
        </div>
      </div>
      <footer className="flex items-center justify-between gap-2 text-[.6rem] font-semibold tracking-widest text-[#b6adc1]">
        <span>Tu cuenta y biblioteca de Zynema</span>
        <span>Usa las flechas y OK para navegar</span>
      </footer>
    </div>
  );
}
