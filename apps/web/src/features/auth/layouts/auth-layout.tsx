import { motion, useReducedMotion } from "motion/react";
import { Check, Server, UserRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, Outlet, useMatch } from "react-router";
import AuthBackground from "@/assets/images/auth-background.jpg";
import { Brand } from "@/components/shared/brand";

export function AuthLayout() {
  const setup = useMatch("/setup/:step");
  const connecting = useMatch("/connect");
  const login = useMatch("/login");
  const reducedMotion = useReducedMotion();
  const { t } = useTranslation();
  return (
    <main className="relative isolate grid min-h-dvh place-items-center overflow-hidden px-5 py-10">
      <img
        src={AuthBackground}
        alt=""
        className="absolute inset-0 -z-20 h-full w-full object-cover"
        fetchPriority="high"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-linear-to-b from-background/65 via-background/90 to-background"
      />
      <motion.section
        initial={reducedMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.22 }}
        className={setup ? "w-full max-w-xl py-4 text-left" : "w-full max-w-[420px] py-4 text-left"}
      >
        <div className="mb-8">
          <Brand />
        </div>
        {connecting || login ? (
          <nav aria-label={t("authFlow.steps")} className="mb-8">
            <ol className="grid grid-cols-2 gap-4 text-sm">
              <li
                className={`border-b-2 pb-3 ${connecting ? "border-emphasis text-foreground" : "border-border text-muted-foreground"}`}
              >
                <Link
                  to="/connect"
                  aria-current={connecting ? "step" : undefined}
                  className="inline-flex min-h-8 items-center gap-2 rounded-sm focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-4"
                >
                  {login ? (
                    <Check className="size-4 text-success" aria-hidden="true" />
                  ) : (
                    <Server className="size-4" aria-hidden="true" />
                  )}
                  {t("authFlow.serverStep")}
                </Link>
              </li>
              <li
                aria-current={login ? "step" : undefined}
                className={`flex min-h-8 items-center gap-2 border-b-2 pb-3 ${login ? "border-emphasis text-foreground" : "border-border text-muted-foreground"}`}
              >
                <UserRound className="size-4" aria-hidden="true" />
                {t("authFlow.accountStep")}
              </li>
            </ol>
          </nav>
        ) : null}
        <Outlet />
      </motion.section>
    </main>
  );
}
